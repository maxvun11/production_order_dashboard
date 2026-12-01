import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, expect, it, vi } from 'vitest'
import * as api from '../api/orders'
import { useStockStore } from '../stores/stock'
import StockForm from './StockForm.vue'

beforeEach(() => {
  setActivePinia(createPinia())
  vi.spyOn(api, 'listStock').mockResolvedValue({ data: [] })
})

it('adds stock and shows the new total, and explains missing values', async () => {
  const addStock = vi.spyOn(api, 'addStock').mockResolvedValue({ productName: 'Kenya AA', onHand: 1160 })
  const report = mount(StockForm)
  await report.get('form.order-form').trigger('submit')
  expect(report.findAll('[aria-invalid="true"]')).toHaveLength(2)

  await report.get('#stock-product').setValue(' Kenya AA ')
  await report.get('#stock-quantity').setValue('60')
  await report.get('form.order-form').trigger('submit')
  await flushPromises()
  expect(addStock).toHaveBeenCalledWith('Kenya AA', 60)
  expect(useStockStore().notice).toBe('Kenya AA: 60 kg added, now 1,160 kg in stock.')
  expect(report.get<HTMLInputElement>('#stock-product').element.value).toBe('')
})

it('keeps the text and warns about adding twice when the answer is lost', async () => {
  vi.spyOn(api, 'addStock').mockRejectedValue(new api.ApiError('Cannot reach the server.'))
  const report = mount(StockForm)
  await report.get('#stock-product').setValue('Brazil')
  await report.get('#stock-quantity').setValue('60')
  await report.get('form.order-form').trigger('submit')
  await flushPromises()

  expect(report.get('form.order-form [role="alert"]').text()).toContain('before you try again')
  expect(report.get<HTMLInputElement>('#stock-quantity').element.value).toBe('60')
  expect(api.listStock).toHaveBeenCalledOnce()
})
