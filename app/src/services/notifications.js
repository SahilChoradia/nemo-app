import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { apiFetch } from '../api/client';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function syncLocalReminders(prefs) {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();

    if (prefs?.budget_reminders) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Nemo budget check-in',
          body: 'Take 10 seconds to check your category budgets today.',
          data: { screen: 'Budgets' },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: 60 * 60 * 24 * 3,
          repeats: true,
        },
      });
    }

    if (prefs?.goal_reminders) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Keep your Nemo goals growing',
          body: 'Even a small top-up brings your savings goal closer.',
          data: { screen: 'Goals' },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: 60 * 60 * 24 * 7,
          repeats: true,
        },
      });
    }
  } catch {
    // Notification scheduling may be unavailable in simulator or restricted environments
  }
}

export async function registerPushAndSyncReminders(prefs) {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Nemo reminders',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }

    const existing = await Notifications.getPermissionsAsync();
    let status = existing.status;
    if (status !== 'granted') {
      const asked = await Notifications.requestPermissionsAsync();
      status = asked.status;
    }
    if (status !== 'granted') return null;

    await syncLocalReminders(prefs);

    const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
    if (!Device.isDevice || isExpoGo) return null;

    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ||
      Constants?.easConfig?.projectId;

    const tokenRes = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined
    ).catch(() => null);

    const expoToken = tokenRes?.data;
    if (expoToken) {
      await apiFetch('/notifications/push-token', {
        method: 'POST',
        body: JSON.stringify({ token: expoToken, platform: Platform.OS }),
      }).catch(() => {});
    }
    return expoToken || null;
  } catch {
    return null;
  }
}

export function routeFromNotificationData(data, navigation) {
  if (!data || !navigation?.isReady?.()) return;
  const target = data.screen;
  if (target === 'Budgets' || target === 'Goals') {
    navigation.navigate('MainTabs', { screen: 'Budgets' });
  } else if (target === 'Home') {
    navigation.navigate('MainTabs', { screen: 'Home' });
  }
}
