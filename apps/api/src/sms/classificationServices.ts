import { counterparty } from '../counterparty'
import prisma from './storage'
import type { Category, CategorySource, IdentifierType } from './storage'
import { classifySarvam } from './sarvamService'

export const extractIdentifier = (description: string) => {
  const identifier = description.match(/([a-zA-Z0-9._-]+@[a-zA-Z]+)/i)
  if (identifier) return identifier[1].toLowerCase()

  return description
    .toUpperCase()
    .replace(/^(UPI|NEFT|RTGS|IMPS|POS|ATM|EMI|SI|ACH|NACH)[\/\-\s]*/i, '')
    .replace(/\s+\d{6,}.*$/, '') // trailing reference numbers
    .replace(/[^A-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .slice(0, 3) // first 3 words — core merchant name
    .join(' ')
}

export const upiCategoryIdentifier = (upi: string): IdentifierType => {
  const isUPI = /^[a-zA-Z0-9._-]+@[a-zA-Z]+$/.test(upi)
  if (isUPI) {
    return /^\d{10}@/.test(upi) ? 'UPI_PERSON' : 'UPI_MERCHANT'
  }
  if (/^\d+$/.test(upi)) return 'REFERENCE'
  return 'MERCHANT_NAME'
}

export const classifyTransaction = async (userId: string, transactionId: string, description: string) => {
  const identifier = extractIdentifier(description)
  const identifierType = upiCategoryIdentifier(identifier)

  // priority 1 : personal history

  const personalHistory = await prisma.userCategoryHistory.findFirst({ where: { identifier, userId } })
  if (personalHistory) {
    await prisma.transaction.update({
      where: { id: transactionId },
      data: {
        category: personalHistory.category,
        categorySource: personalHistory.source,
        categoryConfidence: 1.0,
        needsReview: false,
        reviewReason: null,
      },
    })

    await prisma.userCategoryHistory.update({
      where: { id: personalHistory.id },
      data: { useCount: { increment: 1 } },
    })
    return
  }

  // Skip model classification for personal/reference identifiers.
  if (identifierType === 'UPI_PERSON' || identifierType === 'REFERENCE') {
    await prisma.transaction.update({
      where: { id: transactionId },
      data: {
        category: identifierType === 'UPI_PERSON' ? 'TRANSFER' : 'UNIDENTIFIED',
        needsReview: true,
        reviewReason:
          identifierType === 'UPI_PERSON' ? 'Clarification on transfer and reason' : 'UNIDENTIFIED',
      },
    })
    return
  }

  try {
    const AiResult = await classifySarvam(description)
    if (!AiResult) {
      await prisma.transaction.update({
        where: { id: transactionId },
        data: {
          category: 'UNIDENTIFIED',
          needsReview: true,
          reviewReason: 'Ai not able to Classify',
        },
      })
      return
    }

    const needsReview = AiResult.ConfidenceScore < 0.7 || AiResult.category === 'UNIDENTIFIED'

    await prisma.transaction.update({
      where: { id: transactionId },
      data: {
        category: AiResult.category,
        categorySource: 'AI',
        categoryConfidence: AiResult.ConfidenceScore,
        needsReview,
        reviewReason: needsReview ? 'LOW_Confidence' : null,
      },
    })
    await upsertUserTable(userId, identifier, identifierType, AiResult.category, 'AI')
  } catch (err: any) {
    console.warn(`[Classification] Failed for ${transactionId}`)
    await prisma.transaction.update({
      where: { id: transactionId },
      data: { category: 'UNIDENTIFIED', needsReview: true, reviewReason: 'UNIDENTIFIED' },
    })
  }
}

//Helper

export const UserUpdateCategory = async (
  userId: string,
  category: Category,
  transactionId: string,
  ApplyToAll: boolean,
): Promise<{ updated: number }> => {
  const transaction = await prisma.transaction.findFirst({ where: { id: transactionId } })
  if (!transaction) {
    throw new Error('transaction does not exist!')
  }
  await prisma.transaction.update({
    where: { id: transactionId },
    data: {
      category,
      categorySource: 'MANUAL',
      categoryConfidence: 1,
      needsReview: false,
      reviewReason: null,
    },
  })
  const identifier = extractIdentifier(counterparty(transaction.description))
  const identifierCategory = upiCategoryIdentifier(identifier)

  await upsertUserTable(userId, identifier, identifierCategory, category, 'MANUAL')

  if (!ApplyToAll || !identifier) return { updated: 1 }
  const { count } = await BulkUpdate(userId, identifier, transactionId, category)
  return { updated: 1 + count }
}

export const BulkUpdate = async (
  userId: string,
  identifier: string,
  excludeTransactionId: string,
  newCategory: Category,
) => {
  const result = await prisma.transaction.updateMany({
    where: {
      userId,
      id: { not: excludeTransactionId },
      description: { contains: identifier, mode: 'insensitive' },
    },
    data: {
      category: newCategory,
      categorySource: 'MANUAL',
      categoryConfidence: 1,
      needsReview: false,
      reviewReason: null,
    },
  })

  console.log(`[Classification] Bulk updated ${result.count} transactions → ${newCategory}`)
  return result
}

const upsertUserTable = async (
  userId: string,
  identifier: string,
  identifierType: IdentifierType,
  category: Category,
  source: CategorySource,
) => {
  await prisma.userCategoryHistory.upsert({
    where: { userId_identifier: { userId, identifier } },
    create: { userId, identifier, identifierType, category, source, useCount: 1 },
    update: { category, source, useCount: { increment: 1 }, updatedAt: new Date() },
  })
}
