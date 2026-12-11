import React from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PartnerProvider } from './src/context/PartnerContext';
import { PartnerAppRoot } from './src/navigation/PartnerAppRoot';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { GOOGLE_OAUTH_WEB_CLIENT_ID } from './src/services/api/config';

GoogleSignin.configure({
  webClientId: GOOGLE_OAUTH_WEB_CLIENT_ID,
  offlineAccess: false,
});

function App(): React.JSX.Element {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      <PartnerProvider>
        <PartnerAppRoot />
      </PartnerProvider>
    </SafeAreaProvider>
  );
}

export default App;
