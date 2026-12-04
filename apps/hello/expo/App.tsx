import { StatusBar } from 'expo-status-bar';
import { useCallback, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { mark } from 'marker-expo';

export default function App() {
  // FullyDrawn, once: one frame after the greeting is laid out (as apps/feed/expo's FlashList onLoad + rAF).
  const drawn = useRef(false);
  const onLayout = useCallback(() => {
    if (drawn.current) return;
    drawn.current = true;
    requestAnimationFrame(() => mark('FullyDrawn'));
  }, []);

  return (
    <View style={styles.container}>
      <Text testID="greeting" onLayout={onLayout}>Open up App.tsx to start working on your app!</Text>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
