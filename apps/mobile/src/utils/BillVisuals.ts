import {
  Bolt,
  Building2,
  CreditCard,
  Droplets,
  Film,
  type LucideIcon,
  Smartphone,
  Tv,
  Wifi,
} from 'lucide-react-native'

type BillVisual = {
  Icon: LucideIcon
  color: string
}

const DEFAULT_BILL_VISUAL: BillVisual = { Icon: CreditCard, color: '#64766d' }

/** Returns a stable icon and colour for a bill name without depending on API data. */
export const getBillVisual = (name: string | null | undefined): BillVisual => {
  const normalizedName = name?.toLowerCase() ?? ''

  if (/(electric|power|energy)/.test(normalizedName)) return { Icon: Bolt, color: '#b37b30' }
  if (/(water)/.test(normalizedName)) return { Icon: Droplets, color: '#0ea5e9' }
  if (/(rent|mortgage|housing)/.test(normalizedName)) return { Icon: Building2, color: '#627853' }
  if (/(internet|broadband|wifi)/.test(normalizedName)) return { Icon: Wifi, color: '#2f807b' }
  if (/(phone|mobile|recharge)/.test(normalizedName)) return { Icon: Smartphone, color: '#3b82f6' }
  if (/(netflix|prime|spotify|subscription|stream)/.test(normalizedName))
    return { Icon: Film, color: '#ef4444' }
  if (/(tv|cable)/.test(normalizedName)) return { Icon: Tv, color: '#ac6348' }

  return DEFAULT_BILL_VISUAL
}
