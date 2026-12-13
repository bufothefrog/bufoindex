/**
 * Core Paycheck Optimization Test Suite
 * Covers allocation ordering, formatting, and frequency conversion.
 */

import { describe, it, expect, beforeEach } from 'vitest'
import {
  calculateOptimalAllocation,
  getDefaultProfile,
  calculateCompoundGrowth,
  calculateOpportunityCost,
  paycheckToMonthly,
  monthlyToPaycheck,
  updateLegacyIncomeFields,
} from '@/lib/calculations/core'
import { FREQUENCY_MULTIPLIERS } from '@/lib/constants/frequency'
import { formatCurrency, formatPercent } from '@/lib/format'
import type { PaycheckProfile } from '@/lib/types'
import { createPaycheckProfile, createDebtData } from '@/test/factories/test-data-factory'
import { PAYCHECK_CALCULATOR } from '@/lib/calculators/paycheck/definition'
import { engineInputsFor } from '@/lib/calculators/runtime'
import { FINANCIAL_STEPS } from '@/lib/constants/financialSteps'
import type { Write } from '@/lib/fields/types'
import { applyProfileWrites, getDefaultFinancialProfile } from '@/lib/profile/defaults'
import { calculateStepStatus } from '@/lib/utils/stepStatusUtils'

describe('Core Paycheck Optimization', () => {
  describe('FREQUENCY_MULTIPLIERS', () => {
    it('should have correct conversion multipliers', () => {
      expect(FREQUENCY_MULTIPLIERS.weekly).toBeCloseToCurrency(4.33, 2)
      expect(FREQUENCY_MULTIPLIERS['bi-weekly']).toBeCloseToCurrency(2.17, 2)
      expect(FREQUENCY_MULTIPLIERS['semi-monthly']).toBe(2)
      expect(FREQUENCY_MULTIPLIERS.monthly).toBe(1)
    })

    it('should sum to correct annual multipliers', () => {
      expect(FREQUENCY_MULTIPLIERS.weekly * 12).toBeCloseToCurrency(52, 1) // ~52 weeks/year
      expect(FREQUENCY_MULTIPLIERS['bi-weekly'] * 12).toBeCloseToCurrency(26, 1) // 26 bi-weekly periods/year
      expect(FREQUENCY_MULTIPLIERS['semi-monthly'] * 12).toBe(24) // 24 semi-monthly periods/year
      expect(FREQUENCY_MULTIPLIERS.monthly * 12).toBe(12) // 12 monthly periods/year
    })
  })

  describe('paycheckToMonthly', () => {
    it('should convert all frequencies correctly', () => {
      const paycheckAmount = 2000

      expect(paycheckToMonthly(paycheckAmount, 'weekly')).toBeCloseToCurrency(8666.67, 2)
      expect(paycheckToMonthly(paycheckAmount, 'bi-weekly')).toBeCloseToCurrency(4333.33, 2)
      expect(paycheckToMonthly(paycheckAmount, 'semi-monthly')).toBe(4000)
      expect(paycheckToMonthly(paycheckAmount, 'monthly')).toBe(2000)
    })

    it('should handle zero and negative amounts', () => {
      expect(paycheckToMonthly(0, 'bi-weekly')).toBe(0)
      expect(paycheckToMonthly(-1000, 'monthly')).toBe(-1000)
    })
  })

  describe('monthlyToPaycheck', () => {
    it('should convert monthly amounts to paycheck amounts', () => {
      const monthlyAmount = 4000

      expect(monthlyToPaycheck(monthlyAmount, 'weekly')).toBeCloseToCurrency(923.08, 2)
      expect(monthlyToPaycheck(monthlyAmount, 'bi-weekly')).toBeCloseToCurrency(1846.15, 2)
      expect(monthlyToPaycheck(monthlyAmount, 'semi-monthly')).toBe(2000)
      expect(monthlyToPaycheck(monthlyAmount, 'monthly')).toBe(4000)
    })

    it('should be inverse of paycheckToMonthly', () => {
      const originalAmount = 1500
      const frequencies: (keyof typeof FREQUENCY_MULTIPLIERS)[] = ['weekly', 'bi-weekly', 'semi-monthly', 'monthly']

      frequencies.forEach(frequency => {
        const monthly = paycheckToMonthly(originalAmount, frequency)
        const backToPaycheck = monthlyToPaycheck(monthly, frequency)
        expect(backToPaycheck).toBeCloseToCurrency(originalAmount, 2)
      })
    })
  })

  describe('updateLegacyIncomeFields', () => {
    it('should calculate monthly values from paycheck inputs', () => {
      const income = {
        grossPaycheck: 2500,
        netPaycheck: 1900,
        frequency: 'bi-weekly' as const,
        regularBonus: false,
        bonusAmount: 0,
        bonusFrequency: 'annual' as const,
        monthlyGross: 0, // Will be calculated
        monthlyNet: 0,   // Will be calculated
        gross: 0,
        net: 0,
        bonusExpected: 0,
      }

      const updated = updateLegacyIncomeFields(income)

      expect(updated.monthlyGross).toBeCloseToCurrency(5416.67, 2) // 2500 * 2.17
      expect(updated.monthlyNet).toBeCloseToCurrency(4116.67, 2)   // 1900 * 2.17
      expect(updated.gross).toBe(updated.monthlyGross)
      expect(updated.net).toBe(updated.monthlyNet)
    })

    it('should calculate bonus amounts correctly', () => {
      const incomeWithBonus = {
        grossPaycheck: 2500,
        netPaycheck: 1900,
        frequency: 'bi-weekly' as const,
        regularBonus: true,
        bonusAmount: 12000,
        bonusFrequency: 'annual' as const,
        monthlyGross: 0,
        monthlyNet: 0,
        gross: 0,
        net: 0,
        bonusExpected: 0,
      }

      const updated = updateLegacyIncomeFields(incomeWithBonus)
      expect(updated.bonusExpected).toBe(1000) // 12000 / 12

      // Test quarterly bonus
      const quarterlyBonus = { ...incomeWithBonus, bonusFrequency: 'quarterly' as const, bonusAmount: 3000 }
      const updatedQuarterly = updateLegacyIncomeFields(quarterlyBonus)
      expect(updatedQuarterly.bonusExpected).toBe(1000) // 3000 / 3

      // Test irregular bonus (treated as annual average)
      const irregularBonus = { ...incomeWithBonus, bonusFrequency: 'irregular' as const, bonusAmount: 6000 }
      const updatedIrregular = updateLegacyIncomeFields(irregularBonus)
      expect(updatedIrregular.bonusExpected).toBe(500) // 6000 / 12
    })

    it('should handle no bonus scenario', () => {
      const income = {
        grossPaycheck: 2500,
        netPaycheck: 1900,
        frequency: 'monthly' as const,
        regularBonus: false,
        bonusAmount: 0,
        bonusFrequency: 'annual' as const,
        monthlyGross: 0,
        monthlyNet: 0,
        gross: 0,
        net: 0,
        bonusExpected: 0,
      }

      const updated = updateLegacyIncomeFields(income)
      expect(updated.bonusExpected).toBe(0)
      expect(updated.monthlyGross).toBe(2500)
      expect(updated.monthlyNet).toBe(1900)
    })
  })

  describe('getDefaultProfile', () => {
    it('should return complete default profile', () => {
      const profile = getDefaultProfile()

      // Validate structure completeness
      expect(profile.income).toBeDefined()
      expect(profile.taxes).toBeDefined()
      expect(profile.benefits).toBeDefined()
      expect(profile.debts).toBeDefined()
      expect(profile.preferences).toBeDefined()
      expect(profile.version).toBe('1.0')
      expect(profile.source).toBe('user_input')
      expect(typeof profile.lastUpdated).toBe('number')
    })

    it('should have consistent income calculations', () => {
      const profile = getDefaultProfile()

      expect(profile.income.monthlyGross).toBeCloseToCurrency(5417, 0)
      expect(profile.income.monthlyNet).toBeCloseToCurrency(4123, 0)
      expect(profile.income.gross).toBe(profile.income.monthlyGross)
      expect(profile.income.net).toBe(profile.income.monthlyNet)
    })

    it('should have reasonable default values', () => {
      const profile = getDefaultProfile()

      expect(profile.income.grossPaycheck).toBe(2500)
      expect(profile.income.netPaycheck).toBe(1900)
      expect(profile.income.frequency).toBe('bi-weekly')

      expect(profile.taxes.federalBracket).toBe(0.22) // 22% bracket
      expect(profile.taxes.state).toBe('CA')
      expect(profile.taxes.filingStatus).toBe('single')

      expect(profile.benefits.employer401k.matchPercent).toBe(0.50)
      expect(profile.benefits.employer401k.matchLimit).toBe(0.06)

      expect(profile.preferences.emergencyFundMonths).toBe(3) // default profile caps the emergency fund at 3 months
      expect(profile.preferences.funMoney.min).toBe(300)
      expect(profile.preferences.funMoney.max).toBe(600)
    })
  })

  describe('calculateOptimalAllocation', () => {
    let mockProfile: PaycheckProfile

    beforeEach(() => {
      mockProfile = createPaycheckProfile({
        income: {
          net: 4767,
          grossPaycheck: 3000,
          netPaycheck: 2200,
          frequency: 'bi-weekly',
          regularBonus: false,
          bonusAmount: 0,
          bonusFrequency: 'annual',
          monthlyGross: 6500,
          monthlyNet: 4767,
          gross: 6500,
          bonusExpected: 0,
        },
        preferences: {
          necessaryExpenses: 3000,
          funMoney: { min: 200, max: 500, current: 350 },
          emergencyFundMonths: 3,
          currentEmergencyFund: 1000,
          age: 28,
          isPeakEarnings: false,
          riskTolerance: 'moderate',
          optimizationGoal: 'wealth_maximization',
          emergencyFundAPY: 0.045,
          hasTaxableAccount: false,
          taxableAccountContribution: 0
        }
      })
    })

    it('should return a complete allocation result', () => {
      const allocation = calculateOptimalAllocation(mockProfile)

      expect(allocation.allocations).toBeDefined()
      expect(Array.isArray(allocation.allocations)).toBe(true)
      expect(allocation.skippedItems).toBeDefined()
      expect(allocation.projections).toBeDefined()
      expect(allocation.funMoneyAllocated).toBe(mockProfile.preferences.funMoney.min)
      expect(allocation.remainingAmount).toBeGreaterThanOrEqual(0)
    })

    it('should follow BufoIndex Financial Order of Operations', () => {
      const allocation = calculateOptimalAllocation(mockProfile)

      // Should prioritize in correct order:
      // 1. Emergency fund completion (if not at 3 months)
      // 2. Employer 401k match (if available)
      // 3. High-interest debt (if exists)
      // 4. HSA max (if eligible)
      // 5. Roth IRA (based on income/age)
      // 6. Additional 401k (if space available)
      // 7. Taxable investment (remaining funds)

      // Should not have impossible combinations
      expect(allocation.allocations.length).toBeGreaterThan(0)

      // Should optimize for maximum investment given constraints. Allocations
      // are computed per-paycheck (matching the user's mental model), so the
      // expected available pool also has to be expressed per-paycheck. The
      // engine derives monthly net from netPaycheck (not the rounded income.net
      // field), so reproduce that derivation here to avoid rounding drift.
      const totalAllocated = allocation.allocations.reduce((sum, a) => sum + a.amount, 0)
      const multiplier = FREQUENCY_MULTIPLIERS[mockProfile.income.frequency]
      const expectedAvailablePerPaycheck = mockProfile.income.netPaycheck
        - (mockProfile.preferences.necessaryExpenses / multiplier)
        - (mockProfile.preferences.funMoney.min / multiplier)

      expect(totalAllocated + allocation.remainingAmount).toBeCloseToCurrency(expectedAvailablePerPaycheck, 2)
    })

    it('should handle high-income scenarios correctly', () => {
      const highIncomeProfile = {
        ...mockProfile,
        income: {
          ...mockProfile.income,
          grossPaycheck: 10000,
          netPaycheck: 7000,
          monthlyGross: 21667,
          monthlyNet: 15167,
          gross: 21667,
          net: 15167
        },
        benefits: {
          ...mockProfile.benefits,
          employer401k: {
            available: true,
            matchPercent: 0.50,
            matchLimit: 0.06,
            currentContribution: 0,
            contributionType: 'traditional' as const,
            traditionalContribution: 0,
            rothContribution: 0,
            afterTaxAvailable: true, // Enable mega backdoor Roth
            currentYTD: 0,
          }
        }
      }

      const allocation = calculateOptimalAllocation(highIncomeProfile)

      expect(allocation.allocations.length).toBeGreaterThan(0)

      // High earners should see mega backdoor Roth recommendation if available.
      // The allocation is catalogued as 'tax_optimization' (matching
      // lib/constants/financialSteps.ts), not 'tax_advantaged'.
      const megaBackdoorAllocation = allocation.allocations.find(a => a.id === 'mega-backdoor-roth')

      if (megaBackdoorAllocation) {
        expect(megaBackdoorAllocation.amount).toBeGreaterThan(0)
        expect(megaBackdoorAllocation.category).toBe('tax_optimization')
      }
    })

    it('should handle debt payoff scenarios', () => {
      // One month of expenses in cash. High-interest debt runs before the
      // emergency step, so debt_payoff is the binding priority either way.
      const profileWithDebt = createPaycheckProfile({
        ...mockProfile,
        preferences: {
          ...mockProfile.preferences,
          currentEmergencyFund: mockProfile.preferences.necessaryExpenses,
        },
        debts: [
          createDebtData({
            name: 'High Interest Credit Card',
            balance: 5000,
            interestRate: 0.18, // 18% - above 7% threshold
            minimumPayment: 150
          }),
          createDebtData({
            name: 'Student Loan',
            balance: 15000,
            interestRate: 0.04, // 4% - below 7% threshold
            minimumPayment: 200,
            extraPayment: 100, // user is paying extra, which the engine flags as suboptimal
          })
        ]
      })

      const allocation = calculateOptimalAllocation(profileWithDebt)

      // Should recommend paying off high-interest debt
      const debtPayoff = allocation.allocations.find(a => a.category === 'debt_payoff')
      expect(debtPayoff).toBeDefined()
      expect(debtPayoff!.amount).toBeGreaterThan(0)

      // Should skip low-interest debt in favor of investing
      const skippedLowInterestDebt = allocation.skippedItems.find(s =>
        s.reason.includes('4.0%') && s.reason.includes('invest')
      )
      expect(skippedLowInterestDebt).toBeDefined()
    })

    it('should calculate fun money range impact', () => {
      const allocation = calculateOptimalAllocation(mockProfile)

      expect(allocation.funMoneyRange.min).toBe(mockProfile.preferences.funMoney.min)
      expect(allocation.funMoneyRange.max).toBe(mockProfile.preferences.funMoney.max)
      expect(allocation.funMoneyRange.difference).toBe(
        mockProfile.preferences.funMoney.max - mockProfile.preferences.funMoney.min
      )

      // Should allocate minimum fun money to maximize investment opportunity
      expect(allocation.funMoneyAllocated).toBe(mockProfile.preferences.funMoney.min)
    })

    it('should handle edge case: no available money for allocation', () => {
      // Bi-weekly $1000 net = $2167/month. Monthly necessary $2000 + fun $167
      // = $2167 leaves $0 to allocate per paycheck. Set the per-paycheck
      // input fields directly because the engine works in per-paycheck scope.
      const noMoneyProfile = {
        ...mockProfile,
        income: {
          ...mockProfile.income,
          netPaycheck: 1000,
          monthlyNet: 1000 * FREQUENCY_MULTIPLIERS['bi-weekly'],
          net: 1000 * FREQUENCY_MULTIPLIERS['bi-weekly'],
        },
        preferences: {
          ...mockProfile.preferences,
          necessaryExpenses: 2000,
          funMoney: { min: 167, max: 200, current: 175 }
        }
      }

      const allocation = calculateOptimalAllocation(noMoneyProfile)

      expect(allocation.allocations).toHaveLength(0)
      expect(allocation.remainingAmount).toBe(0)
      expect(allocation.funMoneyAllocated).toBe(167)
    })

    it('should never report a negative fun-money range', () => {
      // The engine does not constrain the max to the min, and nothing in it
      // blocks the calculation on that input. A max below the
      // min must not surface as a negative flexible-spending band.
      const inverted = createPaycheckProfile({
        ...mockProfile,
        preferences: {
          ...mockProfile.preferences,
          funMoney: { min: 800, max: 200, current: 400 },
        },
      })

      const result = calculateOptimalAllocation(inverted)
      expect(result.funMoneyRange.min).toBe(800)
      expect(result.funMoneyRange.max).toBe(800)
      expect(result.funMoneyRange.difference).toBe(0)
      // The floor the plan reserves is still the minimum the user asked for
      expect(result.funMoneyAllocated).toBe(800)

      // A negative maximum is clamped the same way
      const negativeMax = calculateOptimalAllocation(
        createPaycheckProfile({
          ...mockProfile,
          preferences: { ...mockProfile.preferences, funMoney: { min: 0, max: -100, current: 0 } },
        })
      )
      expect(negativeMax.funMoneyRange.max).toBe(0)
      expect(negativeMax.funMoneyRange.difference).toBe(0)
    })

    it('should respect a deliberate fun-money maximum of $0', () => {
      // `Number(max) || min || 0` treated a deliberate 0 as missing input.
      const noFunMoney = createPaycheckProfile({
        ...mockProfile,
        preferences: {
          ...mockProfile.preferences,
          funMoney: { min: 0, max: 0, current: 0 },
        },
      })

      const result = calculateOptimalAllocation(noFunMoney)
      expect(result.funMoneyRange).toEqual({ min: 0, max: 0, difference: 0 })
      expect(result.funMoneyAllocated).toBe(0)
      expect(Object.is(result.funMoneyRange.difference, -0)).toBe(false)
      // With no fun-money floor, the whole post-expenses paycheck is allocatable:
      // 2200 - 3000/(26/12) = 2200 - 1384.62 = 815.38
      expect(result.paycheckContext!.funMoneyPerPaycheck).toBe(0)
      expect(result.paycheckContext!.availablePerPaycheck + result.allocations.reduce((s, a) => s + a.amount, 0))
        .toBeCloseToCurrency(815.38, 2)
    })

    it('should report incomeShortfall when necessary expenses exceed take-home pay', () => {
      // $20,000/month of necessary expenses against a $2,200 bi-weekly
      // paycheck. Per paycheck the expenses are 20,000 * 12/26 = $9,230.77,
      // i.e. $7,030.77 more than the paycheck itself.
      const underwater = createPaycheckProfile({
        ...mockProfile,
        preferences: { ...mockProfile.preferences, necessaryExpenses: 20000 },
      })

      const result = calculateOptimalAllocation(underwater)

      expect(result.allocations).toHaveLength(0)
      expect(result.remainingAmount).toBe(0)
      expect(result.incomeShortfall).toBeCloseToCurrency(7030.77, 2)
      // = necessaryExpensesPerPaycheck - netPaycheck, exactly
      expect(result.incomeShortfall).toBeCloseToCurrency(
        result.paycheckContext!.necessaryExpensesPerPaycheck - 2200,
        6
      )
    })

    it('should omit incomeShortfall when take-home pay covers necessary expenses', () => {
      const result = calculateOptimalAllocation(mockProfile)
      expect(result.incomeShortfall).toBeUndefined()

      // Exactly break-even is not a shortfall either: 2200/paycheck bi-weekly
      // = 2200 * 26/12 = $4,766.67/month of necessary expenses.
      const breakEven = calculateOptimalAllocation(
        createPaycheckProfile({
          ...mockProfile,
          preferences: {
            ...mockProfile.preferences,
            necessaryExpenses: 2200 * FREQUENCY_MULTIPLIERS['bi-weekly'],
            funMoney: { min: 0, max: 0, current: 0 },
          },
        })
      )
      expect(breakEven.incomeShortfall).toBeUndefined()
    })

    it('should keep total 401k deferral inside the 402(g) limit across the match and top-up steps', () => {
      // Weekly pay, $13,000/month gross ($156,000/yr), age 60 → the elective
      // deferral limit is $24,500 + $11,250 super catch-up = $35,750. The match
      // step recommends 6% of salary ($9,360/yr); the top-up must claim only
      // the remaining $26,390, not the whole limit again.
      const profile = createPaycheckProfile({
        income: {
          grossPaycheck: 3000,
          netPaycheck: 2250,
          frequency: 'weekly',
          regularBonus: false,
          bonusAmount: 0,
          bonusFrequency: 'annual',
          monthlyGross: 13000,
          monthlyNet: 9750,
          gross: 13000,
          net: 9750,
          bonusExpected: 0,
        },
        taxes: {
          federalBracket: 0.32,
          state: 'TX',
          filingStatus: 'single',
          currentWithholding: { federal: 0, state: 0, fica: 0 },
        },
        benefits: {
          employer401k: {
            available: true,
            matchPercent: 0.5,
            matchLimit: 0.06,
            currentContribution: 0,
            contributionType: 'traditional',
            traditionalContribution: 0,
            rothContribution: 0,
            afterTaxAvailable: false,
            currentYTD: 0,
          },
          hsa: {
            eligible: false,
            employerContribution: 0,
            currentContribution: 0,
            currentYTD: 0,
            coverageType: 'individual',
            investmentStrategy: false,
          },
          ira: {
            hasIRA: false,
            accountTypes: { traditional: false, roth: false },
            currentContributions: { traditional: 0, roth: 0 },
            currentBalances: { traditional: 0, roth: 0 },
          },
          other: { fsaElection: 0, transitBenefits: 0, lifeInsurance: 0 },
        },
        debts: [],
        preferences: {
          emergencyFundMonths: 3,
          currentEmergencyFund: 30000,
          emergencyFundAPY: 0.045,
          necessaryExpenses: 2000,
          funMoney: { min: 0, max: 0, current: 0 },
          age: 60,
          isPeakEarnings: false,
          expectedRetirementBracket: 0.12,
          riskTolerance: 'moderate',
          optimizationGoal: 'wealth_maximization',
          hasTaxableAccount: false,
          taxableAccountContribution: 0,
        },
      })

      const result = calculateOptimalAllocation(profile)
      const paychecksPerYear = FREQUENCY_MULTIPLIERS.weekly * 12 // 52

      const match = result.allocations.find(a => a.id === 'employer-match')!
      const topUp = result.allocations.find(a => a.id === 'additional-401k')!
      expect(match).toBeDefined()
      expect(topUp).toBeDefined()

      const matchAnnual = match.amount * paychecksPerYear
      const topUpAnnual = topUp.amount * paychecksPerYear
      expect(matchAnnual).toBeCloseToCurrency(9360, 2) // 156,000 * 6%
      expect(topUpAnnual).toBeCloseToCurrency(26390, 2) // 35,750 - 9,360

      // Previously 9,360 + 35,750 = 45,110 against a 35,750 limit
      expect(matchAnnual + topUpAnnual).toBeCloseToCurrency(35750, 2)
      expect(matchAnnual + topUpAnnual).toBeLessThanOrEqual(35750 + 1e-6)
    })

    it('should emit allocations in non-decreasing priority order', () => {
      // A profile that lights up most of the order: an emergency fund below
      // target, a live employer match, a small 22% debt, HSA room, Roth room
      // and 401k room. (With the one-month step gone, a 9,000 card and a 500
      // fund left nothing past the emergency step, so the debt and the fund
      // gap are smaller here.)
      const richProfile = createPaycheckProfile({
        ...mockProfile,
        income: {
          ...mockProfile.income,
          netPaycheck: 4000,
          monthlyNet: 4000 * FREQUENCY_MULTIPLIERS['bi-weekly'],
          net: 4000 * FREQUENCY_MULTIPLIERS['bi-weekly'],
        },
        preferences: {
          ...mockProfile.preferences,
          necessaryExpenses: 2000,
          currentEmergencyFund: 5500,
          funMoney: { min: 100, max: 300, current: 200 },
        },
        debts: [
          createDebtData({ name: 'Credit Card', balance: 1000, interestRate: 0.22, minimumPayment: 200 }),
        ],
      })

      const result = calculateOptimalAllocation(richProfile)
      expect(result.allocations.length).toBeGreaterThan(3)
      expect(result.allocations.map(a => a.id)).toContain('emergency-fund-completion')

      const priorities = result.allocations.map(a => a.priority)
      const sorted = [...priorities].sort((a, b) => a - b)
      expect(priorities).toEqual(sorted)
      // Distinct values: sorting by priority cannot depend on array order
      expect(new Set(priorities).size).toBe(priorities.length)
    })

    it('should update legacy income fields automatically', () => {
      const profileWithOutdatedFields = {
        ...mockProfile,
        income: {
          grossPaycheck: 3000,
          netPaycheck: 2200,
          frequency: 'bi-weekly' as const,
          regularBonus: false,
          bonusAmount: 0,
          bonusFrequency: 'annual' as const,
          // Outdated monthly fields
          monthlyGross: 5000, // Will be recalculated
          monthlyNet: 3500,   // Will be recalculated
          gross: 5000,
          net: 3500,
          bonusExpected: 0,
        }
      }

      const allocation = calculateOptimalAllocation(profileWithOutdatedFields)

      // Should work with corrected monthly values, not the outdated ones
      expect(allocation.allocations.length).toBeGreaterThan(0)

      // Available amount is computed in per-paycheck scope, so compare in
      // the same scope. Engine uses netPaycheck (2200) directly.
      const multiplier = FREQUENCY_MULTIPLIERS['bi-weekly']
      const expectedAvailablePerPaycheck = 2200
        - (profileWithOutdatedFields.preferences.necessaryExpenses / multiplier)
        - (profileWithOutdatedFields.preferences.funMoney.min / multiplier)

      const totalAllocated = allocation.allocations.reduce((sum, a) => sum + a.amount, 0)
      expect(totalAllocated + allocation.remainingAmount).toBeCloseToCurrency(expectedAvailablePerPaycheck, 2)
    })
  })

  describe('utility functions', () => {
    describe('formatCurrency', () => {
      it('should format currency with proper locale', () => {
        expect(formatCurrency(1234.56)).toBe('$1,235')
        expect(formatCurrency(0)).toBe('$0')
        expect(formatCurrency(-1234.56)).toBe('-$1,235')
      })

      it('should not show decimal places', () => {
        expect(formatCurrency(1234.99)).toBe('$1,235')
        expect(formatCurrency(1000.01)).toBe('$1,000')
      })
    })

    describe('formatPercent', () => {
      it('should format percentages correctly', () => {
        expect(formatPercent(0.1234)).toBe('12.3%')
        expect(formatPercent(0)).toBe('0%')
        expect(formatPercent(1)).toBe('100%')
        expect(formatPercent(0.005)).toBe('0.5%')
      })
    })

    describe('calculateCompoundGrowth', () => {
      it('should calculate compound growth correctly', () => {
        const result = calculateCompoundGrowth(10000, 0.07, 10)
        expect(result).toBeCloseToCurrency(19671.51, 2)
      })

      it('should handle edge cases', () => {
        expect(calculateCompoundGrowth(10000, 0, 10)).toBe(10000)
        expect(calculateCompoundGrowth(10000, 0.07, 0)).toBe(10000)
        expect(calculateCompoundGrowth(0, 0.07, 10)).toBe(0)
      })
    })

    describe('calculateOpportunityCost', () => {
      it('should calculate opportunity cost correctly', () => {
        const opportunityCost = calculateOpportunityCost(10000, 10, 0.02, 0.07)

        const lowGrowth = 10000 * Math.pow(1.02, 10)
        const highGrowth = 10000 * Math.pow(1.07, 10)
        const expected = highGrowth - lowGrowth

        expect(opportunityCost).toBeCloseToCurrency(expected, 2)
        expect(opportunityCost).toBeGreaterThan(0) // Should always show missed gains
      })

      it('should use default yield rates', () => {
        const result = calculateOpportunityCost(10000, 10)
        expect(result).toBeGreaterThan(0)
      })

      it('should handle zero scenarios', () => {
        expect(calculateOpportunityCost(0, 10)).toBe(0)
        expect(calculateOpportunityCost(10000, 0)).toBe(0)
      })
    })
  })
})

