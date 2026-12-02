import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { FeedStackParamList } from './src/navigation';
import DetailScreen from './src/screens/DetailScreen';
import FeedScreen from './src/screens/FeedScreen';
import FormScreen from './src/screens/FormScreen';
import StressScreen from './src/screens/StressScreen';

const Tab = createBottomTabNavigator();
const FeedStack = createNativeStackNavigator<FeedStackParamList>();

function FeedStackScreen() {
  return (
    <FeedStack.Navigator>
      <FeedStack.Screen name="FeedHome" component={FeedScreen} options={{ title: 'Feed' }} />
      <FeedStack.Screen name="Detail" component={DetailScreen} />
    </FeedStack.Navigator>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <Tab.Navigator initialRouteName="Feed">
          <Tab.Screen
            name="Feed"
            component={FeedStackScreen}
            options={{ title: 'Feed', headerShown: false, tabBarButtonTestID: 'tab-feed' }}
          />
          <Tab.Screen name="Form" component={FormScreen} options={{ title: 'Form', tabBarButtonTestID: 'tab-form' }} />
          <Tab.Screen
            name="Stress"
            component={StressScreen}
            options={{ title: 'Stress', tabBarButtonTestID: 'tab-stress' }}
          />
        </Tab.Navigator>
      </NavigationContainer>
      <StatusBar style="dark" />
    </SafeAreaProvider>
  );
}
