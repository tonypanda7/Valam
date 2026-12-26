import { createContext, useContext } from 'react'
import type { Profile } from '../data'

type Session = {
  user: Profile & { dailyReviewTime: string | null }
  signOut: () => Promise<void>
  tools: (
    page:
      | 'Import'
      | 'Import history'
      | 'SMS'
      | 'Add cash'
      | 'Ask'
      | 'Insights'
      | 'Profile'
      | 'Daily review'
      | 'Plan'
      | 'Limits'
      | 'Forecast'
      | 'Search',
  ) => void
  edit: (id: string) => void
  pending: number
  revision: number
}
export const SessionContext = createContext<Session | null>(null)
export function useAuth() {
  const session = useContext(SessionContext)
  if (!session) throw Error('Sign in to continue.')
  return session
}
