/**
 * Sample React Native App
 * https://github.com/facebook/react-native
 *
 * @format
 */

import React from 'react';
import { StatusBar, StyleSheet, useColorScheme } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { EcommerceStateProvider } from './GlobalStateContext';

// Import your components
import AgentLogin from './components/login.js';
import AgentDashboard from './components/dashboard.js';
import AgentOrders from './components/orderList.js';

const Stack = createNativeStackNavigator();

function App() {
  const isDarkMode = useColorScheme() === 'dark';

  return (
    <EcommerceStateProvider>
      <NavigationContainer>
        <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
        <Stack.Navigator 
          initialRouteName="AgentLogin"
          screenOptions={{
            headerShown: false, // Hide default header since your components have custom headers
          }}
        >
          <Stack.Screen 
            name="AgentLogin" 
            component={AgentLogin} 
          />
          <Stack.Screen 
            name="AgentDashboard" 
            component={AgentDashboard} 
          />
          <Stack.Screen
            name="AgentOrders"
            component={AgentOrders}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </EcommerceStateProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

export default App;
