/* eslint-env jest */
const mockSafeAreaContext =
  require('react-native-safe-area-context/jest/mock').default;

jest.mock('react-native-safe-area-context', () => mockSafeAreaContext);

jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map();
  return {
    setItem: jest.fn(async (key, value) => {
      store.set(key, value);
    }),
    getItem: jest.fn(async key => (store.has(key) ? store.get(key) : null)),
    removeItem: jest.fn(async key => {
      store.delete(key);
    }),
    clear: jest.fn(async () => {
      store.clear();
    }),
  };
});

jest.mock('@react-native-community/netinfo', () => ({
  addEventListener: jest.fn(() => jest.fn()),
  fetch: jest.fn(async () => ({
    isConnected: true,
    isInternetReachable: true,
  })),
}));

jest.mock('react-native-keychain', () => {
  let saved = false;
  return {
    ACCESSIBLE: {
      WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WhenUnlockedThisDeviceOnly',
    },
    setGenericPassword: jest.fn(async (username, password) => {
      saved = { username, password };
      return true;
    }),
    getGenericPassword: jest.fn(async () => saved),
    resetGenericPassword: jest.fn(async () => {
      saved = false;
      return true;
    }),
  };
});

jest.mock('react-native-haptic-feedback', () => ({
  __esModule: true,
  default: {
    trigger: jest.fn(),
  },
}));

jest.mock('lucide-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  return new Proxy(
    {},
    {
      get: (_target, prop) => {
        if (prop === '__esModule') {
          return true;
        }
        return props => React.createElement(View, { testID: `icon-${String(prop)}`, ...props });
      },
    },
  );
});
