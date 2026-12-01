import { expect, it } from 'vitest'
import { createPlantDate } from './plantDate.ts'

it('uses the plant time zone to decide the day', () => {
  const at = new Date('2026-12-01T20:00:00Z')
  expect(createPlantDate('UTC')(at)).toBe('2026-12-01')
  expect(createPlantDate('Asia/Kuala_Lumpur')(at)).toBe('2026-12-02')
})

it('fails at startup when the time zone is wrong', () => {
  expect(() => createPlantDate('Mars/Base')).toThrow(RangeError)
})
