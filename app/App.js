import React, { useEffect, useRef, useState } from 'react';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import {
  useFonts,
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
} from '@expo-google-fonts/nunito';

import { apiFetch } from './src/api/client';
import { registerPushAndSyncReminders, routeFromNotificationData } from './src/services/notifications';
import { useAuthStore } from './src/store/useAuthStore';
import { useTheme } from './src/theme/useTheme';
import { LoadingScreen } from './src/screens/LoadingScreen';
import { SplashScreen } from './src/screens/SplashScreen';
import { AuthScreen } from './src/screens/AuthScreen';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { DashboardScreen } from './src/screens/DashboardScreen';
import { MoneyScreen } from './src/screens/MoneyScreen';
import { BudgetsGoalsScreen } from './src/screens/BudgetsGoalsScreen';
import { ChatScreen } from './src/screens/ChatScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';

const Stack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 20_000,
    },
  },
});
const navigationRef = createNavigationContainerRef();

function MainTabs() {
  const { colors, fonts } = useTheme();

  return (
    <Tabs.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.mintDeep,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.tabBg,
          borderTopColor: colors.border,
          height: 66,
          paddingBottom: 9,
          paddingTop: 7,
        },
        tabBarLabelStyle: {
          fontFamily: fonts.bold,
          fontSize: 11,
        },
        tabBarIcon: ({ color, size, focused }) => {
          const iconMap = {
            Home: focused ? 'home' : 'home-outline',
            Money: focused ? 'wallet' : 'wallet-outline',
            Budgets: focused ? 'pie-chart' : 'pie-chart-outline',
            Chat: focused ? 'sparkles' : 'sparkles-outline',
            Settings: focused ? 'settings' : 'settings-outline',
          };
          return <Ionicons name={iconMap[route.name] || 'ellipse'} size={size} color={color} />;
        },
      })}
    >
      <Tabs.Screen name="Home" component={DashboardScreen} />
      <Tabs.Screen name="Money" component={MoneyScreen} />
      <Tabs.Screen name="Budgets" component={BudgetsGoalsScreen} options={{ title: 'Budgets' }} />
      <Tabs.Screen name="Chat" component={ChatScreen} options={{ title: 'Nemo' }} />
      <Tabs.Screen name="Settings" component={SettingsScreen} />
    </Tabs.Navigator>
  );
}

function RootNavigator({ fontsLoaded, minIntroDone }) {
  const ready = useAuthStore((s) => s.ready);
  const splashDone = useAuthStore((s) => s.splashDone);
  const token = useAuthStore((s) => s.token);
  const profile = useAuthStore((s) => s.profile);
  const hydrate = useAuthStore((s) => s.hydrate);

  const syncedNotifications = useRef(false);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (!token || !profile?.onboarding_done || syncedNotifications.current) return;
    syncedNotifications.current = true;
    apiFetch('/notifications/prefs')
      .then((prefs) => registerPushAndSyncReminders(prefs))
      .catch(() => {});
  }, [token, profile?.onboarding_done]);

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response?.notification?.request?.content?.data;
      routeFromNotificationData(data, navigationRef);
    });

    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        const data = response?.notification?.request?.content?.data;
        if (data) routeFromNotificationData(data, navigationRef);
      })
      .catch(() => {});

    return () => sub?.remove?.();
  }, []);

  if (!fontsLoaded || !ready || !minIntroDone) {
    return <LoadingScreen fontsLoaded={fontsLoaded} hasToken={Boolean(token)} />;
  }

  return (
    <NavigationContainer ref={navigationRef}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!splashDone && !token ? (
          <Stack.Screen name="Splash" component={SplashScreen} />
        ) : !token ? (
          <Stack.Screen name="Auth" component={AuthScreen} />
        ) : !profile?.onboarding_done ? (
          <Stack.Screen name="Onboarding" component={OnboardingScreen} />
        ) : (
          <Stack.Screen name="MainTabs" component={MainTabs} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
  });
  const [minIntroDone, setMinIntroDone] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setMinIntroDone(true), 1450);
    return () => clearTimeout(timer);
  }, []);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <RootNavigator fontsLoaded={fontsLoaded} minIntroDone={minIntroDone} />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
