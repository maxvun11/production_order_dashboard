import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ApiError } from '../api/orders'
import type { StockItem } from '../orders/stock'
import { useStockStore } from '../stores/stock'
import StockCount from './StockCount.vue'

beforeEach(() => setActivePinia(createPinia()))
enableAutoUnmount(afterEach)

const item: StockItem = { productName: 'Brazil', onHand: 100, reserved: 0, available: 100, cancelled: 0 }

async function startEditing() {
  const cell = mount(StockCount, { props: { item }, attachTo: document.body })
  await cell.get('button').trigger('click')
  await flushPromises()
  return cell
}

it('saves the count and returns focus to the button', async () => {
  const setCount = vi.spyOn(useStockStore(), 'setCount').mockResolvedValue()
  const cell = await startEditing()
  expect(document.activeElement).toBe(cell.get('input').element)

  await cell.get('input').setValue(' 1,060 ')
  await cell.get('form').trigger('submit')
  await flushPromises()

  expect(setCount).toHaveBeenCalledWith('Brazil', 1060)
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Edit stock of Brazil')
})

it('saves a count that looks unchanged, since another manager may have changed it', async () => {
  const setCount = vi.spyOn(useStockStore(), 'setCount').mockResolvedValue()
  const cell = await startEditing()
  await cell.get('form').trigger('submit')
  await flushPromises()
  expect(setCount).toHaveBeenCalledWith('Brazil', 100)
})

it('saves nothing when the edit is cancelled', async () => {
  const setCount = vi.spyOn(useStockStore(), 'setCount').mockResolvedValue()
  const cell = await startEditing()
  await cell.get('input').setValue('60')
  await cell.get('form').trigger('keydown', { key: 'Escape' })
  await flushPromises()

  expect(setCount).not.toHaveBeenCalled()
  expect(cell.find('input').exists()).toBe(false)
})

it('keeps the text and shows the error when saving fails', async () => {
  vi.spyOn(useStockStore(), 'setCount').mockRejectedValue(new ApiError('Cannot reach the server.'))
  const cell = await startEditing()
  await cell.get('input').setValue('60')
  await cell.get('form').trigger('submit')
  await flushPromises()

  expect(cell.get('[role="alert"]').text()).toBe('Cannot reach the server.')
  expect(cell.get('input').element.value).toBe('60')
})
