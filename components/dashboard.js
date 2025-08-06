import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Alert,
  Dimensions,
  Modal,
  ScrollView,
  Platform,
  PermissionsAndroid,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import Geolocation from '@react-native-community/geolocation';
import AsyncStorage from '@react-native-async-storage/async-storage';
import polyline from '@mapbox/polyline';
import { Image } from 'react-native';

// IMPORTANT: Keep your API key secure and do not commit it to version control.

const BaseUrl = 'http://192.168.0.147:8000'; // Update as needed
// const BaseUrl = 'https://ecommerce-backend-dtt2.onrender.com';

const Maps_API_KEY = 'AIzaSyBPva9AbYGZlH_e4uC4tddqJRO6bRSRKVw';

const { width, height } = Dimensions.get('window');

// Define route colors for multiple routes
const routeColors = ['#FFD600', '#007bff', '#28a745', '#dc3545'];
const hexToRgba = (hex, alpha) => {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);

  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

const AgentDashboard = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [agentName, setAgentName] = useState('');
  const [currentLocation, setCurrentLocation] = useState(null);
  const mapRef = useRef(null);
  const [routes, setRoutes] = useState([]); // Changed to handle multiple routes
  const [orders, setOrders] = useState([]);
  const [selectedDestination, setSelectedDestination] = useState(null);
  const [selectedAddress, setSelectedAddress] = useState('');
  const [selectedCustomerName, setSelectedCustomerName] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [showDeliverPopup, setShowDeliverPopup] = useState(false);
  const [locationReady, setLocationReady] = useState(false);
  const [isMapReady, setIsMapReady] = useState(false);
  const [initialFitDone, setInitialFitDone] = useState(false);
  const [mapType, setMapType] = useState('standard');
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);
  const [region, setRegion] = useState({
    latitude: 17.470082, // Default location
    longitude: 78.446684,
    latitudeDelta: 0.0922,
    longitudeDelta: 0.0421,
  });

  // Logout
  const handleLogout = async () => {
    try {
      await AsyncStorage.removeItem('agentToken');
      await AsyncStorage.removeItem('agentData');
      navigation.navigate('AgentLogin');
    } catch (error) {
      console.error('Error during logout:', error);
    }
  };

  // Deliver
const handleDeliver = async () => {
  if (!currentLocation || !selectedDestination) {
    Alert.alert(
      'Error',
      'Please select a destination and ensure your location is available.',
    );
    return;
  }
  const distance = getDistanceMeters(currentLocation, selectedDestination);
  if (distance <= 60) {
    try {
      const token = await AsyncStorage.getItem('token'); // Use AsyncStorage
      const res = await fetch(`${BaseUrl}/orders/${selectedOrderId}/deliver`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { "Authorization": `Bearer ${token}` } : {})
        }
      });
      const data = await res.json();
      if (res.ok) {
        Alert.alert('Success', 'Delivery successful!');
        // Optionally refresh orders or update UI here
      } else {
        Alert.alert('Error', data.detail || 'Failed to mark as delivered.');
      }
    } catch (err) {
      console.error('Deliver error:', err);
      Alert.alert('Error', 'Error marking order as delivered.');
    }
  } else {
    setShowDeliverPopup(true);
  }
};

