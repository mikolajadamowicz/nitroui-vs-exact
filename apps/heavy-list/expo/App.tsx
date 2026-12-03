// Heavy list (apps/heavy-list/SPEC.md), Expo. The screen is @expo/ui on both platforms: SwiftUI on iOS
// (src/HeavyList.ios.tsx, Exact's own Expo port) and Jetpack Compose on Android (src/HeavyList.android.tsx).
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import HeavyList from './src/HeavyList';

export default function App() {
  return (
    <SafeAreaProvider>
      <HeavyList />
      <StatusBar style="dark" />
    </SafeAreaProvider>
  );
}
