import React from 'react'
import {
  NavigationIndependentTree,
  NavigationContainer,
  DefaultTheme,
  DarkTheme,
} from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { View, Text, StyleSheet, TouchableOpacity, StatusBar } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Home, ReceiptText, LayoutGrid, Settings as SettingsIcon } from 'lucide-react-native'
import { useAuth } from '../hooks/useauth'
import { useTheme } from '../theme/ThemeContext'
import { fonts } from '../theme/color'
import DashboardScreen from '../screens/dashboard/DashboardScreen'
import TransactionsScreen from '../screens/transactions/TransactionsScreen'
import AddTransactionScreen from '../screens/transactions/AddTransactionScreen'
import AccountsScreen from '../screens/accounts/AccountsScreen'
import ReviewScreen from '../screens/review/ReviewScreen'
import SettingsScreen from '../screens/settings/SettingsScreen'
import GoalDetailScreen from '../screens/goals/GoalDetailScreen'
import AddGoalScreen from '../screens/goals/AddGoalScreen'
import BudgetScreen from '../screens/budget/BudgetScreen'
import AddBillScreen from '../screens/bills/AddBillScreen'

import GoalsScreen from '../screens/goals/GoalsScreen'
import BillsScreen from '../screens/bills/BillsScreen'
const Stack = createNativeStackNavigator()
const Tab = createBottomTabNavigator()
const TAB_ITEMS = [
  { name: 'Dashboard', label: 'Home', icon: Home },
  { name: 'Transactions', label: 'Transactions', icon: ReceiptText },
  { name: 'Budget', label: 'Budget', icon: LayoutGrid },
  { name: 'Settings', label: 'Settings', icon: SettingsIcon },
]

function CustomTabBar({ state, navigation, reviewCount }: any) {
  const { dark } = useTheme()
  const insets = useSafeAreaInsets()
  const barBg = dark ? '#dce3d9' : '#12392e'
  const activePillBg = dark ? '#12392e' : '#FFFFFF'
  const activeText = dark ? '#FFFFFF' : '#12392e'
  const inactiveIcon = dark ? 'rgba(0, 0, 0, 0.4)' : 'rgba(255, 255, 255, 0.6)'

  return (
    <View style={[styles.tabBarWrap, { bottom: Math.max(12, insets.bottom + 6) }]}>
      <View style={[styles.tabBar, { backgroundColor: barBg }]}>
        {state.routes.map((route: any, index: number) => {
          const item = TAB_ITEMS.find((t) => t.name === route.name)
          if (!item) return null
          const focused = state.index === index
          const Icon = item.icon
          return (
            <TouchableOpacity
              accessibilityRole="tab"
              accessibilityLabel={item.label}
              key={route.key}
              onPress={() => navigation.navigate(route.name)}
              activeOpacity={0.8}
              style={[styles.tabBtn, focused && { backgroundColor: activePillBg,flex:1.8 }]}
            >
              <View>
                <Icon
                  size={15}
                  strokeWidth={focused ? 2 : 2.3}
                  color={focused ? activeText : inactiveIcon}
                />
                {item.name === 'Settings' && reviewCount > 0 && <View style={styles.dot} />}
              </View>
              {focused && <Text style={[styles.tabLabel, { color: activeText }]}>{item.label}</Text>}
            </TouchableOpacity>
          )
        })}
      </View>
    </View>
  )
}

const AppTabs = () => {
  const { pending: reviewCount } = useAuth()
  return (
    <View style={{ flex: 1 }}>
      <Tab.Navigator
        screenOptions={{ headerShown: false }}
        tabBar={(props) => <CustomTabBar {...props} reviewCount={reviewCount} />}
      >
        <Tab.Screen name="Dashboard" component={DashboardScreen} />
        <Tab.Screen name="Transactions" component={TransactionsScreen} />
        <Tab.Screen name="Budget" component={BudgetScreen} />
        <Tab.Screen name="Settings" component={SettingsScreen} />
      </Tab.Navigator>
    </View>
  )
}

export const Navigation = () => {
  const { colors, dark } = useTheme()
  const navTheme = {
    ...(dark ? DarkTheme : DefaultTheme),
    colors: {
      ...(dark ? DarkTheme.colors : DefaultTheme.colors),
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
    },
  }

  return (
    <NavigationIndependentTree>
      <NavigationContainer theme={navTheme}>
        <StatusBar
          barStyle={dark ? 'light-content' : 'dark-content'}
          backgroundColor="transparent"
          translucent={true}
        />
        <Stack.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: colors.card },
            headerTitleStyle: { color: colors.foreground, fontFamily: fonts.bodyBold },
            headerTintColor: colors.foreground,
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="AppTabs" component={AppTabs} options={{ headerShown: false }} />
          <Stack.Screen
            name="AddTransaction"
            component={AddTransactionScreen}
            options={{ title: 'Add Transaction' }}
          />
          <Stack.Screen name="GoalDetail" component={GoalDetailScreen} options={{ title: 'Goal' }} />
          <Stack.Screen name="AddGoal" component={AddGoalScreen} options={{ title: 'New Goal' }} />
          <Stack.Screen name="AddBill" component={AddBillScreen} options={{ title: 'New Bill' }} />
          <Stack.Screen name="Accounts" component={AccountsScreen} options={{ title: 'Accounts' }} />
          <Stack.Screen name="Review" component={ReviewScreen} options={{ headerShown: false }} />
          <Stack.Screen name="Goals" component={GoalsScreen} />
          <Stack.Screen name="Bills" component={BillsScreen} />
        </Stack.Navigator>
      </NavigationContainer>
    </NavigationIndependentTree>
  )
}

const styles = StyleSheet.create({
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  tabBarWrap: { position: 'absolute', left: 12, right: 12 },
  tabBar: {
    flexDirection: 'row',
    borderRadius: 20,
    padding: 6,
    gap: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 8,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 14,
  },
  tabLabel: { fontSize: 11, fontFamily: fonts.bodySemi },
  dot: {
    position: 'absolute',
    top: -3,
    right: -5,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#dca668',
  },
})
