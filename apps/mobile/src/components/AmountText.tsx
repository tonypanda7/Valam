import { Text, TextStyle, StyleProp } from 'react-native'

interface Props {
  paise: number
  style?: StyleProp<TextStyle>
  showSign?: boolean // show + or - prefix
  type?: 'INCOME' | 'EXPENSE' | 'TRANSFER'
}

// Single source of truth for displaying money
// Always converts paise to rupees — never format money anywhere else
export default function AmountText({ paise, style, showSign, type }: Props) {
  const rupees = (paise / 100).toFixed(2)
  const sign = showSign && type === 'INCOME' ? '+' : showSign && type === 'EXPENSE' ? '-' : ''
  const color = type === 'INCOME' ? '#16a34a' : type === 'EXPENSE' ? '#dc2626' : '#374151'
  const display = `${sign}₹${Number(rupees).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

  return <Text style={[{ color, fontWeight: '600' }, style]}>{display}</Text>
}
