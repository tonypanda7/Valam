import { View } from 'react-native'
import React, { useContext } from 'react'
import { ActivityIndicator } from 'react-native'
import { useAuth } from '../../hooks/useauth'
import { money } from '../../data'
import { Bar, Grid, GridRow, Heading, Hero, LedgerView, Page, Tile } from '../../components/Design'

export default function BudgetScreen({ navigation }: any) {
  const { user, tools } = useAuth()
  const data = useContext(LedgerView)
  if (!data)
    return (
      <Page>
        <ActivityIndicator />
      </Page>
    )
  const limit = user.monthlyLimit
  const remaining = (limit ?? 0) - data.spent
  const count = (kind: string) => data.plans.filter((p) => p.kind === kind && !p.completed).length
  return (
    <Page>
      <Heading>Budget</Heading>
      <Hero
        label={limit ? (remaining < 0 ? 'Over budget' : 'Left this month') : 'Spent this month'}
        value={money(limit ? remaining : data.spent)}
      />
      <Bar fraction={limit ? data.spent / limit : 0} />
      <Grid>
        <GridRow>
          <Tile
            title="Limits"
            subtitle={count('Budget') + (count('Budget') === 1 ? ' category' : ' categories')}
            accent="yellow"
            onPress={() => tools('Limits')}
          />
          <Tile
            title="Dues"
            subtitle={count('Bill') + ' upcoming'}
            onPress={() => navigation.navigate('Bills')}
          />
          <Tile
            title="Goals"
            subtitle={count('Goal') + ' saving'}
            onPress={() => navigation.navigate('Goals')}
          />
        </GridRow>
        <GridRow>
          <Tile
            title="Forecast"
            subtitle="Next 30 days"
            wide
            accent="primary"
            onPress={() => tools('Forecast')}
          />
          <View style={{ flex: 1 }} />
        </GridRow>
      </Grid>
    </Page>
  )
}
