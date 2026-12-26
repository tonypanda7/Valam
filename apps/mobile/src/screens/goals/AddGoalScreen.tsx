import React, { useState } from 'react'
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from 'react-native'
import { goalAPI } from '../../services/api'
import { useTheme } from '../../theme/ThemeContext'
import { fonts } from '../../theme/color'

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

const formatDateKey = (date: Date) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const formatDisplayDate = (dateKey: string) => {
  if (!dateKey) return 'Choose a date (Optional)'
  return new Date(`${dateKey}T00:00:00`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export default function AddGoalScreen({ navigation }: any) {
  const { colors } = useTheme()
  const styles = createStyles(colors)
  const [name, setName] = useState('')
  const [targetAmount, setTargetAmount] = useState('')
  const [emoji, setEmoji] = useState('🎯')
  const [description, setDescription] = useState('')
  const [deadline, setDeadline] = useState('')
  const [loading, setLoading] = useState(false)
  const [calendarVisible, setCalendarVisible] = useState(false)
  const [calendarMonth, setCalendarMonth] = useState(() => new Date())

  const openCalendar = () => {
    setCalendarMonth(deadline ? new Date(`${deadline}T00:00:00`) : new Date())
    setCalendarVisible(true)
  }

  const selectDate = (day: number) => {
    setDeadline(formatDateKey(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day)))
    setCalendarVisible(false)
  }

  const changeMonth = (amount: number) => {
    setCalendarMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1))
  }

  const handleSubmit = async () => {
    if (!name || !targetAmount) {
      Alert.alert('Error', 'Please fill in the Name and Target Amount fields')
      return
    }

    const parsedAmount = parseFloat(targetAmount)
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      Alert.alert('Error', 'Please enter a valid positive number for the target amount')
      return
    }

    // Convert Rupees to Paise (multiply by 100)
    const targetPaise = Math.round(parsedAmount * 100)

    let parsedDeadline: string | undefined = undefined
    if (deadline.trim()) {
      const dateRegex = /^\d{4}-\d{2}-\d{2}$/
      if (!dateRegex.test(deadline)) {
        Alert.alert('Error', 'Please enter a valid date in YYYY-MM-DD format (e.g. 2026-12-31)')
        return
      }
      parsedDeadline = deadline
    }

    try {
      setLoading(true)
      await goalAPI.create({
        name,
        targetAmount: targetPaise,
        emoji,
        description: description.trim() || undefined,
        deadline: parsedDeadline,
      })
      Alert.alert('Success', 'Goal created successfully!')
      navigation.goBack()
    } catch (err: any) {
      console.error(err)
      Alert.alert('Error', err.response?.data?.message || 'Failed to create goal')
    } finally {
      setLoading(false)
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: 'transparent' }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.formGroup}>
          <Text style={styles.label}>Choose an emoji</Text>
          <View style={styles.emojiGrid}>
            {['🎯', '🚗', '✈️', '🏠', '💍', '💻', '🎓', '🏥', '🏖️', '💰'].map((em) => (
              <TouchableOpacity
                key={em}
                style={[styles.emojiBtn, emoji === em && styles.emojiBtnSelected]}
                onPress={() => setEmoji(em)}
              >
                <Text style={styles.emojiText}>{em}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Goal name *</Text>
          <TextInput
            placeholderTextColor={colors.mutedForeground}
            style={styles.input}
            placeholder="e.g. New Laptop, Vacation to Goa"
            value={name}
            onChangeText={setName}
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Target in ₹ *</Text>
          <TextInput
            placeholderTextColor={colors.mutedForeground}
            style={styles.input}
            placeholder="e.g. 50000"
            value={targetAmount}
            onChangeText={setTargetAmount}
            keyboardType="numeric"
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Deadline (optional)</Text>
          <TouchableOpacity style={styles.datePicker} onPress={openCalendar} activeOpacity={0.75}>
            <Text style={[styles.datePickerText, !deadline && styles.datePickerPlaceholder]}>
              {formatDisplayDate(deadline)}
            </Text>
            <Text style={styles.calendarIcon}>▣</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Description (optional)</Text>
          <TextInput
            placeholderTextColor={colors.mutedForeground}
            style={[styles.input, styles.textArea]}
            placeholder="e.g. Saving for Apple MacBook Pro 16-inch"
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={3}
          />
        </View>

        <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit} disabled={loading}>
          {loading ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text style={styles.submitBtnText}>Create goal</Text>
          )}
        </TouchableOpacity>

        <Modal
          visible={calendarVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setCalendarVisible(false)}
        >
          <TouchableOpacity
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPressOut={() => setCalendarVisible(false)}
          >
            <TouchableOpacity activeOpacity={1} style={styles.calendarModal}>
              <View style={styles.calendarHeader}>
                <TouchableOpacity onPress={() => changeMonth(-1)} style={styles.monthButton}>
                  <Text style={styles.monthButtonText}>‹</Text>
                </TouchableOpacity>
                <Text style={styles.monthTitle}>
                  {MONTH_NAMES[calendarMonth.getMonth()]} {calendarMonth.getFullYear()}
                </Text>
                <TouchableOpacity onPress={() => changeMonth(1)} style={styles.monthButton}>
                  <Text style={styles.monthButtonText}>›</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.calendarGrid}>
                {WEEKDAYS.map((weekday) => (
                  <Text key={weekday} style={styles.weekday}>
                    {weekday}
                  </Text>
                ))}
                {Array.from({
                  length: new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1).getDay(),
                }).map((_, index) => (
                  <View key={`blank-${index}`} style={styles.calendarDay} />
                ))}
                {Array.from(
                  {
                    length: new Date(
                      calendarMonth.getFullYear(),
                      calendarMonth.getMonth() + 1,
                      0,
                    ).getDate(),
                  },
                  (_, index) => index + 1,
                ).map((day) => {
                  const dateKey = formatDateKey(
                    new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day),
                  )
                  const selected = dateKey === deadline
                  return (
                    <TouchableOpacity
                      key={dateKey}
                      style={[styles.calendarDay, selected && styles.calendarDaySelected]}
                      onPress={() => selectDate(day)}
                    >
                      <Text style={[styles.calendarDayText, selected && styles.calendarDayTextSelected]}>
                        {day}
                      </Text>
                    </TouchableOpacity>
                  )
                })}
              </View>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const createStyles = (colors: any) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: 'transparent',
    },
    content: {
      paddingHorizontal: 22,
      paddingBottom: 40,
    },
    emojiDisplay: {
      fontSize: 64,
      textAlign: 'center',
      marginVertical: 20,
    },
    formGroup: {
      marginBottom: 20,
    },
    label: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.foreground,
      marginBottom: 8,
      fontFamily: fonts.bodyBold,
    },
    input: {
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: 12,
      minHeight: 48,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 15,
      fontFamily: fonts.body,
      color: colors.foreground,
      backgroundColor: colors.card,
    },
    datePicker: {
      minHeight: 50,
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: 12,
      paddingHorizontal: 12,
      backgroundColor: colors.card,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    datePickerText: {
      fontSize: 15,
      color: colors.foreground,
      fontFamily: fonts.body,
    },
    datePickerPlaceholder: {
      color: colors.mutedForeground,
    },
    calendarIcon: {
      fontSize: 19,
      color: colors.mutedForeground,
    },
    textArea: {
      height: 80,
      textAlignVertical: 'top',
    },
    emojiGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginBottom: 8,
    },
    emojiBtn: {
      width: 44,
      height: 44,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.line,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: colors.card,
    },
    emojiBtnSelected: {
      borderColor: '#ffff99',
      backgroundColor: '#ffff99',
    },
    emojiText: {
      fontSize: 20,
    },
    submitBtn: {
      backgroundColor: colors.primary,
      borderRadius: 12,
      padding: 16,
      alignItems: 'center',
      marginTop: 12,
    },
    submitBtnText: {
      color: colors.primaryForeground,
      fontSize: 16,
      fontWeight: '700',
      fontFamily: fonts.bodyBold,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(15, 23, 42, 0.5)',
      justifyContent: 'center',
      padding: 20,
    },
    calendarModal: {
      backgroundColor: colors.card,
      borderRadius: 20,
      padding: 20,
      borderWidth: 1,
      borderColor: colors.line,
    },
    calendarHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 16,
    },
    monthButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    monthButtonText: {
      fontSize: 20,
      color: colors.foreground,
    },
    monthTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.foreground,
      fontFamily: fonts.bodyBold,
    },
    calendarGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
    },
    weekday: {
      width: '14.285%',
      textAlign: 'center',
      fontSize: 12,
      fontWeight: '700',
      color: colors.mutedForeground,
      paddingBottom: 8,
      fontFamily: fonts.bodyBold,
    },
    calendarDay: {
      width: '14.285%',
      aspectRatio: 1,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 18,
    },
    calendarDaySelected: {
      backgroundColor: colors.primary,
    },
    calendarDayText: {
      fontSize: 14,
      color: colors.foreground,
      fontFamily: fonts.mono,
    },
    calendarDayTextSelected: {
      color: colors.primaryForeground,
      fontWeight: '700',
    },
  })
