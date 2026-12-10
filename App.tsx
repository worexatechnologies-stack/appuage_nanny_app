import React from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PartnerProvider } from './src/context/PartnerContext';
import { PartnerAppRoot } from './src/navigation/PartnerAppRoot';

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
