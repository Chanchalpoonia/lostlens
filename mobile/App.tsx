import React, { useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';

import AuthScreen from './src/screens/AuthScreen';
import HomeScreen from './src/screens/HomeScreen';
import ReportItemScreen from './src/screens/ReportItemScreen';
import MatchesScreen from './src/screens/MatchesScreen';
import CampusMapScreen from './src/screens/CampusMapScreen';
import RewardsScreen from './src/screens/RewardsScreen';
import ChatVerifyScreen from './src/screens/ChatVerifyScreen';
import NotificationsScreen from './src/screens/NotificationsScreen';
import AdminDashboardScreen from './src/screens/AdminDashboardScreen';
import { setAuthToken } from './src/services/api';
import { theme } from './src/theme';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function MainTabs({ user, onLogout }: { user: any; onLogout: () => void }) {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.textMuted,
        tabBarIcon: ({ color, size }) => {
          const icons: Record<string, any> = {
            Home: 'home-outline',
            ReportItem: 'add-circle-outline',
            Matches: 'sparkles-outline',
            CampusMap: 'map-outline',
            Rewards: 'trophy-outline',
          };
          return <Ionicons name={icons[route.name] || 'ellipse-outline'} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Home" options={{ title: 'LostLens' }}>
        {(props) => <HomeScreen {...props} user={user} />}
      </Tab.Screen>
      <Tab.Screen name="ReportItem" component={ReportItemScreen} options={{ title: 'Report' }} />
      <Tab.Screen name="Matches" component={MatchesScreen} options={{ title: 'AI Matches' }} />
      <Tab.Screen name="CampusMap" component={CampusMapScreen} options={{ title: 'Map' }} />
      <Tab.Screen name="Rewards" options={{ title: 'Profile' }}>
        {(props) => <RewardsScreen {...props} user={user} onLogout={onLogout} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}

export default function App() {
  const [user, setUser] = useState<any>(null);

  const handleLogout = () => {
    setAuthToken(null);
    setUser(null);
  };

  return (
    <NavigationContainer>
      <StatusBar style="dark" />
      {!user ? (
        <AuthScreen onAuthenticated={setUser} />
      ) : (
        <Stack.Navigator>
          <Stack.Screen name="MainTabs" options={{ headerShown: false }}>
            {() => <MainTabs user={user} onLogout={handleLogout} />}
          </Stack.Screen>
          <Stack.Screen name="ChatVerify" options={{ title: 'Verify & Chat' }}>
            {(props) => <ChatVerifyScreen {...props} user={user} />}
          </Stack.Screen>
          <Stack.Screen name="Notifications" component={NotificationsScreen} />
          <Stack.Screen
            name="AdminDashboard"
            component={AdminDashboardScreen}
            options={{ title: 'Admin Dashboard' }}
          />
        </Stack.Navigator>
      )}
    </NavigationContainer>
  );
}
