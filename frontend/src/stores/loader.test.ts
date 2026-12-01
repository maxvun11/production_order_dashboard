import { expect, it, vi } from 'vitest'
import { createLoader } from './loader'

it('ignores the failure of an older load', async () => {
  let failOld!: (cause: Error) => void
  const fetch = vi.fn<() => Promise<string>>()
    .mockReturnValueOnce(new Promise((_, reject) => (failOld = reject)))
    .mockResolvedValueOnce('new')
  const show = vi.fn()
  const clear = vi.fn()
  const { load, error } = createLoader({ fetch, show, clear })

  const old = load()
  await load()
  failOld(new Error('offline'))
  await old

  expect(show).toHaveBeenCalledExactlyOnceWith('new')
  expect(clear).not.toHaveBeenCalled()
  expect(error.value).toBe('')
})
