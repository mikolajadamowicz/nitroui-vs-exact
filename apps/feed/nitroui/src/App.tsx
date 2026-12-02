import { Platform } from 'nitro-ui-core'
import { createBottomTabNavigator, createStackNavigator, NavigationContainer } from 'nitro-ui-navigation'
import homeIcon from './assets/icons/home.svg'
import exploreIcon from './assets/icons/explore.svg'
import { feedItems } from './data/feed'
import { DetailScreen } from './screens/DetailScreen'
import { FeedScreen } from './screens/FeedScreen'
import { FormScreen } from './screens/FormScreen'
import type { FeedStackRoutes, TabRoutes } from './screens/routes'
import { StressScreen } from './screens/StressScreen'

const Tab = createBottomTabNavigator<TabRoutes>()
const FeedStack = createStackNavigator<FeedStackRoutes>()

function FeedTab() {
  return (
    <FeedStack.Navigator>
      <FeedStack.Screen name="FeedHome" component={FeedScreen} options={{ title: 'Feed' }} />
      <FeedStack.Screen
        name="Detail"
        component={DetailScreen}
        options={({ route }) => ({ title: titleFor(route.params.index) })}
      />
    </FeedStack.Navigator>
  )
}

function titleFor(index: number): string {
  return feedItems[index]?.title ?? ''
}

export function App() {
  return (
    <NavigationContainer>
      <Tab.Navigator>
        <Tab.Screen
          name="Feed"
          component={FeedTab}
          options={{ title: 'Feed', tabBarIcon: Platform.select({ ios: { sfSymbol: 'list.bullet' }, android: homeIcon }) }}
        />
        <Tab.Screen
          name="Form"
          component={FormScreen}
          options={{ title: 'Form', tabBarIcon: Platform.select({ ios: { sfSymbol: 'square.and.pencil' }, android: exploreIcon }) }}
        />
        <Tab.Screen
          name="Stress"
          component={StressScreen}
          options={{ title: 'Stress', tabBarIcon: Platform.select({ ios: { sfSymbol: 'speedometer' }, android: exploreIcon }) }}
        />
      </Tab.Navigator>
    </NavigationContainer>
  )
}