// Distance calculation
  function getDistanceMeters(loc1, loc2) {
    if (!loc1 || !loc2) return Infinity;
    const toRad = x => (x * Math.PI) / 180;
    const R = 6371000;
    const dLat = toRad(loc2.latitude - loc1.latitude);
    const dLng = toRad(loc2.longitude - loc1.longitude);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(loc1.latitude)) *
        Math.cos(toRad(loc2.latitude)) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  // Fetch orders on component mount
  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const agentData = await AsyncStorage.getItem('agentData');
        const agentId = agentData ? JSON.parse(agentData).id : null;
        if (!agentId) return;
        const response = await fetch(`${BaseUrl}/orders/agent/map/${agentId}`);
        if (!response.ok)
          throw new Error(`HTTP error! status: ${response.status}`);
        const data = await response.json();
        setOrders(data.orders || []);
      } catch (error) {
        console.error('Failed to fetch orders:', error);
        setOrders([]);
      }
    };
    fetchOrders();
  }, []);

  // Get current location
  const getCurrentLocation = (isInitial = false) => {
    Geolocation.getCurrentPosition(
      position => {
        const { latitude, longitude } = position.coords;
        const newLocation = { latitude, longitude };
        setCurrentLocation(newLocation);

        const newRegion = {
          latitude,
          longitude,
          latitudeDelta: 0.01, // Zoom in closer
          longitudeDelta: 0.01,
        };

        // Animate map to new location
        if (mapRef.current) {
          mapRef.current.animateToRegion(newRegion, 1000);
        }

        // Only set region directly on the first load to prevent overriding user interaction
        if (isInitial) {
          setRegion(newRegion);
        }

        if (!locationReady) {
          setLocationReady(true);
        }
      },
      error => {
        console.error('Error getting location:', error);
        if (!locationReady) {
          setLocationReady(true); // Show map even if location fails
        }
        Alert.alert(
          'Error',
          'Could not get your location. Please enable location services.',
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 },
    );
  };

  // Handle navigation params for setting route from order list
  useEffect(() => {
    if (route.params && route.params.selectedOrder && route.params.setRoute) {
      const order = route.params.selectedOrder;
      const destination = {
        latitude: parseFloat(order.lat),
        longitude: parseFloat(order.lon),
      };
      setSelectedDestination(destination);
      setSelectedAddress(order.address);
      setSelectedCustomerName(order.user_name);
      setSelectedOrderId(order.order_id);

      // Automatically set route if current location is available
      if (currentLocation) {
        getDirections(currentLocation, destination);
      }
    }
  }, [route.params, currentLocation]);

  useEffect(() => {
    // Ensure map is ready, data is loaded, and we haven't done the initial fit yet
    if (isMapReady && !initialFitDone && currentLocation && orders.length > 0) {
      // Collect all coordinates: agent's location + all order locations
      const coordinates = [currentLocation];
      orders.forEach(order => {
        const lat = parseFloat(order.lat);
        const lon = parseFloat(order.lon);
        if (!isNaN(lat) && !isNaN(lon)) {
          coordinates.push({ latitude: lat, longitude: lon });
        }
      });

      // If we have points to show, fit the map to them
      if (coordinates.length > 1) {
        mapRef.current.fitToCoordinates(coordinates, {
          edgePadding: {
            top: 100, // Padding to account for the header
            right: 75,
            bottom: 250, // More padding for the order details overlay
            left: 75,
          },
          animated: true,
        });
      }
      // Mark that we've completed the initial fit
      setInitialFitDone(true);
    }
  }, [isMapReady, currentLocation, orders, initialFitDone]);

  // Request location permission and get initial location on mount
  useEffect(() => {
    const requestAndGetLocation = async () => {
      if (Platform.OS === 'android') {
        try {
          const granted = await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
            {
              title: 'Cartsy Location Permission',
              message: 'This app needs access to your location to function.',
              buttonPositive: 'OK',
            },
          );
          if (granted === PermissionsAndroid.RESULTS.GRANTED) {
            getCurrentLocation(true); // Get initial location
          } else {
            Alert.alert('Permission Denied', 'Location access is required.');
            setLocationReady(true); // Show map at default location
          }
        } catch (err) {
          console.warn(err);
        }
      } else {
        // For iOS, permission is handled by the system prompt
        getCurrentLocation(true);
      }
    };
    requestAndGetLocation();
  }, []); // Empty array ensures this runs only once on mount

  // Marker press
  const handleMarkerPress = order => {
    // setRoutes([]);
    const destination = {
      latitude: parseFloat(order.lat),
      longitude: parseFloat(order.lon),
    };
    setSelectedDestination(destination);
    setSelectedAddress(order.address);
    setSelectedCustomerName(order.user_name);
    setSelectedOrderId(order.id);
  };

  // Get multiple routes from Google Directions API
  const getDirections = async (startLoc, destinationLoc) => {
    setRoutes([]); // Clear previous routes
    setSelectedRouteIndex(0);
    try {
      // Add alternatives=true to get multiple routes
      const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${startLoc.latitude},${startLoc.longitude}&destination=${destinationLoc.latitude},${destinationLoc.longitude}&key=${Maps_API_KEY}&alternatives=true`;
      
      const resp = await fetch(url);
      const respJson = await resp.json();

      if (respJson.routes.length > 0) {
        const allRoutes = respJson.routes.map(route => {
          const points = polyline.decode(route.overview_polyline.points);
          return points.map(point => ({
            latitude: point[0],
            longitude: point[1],
          }));
        });
        setRoutes(allRoutes);

        // Fit map to the first (primary) route's coordinates
        if (mapRef.current && allRoutes.length > 0) {
          mapRef.current.fitToCoordinates(allRoutes[0], {
            edgePadding: { top: 100, right: 100, bottom: 250, left: 100 },
            animated: true,
          });
        }
      } else {
        Alert.alert('Error', 'Could not find a route.');
        console.log('Directions API response:', respJson);
       
      }
    } catch (error) {
      console.error('Error fetching directions:', error);
      Alert.alert('Error', 'Failed to get directions.');
    }
  };

  // Set route action
  const handleSetRoute = () => {
    if (!currentLocation) {
      Alert.alert(
        'Error',
        'Current location not available. Please enable location services.',
      );
      return;
    }
    if (!selectedDestination) {
      Alert.alert('Error', 'Please select an order marker to set a route.');
      return;
    }
    getDirections(currentLocation, selectedDestination);
  };

  // Sidebar Component
  const Sidebar = () => (
    <Modal
      animationType="slide"
      transparent={true}
      visible={sidebarOpen}
      onRequestClose={() => setSidebarOpen(false)}
    >
      <View style={styles.sidebarOverlay}>
        <View style={styles.sidebar}>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={() => setSidebarOpen(false)}
          >
            <Text style={styles.closeButtonText}>×</Text>
          </TouchableOpacity>
          <ScrollView style={styles.sidebarContent}>
            <TouchableOpacity style={styles.sidebarItem}>
              <Text style={styles.sidebarItemText}>👤 Profile</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.sidebarItem, styles.logoutItem]}
              onPress={handleLogout}
            >
              <Text style={styles.sidebarItemText}>🚪 Logout</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );

  // Deliver Popup Component
  const DeliverPopup = () => (
    <Modal
      animationType="fade"
      transparent={true}
      visible={showDeliverPopup}
      onRequestClose={() => setShowDeliverPopup(false)}
    >
      <View style={styles.popupOverlay}>
        <View style={styles.popupContent}>
          <Text style={styles.popupText}>
            You must be within 20 meters of the delivery location to deliver.
          </Text>
          <TouchableOpacity
            style={styles.popupButton}
            onPress={() => setShowDeliverPopup(false)}
          >
            <Text style={styles.popupButtonText}>OK</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

  return (
    <SafeAreaView style={styles.container}>
      <Sidebar />
      <DeliverPopup />
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.hamburgerMenu}
          onPress={() => setSidebarOpen(true)}
        >
          <Text style={styles.hamburgerText}>☰</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Shoppers</Text>
        <TouchableOpacity style={styles.notifications}>
          <Text style={styles.notificationText}>🔔</Text>
        </TouchableOpacity>
      </View>
      {/* Map */}
      <View style={styles.mapContainer}>
        {/* Map Type Toggle */}
        <View style={styles.mapTypeToggle}>
          <TouchableOpacity
            style={[
              styles.toggleButton,
              mapType === 'standard' && styles.toggleButtonActive,
            ]}
            onPress={() => setMapType('standard')}
          >
            <Image
              source={{
                uri: 'https://maps.gstatic.com/tactile/layerswitcher/ic_default_colors2-2x.png',
              }} // Roadmap icon
              style={styles.toggleImage}
              resizeMode="contain"
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.toggleButton,
              mapType === 'satellite' && styles.toggleButtonActive,
            ]}
            onPress={() => setMapType('satellite')}
          >
            <Image
              source={{
                uri: 'https://maps.gstatic.com/tactile/layerswitcher/ic_satellite-2x.png',
              }} // Satellite icon
              style={styles.toggleImage}
              resizeMode="contain"
            />
          </TouchableOpacity>
        </View>

        {locationReady ? (
          <MapView
            ref={mapRef}
            provider={PROVIDER_GOOGLE}
            style={styles.map}
            initialRegion={region}
            showsUserLocation={isMapReady}
            showsMyLocationButton={true}
            onMapReady={() => setIsMapReady(true)}
            mapType={mapType}
            onRegionChangeComplete={setRegion}
          >
            {/* Order Markers */}
            {orders.map(order => {
              const lat = parseFloat(order.lat);
              const lon = parseFloat(order.lon);
              if (!isNaN(lat) && !isNaN(lon)) {
                return (
                  <Marker
                    key={order.id}
                    coordinate={{ latitude: lat, longitude: lon }}
                    title={`Order #${order.id}`}
                    description={order.user_name}
                    onPress={() => handleMarkerPress(order)}
                    pinColor="red"
                  />
                );
              }
              return null;
            })}

            {routes.map((routeCoords, index) => {
              const isSelected = index === selectedRouteIndex;
              const color = routeColors[index % routeColors.length];

              return (
                <Polyline
                  key={`route-${index}`}
                  coordinates={routeCoords}
                  tappable={true}
                  onPress={() => {
                    console.log(
                      `Route tapped. Setting selected index to: ${index}`,
                    );
                    setSelectedRouteIndex(index);
                  }}
                  // The color is always the consistent base color
                  strokeColor={color}
                  // The opacity is what changes to show selection
                  // 1.0 (fully opaque) for selected, 0.4 (semi-transparent) for others
                  strokeOpacity={isSelected ? 1.0 : 0.4}
                  // The width also changes to make the selected route stand out
                  strokeWidth={isSelected ? 7 : 5}
                  // zIndex ensures the thicker, selected route is drawn on top of others
                  zIndex={isSelected ? 100 : index}
                />
              );
            })}
          </MapView>
        ) : (
          <View style={styles.loadingContainer}>
            <Text>Getting your location...</Text>
          </View>
        )}

        {/* Order Details Overlay */}
        {selectedDestination && (
          <View style={styles.orderDetails}>
            <View style={styles.orderDetailRow}>
              <Text style={styles.detailLabel}>Delivery Address:</Text>
              <Text style={styles.detailValue}>{selectedAddress || '--'}</Text>
            </View>
            <View style={styles.orderDetailRow}>
              <Text style={styles.detailLabel}>Customer Name:</Text>
              <Text style={styles.detailValue}>
                {selectedCustomerName || '--'}
              </Text>
            </View>
            <View style={styles.orderDetailRow}>
              <Text style={styles.detailLabel}>Order ID:</Text>
              <Text style={styles.detailValue}>
                {selectedOrderId ? `#${selectedOrderId}` : '--'}
              </Text>
            </View>
            <View style={styles.actionButtons}>
              <TouchableOpacity
                style={styles.routeButton}
                onPress={handleSetRoute}
                activeOpacity={0.7}
              >
                <Text style={styles.buttonText}>Set Route</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.deliverButton}
                onPress={handleDeliver}
                activeOpacity={0.7}
              >
                <Text style={styles.buttonText}>Deliver</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <TouchableOpacity style={styles.footerItem}>
          <Text style={styles.footerIcon}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.footerItem}
          onPress={() => navigation.navigate('AgentOrders')}
        >
          <Text style={styles.footerText}>Orders</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  mapTypeToggle: {
    position: 'absolute',
    top: 0,
    right: 0,
    left: 0,
    flexDirection: 'row',
    justifyContent: 'flex-start',
    zIndex: 10,
    paddingVertical: 8,
    width: '50%',
  },
  toggleButton: {
    paddingHorizontal: 8,
    paddingVertical: 8,
    marginHorizontal: 5,
    borderRadius: 12,
    backgroundColor: '#e0e0e0',
  },
  toggleButtonActive: {
    backgroundColor: '#4285F4',
  },
  toggleButtonText: {
    color: '#333',
    fontWeight: 'bold',
  },
  container: { flex: 1, backgroundColor: '#fff' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 10,
    backgroundColor: '#fafcffff',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  hamburgerMenu: { padding: 5 },
  hamburgerText: { fontSize: 20, color: '#333', fontWeight: 'bold' },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#333' },
  notifications: { padding: 5 },
  notificationText: { fontSize: 18 },
  sidebarOverlay: {
    flex: 1,
    backgroundColor: '#575757ff',
    justifyContent: 'flex-start',
  },
  sidebar: {
    width: width * 0.7,
    height: '100%',
    backgroundColor: '#fafcffff',
    paddingTop: 20,
  },
  closeButton: { alignSelf: 'flex-end', padding: 15 },
  closeButtonText: { fontSize: 24, color: '#333', fontWeight: 'bold' },
  sidebarContent: { flex: 1, paddingHorizontal: 20 },
  sidebarItem: {
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#444',
  },
  sidebarItemText: { fontSize: 16, color: '#333' },
  logoutItem: { marginTop: 20 },
  mapContainer: { flex: 1, position: 'relative' },
  map: { flex: 1 },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  // Removed myLocationButton and myLocationText styles
  orderDetails: {
    position: 'absolute',
    bottom: 10, // Adjusted position slightly
    left: 10,
    right: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.84)',
    borderRadius: 8,
    padding: 15,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  orderDetailRow: { flexDirection: 'row', marginBottom: 5 },
  detailLabel: { fontWeight: 'bold', marginRight: 10, flex: 1 },
  detailValue: { flex: 2, color: '#666' },
  actionButtons: {
    flexDirection: 'row',
    // paddingHorizontal: 15,
    // paddingVertical: 10,
    // backgroundColor: '#f8f9fa',
    borderTopWidth: 1,
    borderTopColor: '#ddd',
    paddingTop: 10,
  },
  routeButton: {
    flex: 1,
    backgroundColor: '#007bff',
    borderRadius: 200,
    paddingVertical: 12,
    marginRight: 10,
    alignItems: 'center',
  },
  deliverButton: {
    flex: 1,
    backgroundColor: '#28a745',
    borderRadius: 200,
    paddingVertical: 12,
    marginLeft: 10,
    alignItems: 'center',
  },
  buttonText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  footer: {
    flexDirection: 'row',
    backgroundColor: '#fafcffff',
    paddingVertical: 16,
    paddingHorizontal: 15,
    justifyContent: 'space-around',
  },
  footerItem: { alignItems: 'center' },
  footerIcon: { fontSize: 16, color: '#333', fontWeight: 'bold' },
  footerText: { color: '#333', fontSize: 16, fontWeight: 'bold' },
  popupOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  popupContent: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 20,
    margin: 20,
    alignItems: 'center',
    width: '80%',
  },
  popupText: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 20,
    color: '#333',
  },
  popupButton: {
    backgroundColor: '#007bff',
    borderRadius: 5,
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  popupButtonText: { color: '#fff', fontWeight: 'bold' },
  toggleImage: {
    width: 28,
    height: 28,
  },
});

export default AgentDashboard;
