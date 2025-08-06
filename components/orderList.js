import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Modal,
  Dimensions,
  Alert,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { deepFreezeAndThrowOnMutationInDev } from 'react-native/types_generated/Libraries/ReactPrivate/ReactNativePrivateInterface';

const { width } = Dimensions.get('window');
const BaseUrl = 'http://192.168.0.147:8000'; 
// const BaseUrl = 'https://ecommerce-backend-dtt2.onrender.com';
const AgentOrders = () => {
  const navigation = useNavigation();
  const [orders, setOrders] = useState([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const agentData = await AsyncStorage.getItem('agentData');
        const agentId = agentData ? JSON.parse(agentData).id : null;
        if (!agentId) return;
        const response = await fetch(`${BaseUrl}/orders/agent/order-list/${agentId}`);
        const data = await response.json();
        setOrders(data.orders || []);
      } catch (error) {
        setOrders([]);
      }
    };
    fetchOrders();
  }, []);

  const handleLogout = async () => {
    await AsyncStorage.removeItem('agentToken');
    await AsyncStorage.removeItem('agentData');
    navigation.navigate('AgentLogin');
  };

  return (
    <View style={styles.container}>
      {/* Sidebar */}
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

      {/* <Text style={styles.ordersTitle}>Your Orders</Text> */}
      <ScrollView contentContainerStyle={styles.ordersList}>
        {orders.length === 0 ? (
          <Text style={styles.noOrdersText}>No orders assigned.</Text>
        ) : (
          orders.map(order => (
            <TouchableOpacity
              key={order.id}
              style={styles.orderItem}
              onPress={() => {
                navigation.navigate('AgentDashboard', {
                  selectedOrder: {
                    lat: order.lat,
                    lon: order.lon,
                    address: order.address,
                    user_name: order.user_name,
                    description: order.description,
                    order_id: order.id,
                  },
                  setRoute: true,
                });
              }}
            >
              <Text style={styles.orderUser}>{order.user_name}</Text>
              <Text style={styles.orderDetail}>
                <Text style={styles.bold}>Order ID:</Text> {order.description}
              </Text>
              <Text style={styles.orderDetail}>
                <Text style={styles.bold}>Address:</Text> {order.address}
              </Text>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* Footer */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={styles.footerItem}
          onPress={() => navigation.navigate('AgentDashboard')}
        >
          <Text style={styles.footerIcon}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.footerItem}
          onPress={() => navigation.navigate('AgentOrders')}
        >
          <Text style={styles.footerText}>Orders</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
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
  ordersTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 20,
    marginBottom: 10,
    alignSelf: 'center',
    color: '#333',
  },
  ordersList: {
    marginTop: 10,
    paddingHorizontal: 15,
    paddingBottom: 20,
  },
  noOrdersText: {
    textAlign: 'center',
    color: '#888',
    marginTop: 40,
    fontSize: 16,
  },
  orderItem: {
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 8,
    marginBottom: 12,
    padding: 16,
    backgroundColor: '#fafbfc',
  },
  orderUser: {
    fontWeight: 'bold',
    fontSize: 16,
    marginBottom: 6,
    color: '#222',
  },
  orderDetail: {
    fontSize: 15,
    marginBottom: 4,
    color: '#444',
  },
  bold: { fontWeight: 'bold' },
  footer: {

    flexDirection: 'row',
    backgroundColor: '#fafcffff',
    paddingVertical: 16,
    paddingHorizontal: 15,
    justifyContent: 'space-around',
  },
  footerItem: { alignItems: 'center' },
  footerIcon: { fontSize: 16, color: '#333', fontWeight: 'bold' },
  footerText: { color: '#333', fontSize: 16, fontWeight: 'bold'},
});

export default AgentOrders;