/**
 * PR 5: one emergency step to the target months, run after the employer match
 * and high-interest debt, on the site default profile through the paycheck
 * binding (2,550 net per bi-weekly paycheck, 3,000 necessary, 300 fun money,
 * a 3-month target). Traces from the build contract, section 8.
 */
describe('the single emergency step on the site default profile', () => {
  /** The default profile with the writes applied and marked answered (a typed value replaces a derived one). */
  const profileWith = (writes: Write[]) => {
    const { profile, accepted } = applyProfileWrites(getDefaultFinancialProfile(), writes)
    expect(accepted).toEqual(writes.map((write) => write.path))
    return { ...profile, provided: [...profile.provided, ...accepted] }
  }
  const defaultWith = (writes: Write[]) =>
    calculateOptimalAllocation(engineInputsFor(PAYCHECK_CALCULATOR, profileWith(writes)))
  const STARTER = /1-month|one month of expenses provides|starter/i
  const statusesOf = (result: ReturnType<typeof calculateOptimalAllocation>, writes: Write[]) =>
    calculateStepStatus(FINANCIAL_STEPS, result.allocations, engineInputsFor(PAYCHECK_CALCULATOR, profileWith(writes)))

  it('default: amounts unchanged, no emergency step (the 9,000 fund meets 3 x 3,000)', () => {
    const result = defaultWith([])
    expect(result.allocations.map((a) => [a.account, Math.round(a.amount * 100) / 100])).toEqual([
      ['Roth IRA', 288.46],
      ['Roth 401k', 622.31],
      ['Taxable Investment', 116.15],
    ])
    expect(result.remainingAmount).toBeCloseTo(0, 9)
  })

  it('E12, zero cash: Emergency Fund 1,026.92 toward the 3-month fund, 7,973 more needed', () => {
    // available = 2550 - 3000 / (26/12) - 300 / (26/12) = 1026.92; 9000 - 1026.92 = 7973.08
    const writes: Write[] = [{ path: 'cash.emergencyFundBalance', value: 0 }]
    const result = defaultWith(writes)
    expect(result.allocations).toHaveLength(1)
    const [emergency] = result.allocations
    expect(emergency.id).toBe('emergency-fund-completion')
    expect(emergency.account).toBe('Emergency Fund')
    expect(emergency.category).toBe('emergency_fund')
    expect(emergency.amount).toBeCloseTo(1026.923077, 5)
    expect(emergency.implementation).toBe(
      'Save $1,027 per paycheck toward the 3-month emergency fund ($7,973 more needed)'
    )
    expect(emergency.reasoning).toBe('Builds cash from 0.0 to 3 months of necessary expenses, held at 4.0% APY.')
    const card = statusesOf(result, writes).find((step) => step.id === 'emergency-full')!
    expect(card.name).toBe('Emergency Fund')
    expect(card.allocation).toBe(emergency)
    expect(card.urgencyLevel).toBe('important')
    expect(card.recommendation).toBe('Building emergency fund')
    // The funded emergency step is not also listed as deprioritized.
    expect(result.skippedItems.map((item) => item.id)).not.toContain('no-emergency-fund')
  })

  it('fund 1,000: 6,973 more needed', () => {
    const result = defaultWith([{ path: 'cash.emergencyFundBalance', value: 1000 }])
    expect(result.allocations[0].amount).toBeCloseTo(1026.923077, 5)
    // 9000 - 1000 - 1026.92 = 6973.08
    expect(result.allocations[0].implementation).toContain('($6,973 more needed)')
  })

  it('E17, zero cash plus a 24% card (8,000, minimum 200): the card takes all the money left', () => {
    // The 200 minimum is inside the 3,000 must-pay costs (the field's help text), so
    // available = 2550 - 3000 / (26/12) - 300 / (26/12) = 2550 - 1384.6154 - 138.4615 = 1026.9231
    // is already net of it. Minimum per paycheck = 200 x 12 / 26 = 92.3077.
    // debt extra = min(1026.9231, 8000 - 92.3077 = 7907.69) = 1026.92: the whole amount.
    // Nothing is left for the emergency step (before this change the debt step took
    // 1026.92 - 92.31 = 934.62 and the emergency step received the other 92.31).
    const writes: Write[] = [
      { path: 'cash.emergencyFundBalance', value: 0 },
      {
        path: 'debts',
        value: [{ id: 'card', name: 'Card', balance: 8000, interestRate: 0.24, minimumPayment: 200, extraPayment: 0, taxDeductible: false }],
      },
    ]
    const result = defaultWith(writes)
    // formatPercent prints a whole rate without decimals: 'Card (24%)'.
    expect(result.allocations.map((a) => a.account)).toEqual(['Card (24%)'])
    expect(result.allocations[0].amount).toBeCloseTo(2550 - (3300 * 12) / 26, 9)
    expect(result.allocations[0].amount).toBeCloseTo(1026.92, 2)
    expect(result.allocations.some((a) => a.category === 'emergency_fund')).toBe(false)
    expect(result.remainingAmount).toBeCloseTo(0, 9)
    // The unfunded emergency fund is reported as deprioritized instead.
    expect(result.skippedItems.map((item) => item.id)).toContain('no-emergency-fund')
  })

  it('bi-weekly, a 600 card at 22.9% with a 200 minimum: the balance cap sends the rest to the emergency fund', () => {
    // available = 1026.9231 (as above); minimum per paycheck = 200 x 12 / 26 = 92.3077.
    // debt extra = min(1026.9231, 600 - 92.3077 = 507.6923) = 507.69
    // (the minimum inside must-pay costs plus the extra is 92.31 + 507.69 = 600, the balance).
    // emergency = min(9000 - 2000 = 7000 needed, 1026.9231 - 507.6923 = 519.2308) = 519.23.
    const writes: Write[] = [
      { path: 'cash.emergencyFundBalance', value: 2000 },
      {
        path: 'debts',
        value: [{ id: 'card', name: 'Card', balance: 600, interestRate: 0.229, minimumPayment: 200, extraPayment: 0, taxDeductible: false }],
      },
    ]
    const result = defaultWith(writes)
    expect(result.allocations.map((a) => a.id)).toEqual(['high-interest-debt', 'emergency-fund-completion'])
    const [debt, emergency] = result.allocations
    expect(debt.amount).toBeCloseTo(600 - (200 * 12) / 26, 9)
    expect(debt.amount).toBeCloseTo(507.69, 2)
    // monthly = 507.6923 x 26 / 12 = 1100; annual 13,200
    expect(debt.monthlyEquivalent).toBeCloseTo(1100, 9)
    expect(debt.annualEquivalent).toBeCloseTo(13200, 9)
    // interest avoided = min(1100 x 12 x 0.229 x 0.5 = 1511.40, 600 x 0.229 = 137.40) = 137.40
    expect(debt.implementation).toBe('Pay extra $508 per paycheck toward Card (saves $137/year in interest)')
    expect(emergency.amount).toBeCloseTo(2550 - (3300 * 12) / 26 - (600 - (200 * 12) / 26), 9)
    expect(emergency.amount).toBeCloseTo(519.23, 2)
    expect(result.remainingAmount).toBeCloseTo(0, 9)
  })

  it('bi-weekly, a 6,500 card at 22.9% with a 200 minimum and 2,000 of cash: the debt step takes all 1,026.92', () => {
    // available = 1026.9231; debt extra = min(1026.9231, 6500 - 92.3077 = 6407.69) = 1026.92.
    // The emergency step gets nothing (before this change: debt 934.62, emergency 92.31).
    const writes: Write[] = [
      { path: 'cash.emergencyFundBalance', value: 2000 },
      {
        path: 'debts',
        value: [{ id: 'card', name: 'Card', balance: 6500, interestRate: 0.229, minimumPayment: 200, extraPayment: 0, taxDeductible: false }],
      },
    ]
    const result = defaultWith(writes)
    expect(result.allocations.map((a) => a.id)).toEqual(['high-interest-debt'])
    expect(result.allocations[0].amount).toBeCloseTo(1026.923077, 5)
    expect(result.remainingAmount).toBeCloseTo(0, 9)
  })

  it('a debt at or under the 7% line leaves the order as it was: no debt step, the emergency fund takes it all', () => {
    // A 7% loan with a 200 minimum is not high-interest, so the money left, 1026.92, goes to
    // the emergency step: min(9000 - 0, 1026.92) = 1026.92.
    const writes: Write[] = [
      { path: 'cash.emergencyFundBalance', value: 0 },
      {
        path: 'debts',
        value: [{ id: 'loan', name: 'Loan', balance: 8000, interestRate: 0.07, minimumPayment: 200, extraPayment: 0, taxDeductible: false }],
      },
    ]
    const result = defaultWith(writes)
    expect(result.allocations.map((a) => a.id)).toEqual(['emergency-fund-completion'])
    expect(result.allocations[0].amount).toBeCloseTo(1026.923077, 5)
  })

  it('below one month with a 6-month target: the one step can take everything the later steps used to get', () => {
    // Monthly pay 10,000 net, 2,000 necessary, no fun money, no match, no HSA, no debt:
    // available = 10,000 - 2,000 = 8,000. Target 6 x 2,000 = 12,000, cash 0, so the step
    // takes min(12,000, 8,000) = 8,000 and nothing flows to the IRA or taxable steps
    // (at ec300fd the one-month step took 2,000 and the rest flowed down).
    const profile = createPaycheckProfile({
      income: { ...createPaycheckProfile().income, frequency: 'monthly', netPaycheck: 10000, grossPaycheck: 12000 },
      debts: [],
      benefits: {
        ...createPaycheckProfile().benefits,
        employer401k: { ...createPaycheckProfile().benefits.employer401k, available: false },
        hsa: { ...createPaycheckProfile().benefits.hsa, eligible: false },
      },
      preferences: {
        ...createPaycheckProfile().preferences,
        necessaryExpenses: 2000,
        currentEmergencyFund: 0,
        emergencyFundMonths: 6,
        funMoney: { min: 0, max: 0, current: 0 },
      },
    })
    const result = calculateOptimalAllocation(profile)
    expect(result.allocations.map((a) => [a.account, a.amount])).toEqual([['Emergency Fund', 8000]])
    expect(result.allocations[0].implementation).toBe(
      'Save $8,000 per paycheck toward the 6-month emergency fund ($4,000 more needed)'
    )
    expect(result.remainingAmount).toBe(0)
  })

  it('a fund above target (20,000): unchanged amounts', () => {
    const result = defaultWith([{ path: 'cash.emergencyFundBalance', value: 20000 }])
    expect(result.allocations.map((a) => Math.round(a.amount * 100) / 100)).toEqual([288.46, 622.31, 116.15])
  })

  it('no allocation, step name or status text names a one-month or starter step', () => {
    expect(FINANCIAL_STEPS).toHaveLength(8)
    expect(FINANCIAL_STEPS.map((step) => step.id)).not.toContain('emergency-1month')
    for (const writes of [
      [],
      [{ path: 'cash.emergencyFundBalance', value: 0 }],
      [{ path: 'cash.emergencyFundBalance', value: 1000 }],
    ] as Write[][]) {
      const result = defaultWith(writes)
      for (const a of result.allocations) {
        expect(a.id).not.toBe('1-month-emergency')
        expect(`${a.account} ${a.reasoning} ${a.implementation}`).not.toMatch(STARTER)
      }
      for (const step of statusesOf(result, writes)) {
        expect(
          [step.name, step.recommendation, step.whyItMatters, ...step.implementationSteps].join(' ')
        ).not.toMatch(STARTER)
      }
    }
  })
})
