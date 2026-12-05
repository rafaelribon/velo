import { describe, it, expect } from 'vitest'
import {
  calculateInstallment,
  calculateTotalPrice,
  formatPrice,
  type CarConfiguration,
} from './configuratorStore'

const baseConfig: CarConfiguration = {
  exteriorColor: 'glacier-blue',
  interiorColor: 'carbon-black',
  wheelType: 'aero',
  optionals: [],
}

describe('configuratorStore', () => {
  describe('calculateTotalPrice', () => {
    it('should return the base price for the default configuration', () => {
      expect(calculateTotalPrice(baseConfig)).toBe(40000)
    })

    it('should add the sport wheels price', () => {
      expect(calculateTotalPrice({ ...baseConfig, wheelType: 'sport' })).toBe(42000)
    })

    it('should add the price of each optional', () => {
      expect(calculateTotalPrice({ ...baseConfig, optionals: ['precision-park'] })).toBe(45500)
      expect(calculateTotalPrice({ ...baseConfig, optionals: ['flux-capacitor'] })).toBe(45000)
    })

    it('should combine sport wheels and all optionals', () => {
      const config: CarConfiguration = {
        ...baseConfig,
        wheelType: 'sport',
        optionals: ['precision-park', 'flux-capacitor'],
      }
      expect(calculateTotalPrice(config)).toBe(52500)
    })

    it('should ignore unknown optionals and invalid optionals value', () => {
      const unknown = { ...baseConfig, optionals: ['unknown'] } as unknown as CarConfiguration
      const invalid = { ...baseConfig, optionals: undefined } as unknown as CarConfiguration
      expect(calculateTotalPrice(unknown)).toBe(40000)
      expect(calculateTotalPrice(invalid)).toBe(40000)
    })
  })

  describe('calculateInstallment', () => {
    it('should calculate a 12x installment with 2% monthly compound interest', () => {
      expect(calculateInstallment(40000)).toBe(3782.38)
    })

    it('should round to two decimal places', () => {
      const value = calculateInstallment(45500)
      expect(Math.round(value * 100) / 100).toBe(value)
    })

    it('should return a total greater than the principal across 12 installments', () => {
      expect(calculateInstallment(40000) * 12).toBeGreaterThan(40000)
    })

    it('should return 0 for a zero total', () => {
      expect(calculateInstallment(0)).toBe(0)
    })
  })

  describe('formatPrice', () => {
    // Intl uses a non-breaking space between the symbol and the value
    const normalize = (value: string) => value.replace(/\u00a0/g, ' ')

    it('should format values as Brazilian Real', () => {
      expect(normalize(formatPrice(40000))).toBe('R$ 40.000,00')
      expect(normalize(formatPrice(3782.38))).toBe('R$ 3.782,38')
    })

    it('should format zero', () => {
      expect(normalize(formatPrice(0))).toBe('R$ 0,00')
    })
  })
})
