import Index from './index'
import { StatusBar } from 'expo-status-bar'
import { QueryClientProvider } from '@tanstack/react-query'
import { client } from '../src/services/api'
import {
  useFonts,
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
} from '@expo-google-fonts/dm-sans'
import { Fraunces_500Medium, Fraunces_700Bold } from '@expo-google-fonts/fraunces'
import { Platform, View } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { colors } from '../src/ui'

export default function Layout() {
  const [loaded, error] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
    Fraunces_500Medium,
    Fraunces_700Bold,
  })
  if (!loaded && !error) return null
  return (
    <QueryClientProvider client={client}>
      <StatusBar style="dark" />
      <View
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#e6ebe5' }}
      >
        <SafeAreaProvider
          style={[
            { flex: 1, width: '100%', backgroundColor: colors.paper },
            Platform.OS === 'web' && {
              maxWidth: 390,
              maxHeight: 845,
              borderRadius: 30,
              overflow: 'hidden',
              paddingVertical: 14,
            },
          ]}
        >
          <Index />
        </SafeAreaProvider>
      </View>
    </QueryClientProvider>
  )
}
