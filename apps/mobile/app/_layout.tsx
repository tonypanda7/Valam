import Index from './index'
import { StatusBar } from 'expo-status-bar'
import { QueryClientProvider } from '@tanstack/react-query'
import { client } from '../src/services/api'
import { Platform, View } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { ThemeProvider, useTheme } from '../src/theme/ThemeContext'

function AppFrame() {
  const { colors, dark } = useTheme()
  return (
    <View style={{ flex: 1, alignItems: 'center', backgroundColor: colors.outside }}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <SafeAreaProvider
        style={{
          flex: 1,
          width: '100%',
          backgroundColor: colors.background,
          overflow: 'hidden',
          maxWidth: Platform.OS === 'web' ? 420 : undefined,
        }}
      >
        <Index />
      </SafeAreaProvider>
    </View>
  )
}

export default function Layout() {
  return (
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <AppFrame />
      </ThemeProvider>
    </QueryClientProvider>
  )
}
