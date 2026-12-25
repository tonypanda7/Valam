import { Slot } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useFonts, DMSans_400Regular, DMSans_500Medium, DMSans_700Bold } from '@expo-google-fonts/dm-sans'
import { Fraunces_500Medium, Fraunces_700Bold } from '@expo-google-fonts/fraunces'
import { Platform, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { colors } from '../src/ui'

const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
export default function Layout() {
  const [loaded, error] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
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
        <SafeAreaView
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
          <Slot />
        </SafeAreaView>
      </View>
    </QueryClientProvider>
  )
}
