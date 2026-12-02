import { expect, it, vi } from 'vitest'

it('refuses to start without a hosted database, rather than lose every order', async () => {
  vi.stubEnv('TURSO_DATABASE_URL', undefined)
  await expect(import('./vercel.ts')).rejects.toThrow('TURSO_DATABASE_URL')
})
