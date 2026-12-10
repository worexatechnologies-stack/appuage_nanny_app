import { PermissionsAndroid, Platform } from 'react-native';

export type PermissionOutcome = 'granted' | 'denied' | 'blocked';

/**
 * Privacy-conscious permission helper.
 * Requests coarse zone proximity ONLY when going Online or Checking In,
 * and handles denials gracefully without blocking app usage.
 */
export async function requestApproximateLocationPermission(): Promise<PermissionOutcome> {
  if (Platform.OS !== 'android') {
    // iOS prompts via Info.plist WhenInUse description when location services are invoked
    return 'granted';
  }

  try {
    const alreadyGranted = await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
    );
    if (alreadyGranted) {
      return 'granted';
    }

    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
      {
        title: 'Approximate Service Area Check',
        message:
          'Appuge Nanny Partner uses your approximate zone only when you go online or check in to a confirmed session. Exact residence details remain protected.',
        buttonPositive: 'Allow Zone Check',
        buttonNegative: 'Not Now',
      },
    );

    if (result === PermissionsAndroid.RESULTS.GRANTED) {
      return 'granted';
    }
    if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
      return 'blocked';
    }
    return 'denied';
  } catch {
    return 'denied';
  }
}

export async function requestNotificationPermission(): Promise<PermissionOutcome> {
  if (Platform.OS !== 'android' || Number(Platform.Version) < 33) {
    return 'granted';
  }

  try {
    const postNotifications = (PermissionsAndroid.PERMISSIONS as Record<string, string>)
      .POST_NOTIFICATIONS;
    if (!postNotifications) {
      return 'granted';
    }

    const granted = await PermissionsAndroid.check(postNotifications as never);
    if (granted) {
      return 'granted';
    }

    const result = await PermissionsAndroid.request(postNotifications as never, {
      title: 'Care Request & Shift Alerts',
      message:
        'Enable notifications to receive timely booking requests, schedule confirmations, and arrival reminders.',
      buttonPositive: 'Enable Alerts',
      buttonNegative: 'Later',
    });

    if (result === PermissionsAndroid.RESULTS.GRANTED) {
      return 'granted';
    }
    if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
      return 'blocked';
    }
    return 'denied';
  } catch {
    return 'denied';
  }
}
