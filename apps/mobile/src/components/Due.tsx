import { View } from 'react-native'
import { money } from '../data'
import { BLUE, YELLOW } from '../theme/color'
import { Label, Action, layout } from './Design'

type DueProps = {
  name: string
  amount: number
  date: Date
  frequency: string
  pay?: () => void
  remove?: () => void
  busy?: boolean
}
export function Due({ name, amount, date, frequency, pay, remove, busy }: DueProps) {
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  const repeat = frequency?.slice(0, 1) + frequency?.slice(1).toLowerCase()
  const status =
    date.toDateString() === tomorrow.toDateString()
      ? 'Due tomorrow'
      : date.toDateString() === new Date().toDateString()
        ? 'Due today'
        : date < new Date()
          ? 'Overdue'
          : repeat
  return (
    <View style={[layout.row, { gap: 14 }]}>
      <View
        style={[layout.center, { backgroundColor: YELLOW, borderRadius: 16, width: 50, height: 54 }]}
      >
        <Label kind="bold" style={{ color: BLUE }}>
          {date.getDate()}
        </Label>
        <Label style={{ fontSize: 11, lineHeight: 12, color: BLUE }}>
          {date.toLocaleString('en-IN', { month: 'short' })}
        </Label>
      </View>
      <View style={[layout.col, { flex: 1 }]}>
        <Label>{name}</Label>
        <Label kind="small">{status}</Label>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Label kind="bold">{money(amount)}</Label>
        {(pay || remove) && (
          <View style={layout.row}>
            {pay && (
              <Action disabled={busy} onPress={pay}>
                Paid
              </Action>
            )}
            {remove && <Action onPress={remove}>Delete</Action>}
          </View>
        )}
      </View>
    </View>
  )
}
