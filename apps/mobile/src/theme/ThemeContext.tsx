import React, { createContext, useContext, useEffect, useState } from 'react'
import { Platform } from 'react-native'
import * as SecureStore from 'expo-secure-store'
import { lightColors, darkColors } from './color'

type ThemeContextType = {
  dark: boolean
  toggleDark: () => void
  colors: typeof lightColors
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined)

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const [dark, setDark] = useState(false)

  useEffect(() => {
    ;(Platform.OS === 'web'
      ? Promise.resolve(localStorage.getItem('valam.dark'))
      : SecureStore.getItemAsync('darkMode')
    ).then((v) => {
      if (v === '1') setDark(true)
    })
  }, [])

  const toggleDark = () => {
    setDark((prev) => {
      const next = !prev
      if (Platform.OS === 'web') localStorage.setItem('valam.dark', next ? '1' : '0')
      else SecureStore.setItemAsync('darkMode', next ? '1' : '0')
      return next
    })
  }

  return (
    <ThemeContext.Provider value={{ dark, toggleDark, colors: dark ? darkColors : lightColors }}>
      {children}
    </ThemeContext.Provider>
  )
}

export const useTheme = () => {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider')
  return ctx
}
