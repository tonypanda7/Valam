import { Text, TextStyle, StyleProp } from 'react-native'

import { useTheme } from '../theme/ThemeContext'
import { money, signed } from '../data'
interface Props {
  paise: number
  style?: StyleProp<TextStyle>
  showSign?: boolean // show + or - prefix
  type?: 'INCOME' | 'EXPENSE' | 'TRANSFER'
}

// Single source of truth for displaying money
// Always converts paise to rupees — never format money anywhere else
export default function AmountText({ paise, style, showSign, type }: Props) {
  const { colors } = useTheme()
  const sign = showSign && type === 'INCOME' ? '+' : showSign && type === 'EXPENSE' ? '−' : ''
  const color = type === 'INCOME' ? colors.primary : colors.foreground
  const display = sign ? sign + money(paise) : signed(paise)
  return <Text style={[{ color, fontWeight: '600' }, style]}>{display}</Text>
}
