import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  PartnerProfile,
  PartnerRegistrationDraft,
  PartnerSession,
} from '../types/domain';

const KEYCHAIN_SERVICE = 'com.appugenannypartner.session';
const ONBOARDING_SEEN_KEY = '@appuge_partner/onboarding_seen_v1';
const REGISTRATION_DRAFT_KEY = '@appuge_partner/registration_draft_v1';
const NOTIFICATION_PREFS_KEY = '@appuge_partner/notification_prefs_v1';
const LOCAL_PROFILE_KEY = '@appuge_partner/local_profile_v1';

interface KeychainModule {
  setGenericPassword: (
    username: string,
    password: string,
    options?: { service?: string; accessible?: string },
  ) => Promise<unknown>;
  getGenericPassword: (options?: {
    service?: string;
  }) => Promise<false | { username: string; password: string }>;
  resetGenericPassword: (options?: { service?: string }) => Promise<boolean>;
  ACCESSIBLE?: { WHEN_UNLOCKED_THIS_DEVICE_ONLY?: string };
}

function getKeychain(): KeychainModule | null {
  try {
    const mod = require('react-native-keychain');
    if (mod && typeof mod.setGenericPassword === 'function') {
      return mod as KeychainModule;
    }
    return null;
  } catch {
    return null;
  }
}

// In-memory fallback only when Keychain native module is absent (e.g. Jest test environment)
let memorySessionFallback: string | null = null;

/**
 * Securely persists authentication credentials and role metadata using native
 * Keychain (iOS) / Keystore (Android). Never stores auth tokens in AsyncStorage.
 */
export const secureAuthStorage = {
  async saveSession(session: PartnerSession): Promise<void> {
    if (session.role !== 'PARTNER_NANNY') {
      throw new Error('Unauthorized role: only PARTNER_NANNY accounts may sign in.');
    }
    const serialized = JSON.stringify(session);
    const keychain = getKeychain();
    if (keychain) {
      await keychain.setGenericPassword(session.partnerId, serialized, {
        service: KEYCHAIN_SERVICE,
        accessible: keychain.ACCESSIBLE?.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      });
      return;
    }
    memorySessionFallback = serialized;
  },

  async loadSession(): Promise<PartnerSession | null> {
    try {
      const keychain = getKeychain();
      let raw: string | null = null;

      if (keychain) {
        const creds = await keychain.getGenericPassword({
          service: KEYCHAIN_SERVICE,
        });
        if (creds && creds.password) {
          raw = creds.password;
        }
      } else {
        raw = memorySessionFallback;
      }

      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw) as PartnerSession;
      if (parsed.role !== 'PARTNER_NANNY' || !parsed.accessToken) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  },

  async clearSession(): Promise<void> {
    memorySessionFallback = null;
    const keychain = getKeychain();
    if (keychain) {
      try {
        await keychain.resetGenericPassword({ service: KEYCHAIN_SERVICE });
      } catch {
        // Ignore clear errors on logout
      }
    }
  },
};

/**
 * Non-sensitive UI & registration progress storage.
 */
export const localPreferenceStorage = {
  async hasSeenOnboarding(): Promise<boolean> {
    try {
      const val = await AsyncStorage.getItem(ONBOARDING_SEEN_KEY);
      return val === 'true';
    } catch {
      return false;
    }
  },

  async markOnboardingSeen(): Promise<void> {
    try {
      await AsyncStorage.setItem(ONBOARDING_SEEN_KEY, 'true');
    } catch {
      // Non-fatal
    }
  },

  async saveRegistrationDraft(
    phone: string,
    draft: PartnerRegistrationDraft,
  ): Promise<void> {
    try {
      await AsyncStorage.setItem(
        `${REGISTRATION_DRAFT_KEY}:${phone}`,
        JSON.stringify({ ...draft, lastSavedAt: new Date().toISOString() }),
      );
    } catch {
      // Non-fatal
    }
  },

  async loadRegistrationDraft(
    phone: string,
  ): Promise<PartnerRegistrationDraft | null> {
    try {
      const raw = await AsyncStorage.getItem(`${REGISTRATION_DRAFT_KEY}:${phone}`);
      return raw ? (JSON.parse(raw) as PartnerRegistrationDraft) : null;
    } catch {
      return null;
    }
  },

  async clearRegistrationDraft(phone: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(`${REGISTRATION_DRAFT_KEY}:${phone}`);
    } catch {
      // Non-fatal
    }
  },

  async saveNotificationPrefs(prefsJson: string): Promise<void> {
    try {
      await AsyncStorage.setItem(NOTIFICATION_PREFS_KEY, prefsJson);
    } catch {
      // Non-fatal
    }
  },

  async loadNotificationPrefs(): Promise<string | null> {
    try {
      return await AsyncStorage.getItem(NOTIFICATION_PREFS_KEY);
    } catch {
      return null;
    }
  },

  async savePartnerProfile(profile: PartnerProfile): Promise<void> {
    try {
      await AsyncStorage.setItem(
        `${LOCAL_PROFILE_KEY}:${profile.id}`,
        JSON.stringify(profile),
      );
    } catch {
      // Non-fatal
    }
  },

  async loadPartnerProfile(partnerId: string): Promise<PartnerProfile | null> {
    try {
      const raw = await AsyncStorage.getItem(`${LOCAL_PROFILE_KEY}:${partnerId}`);
      return raw ? (JSON.parse(raw) as PartnerProfile) : null;
    } catch {
      return null;
    }
  },
};
