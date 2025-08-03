import React, { createContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const GlobalStateContext = createContext();

export const EcommerceStateProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [agent, setAgent] = useState(null);
  const [isUserAuthenticated, setIsUserAuthenticated] = useState(false);
  const [isAgentAuthenticated, setIsAgentAuthenticated] = useState(false);

  // Check for existing session on initial load
  useEffect(() => {
    const loadSession = async () => {
      try {
        const storedUser = await AsyncStorage.getItem('user');
        if (storedUser) {
          setUser(JSON.parse(storedUser));
          setIsUserAuthenticated(true);
        }
        const storedAgent = await AsyncStorage.getItem('agent');
        if (storedAgent) {
          setAgent(JSON.parse(storedAgent));
          setIsAgentAuthenticated(true);
        }
      } catch (e) {
        // handle error if needed
      }
    };
    loadSession();
  }, []);

  const loginUser = async (userData) => {
    setUser(userData);
    setIsUserAuthenticated(true);
    await AsyncStorage.setItem('user', JSON.stringify(userData));
  };

  const logoutUser = async () => {
    setUser(null);
    setIsUserAuthenticated(false);
    await AsyncStorage.removeItem('user');
  };

  // Agent login/logout
  const loginAgent = async (agentData) => {
    setAgent(agentData);
    setIsAgentAuthenticated(true);
    await AsyncStorage.setItem('agent', JSON.stringify(agentData));
  };

  const logoutAgent = async () => {
    setAgent(null);
    setIsAgentAuthenticated(false);
    await AsyncStorage.removeItem('agent');
  };

  return (
    <GlobalStateContext.Provider
      value={{
        user,
        agent,
        isUserAuthenticated,
        isAgentAuthenticated,
        loginUser,
        logoutUser,
        loginAgent,
        logoutAgent,
        setUser,
        setAgent
      }}
    >
      {children}
    </GlobalStateContext.Provider>
  );
};