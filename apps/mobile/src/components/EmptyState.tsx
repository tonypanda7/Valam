import { View, Text, StyleSheet } from 'react-native'

interface Props {
  icon: string
  title: string
  message: string
}

export default function EmptyState({ icon, title, message }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.icon}>{icon}</Text>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40, marginTop: 40 },
  icon: { fontSize: 48, marginBottom: 16 },
  title: { fontSize: 18, fontWeight: '600', color: '#12392e', marginBottom: 8 },
  message: { fontSize: 14, color: '#64766d', textAlign: 'center', lineHeight: 20 },
})
