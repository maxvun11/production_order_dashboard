import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, expect, it, vi } from 'vitest'
import { ApiError } from '../api/orders'
import { useOrdersStore } from '../stores/orders'
import OrderForm from './OrderForm.vue'

beforeEach(() => setActivePinia(createPinia()))

async function fillAndSubmit(form: ReturnType<typeof mount>) {
  await form.get('#product-name').setValue('  Kenya AA  ')
  await form.get('#quantity').setValue('5')
  await form.get('#due-date').setValue('2999-01-01')
  await form.get('#buyer').setValue(' Harbour Cafe ')
  await form.get('form').trigger('submit')
  await flushPromises()
}

it('shows field errors and sends nothing when the form is empty', async () => {
  const create = vi.spyOn(useOrdersStore(), 'create')
  const form = mount(OrderForm)
  await form.get('form').trigger('submit')

  expect(create).not.toHaveBeenCalled()
  expect(form.findAll('[aria-invalid="true"]')).toHaveLength(3)
  expect(form.get('#quantity-error').text()).not.toBe('')
})

it('sends clean values and then clears the form', async () => {
  const create = vi.spyOn(useOrdersStore(), 'create').mockResolvedValue()
  const form = mount(OrderForm)
  await fillAndSubmit(form)

  expect(create).toHaveBeenCalledWith({ productName: 'Kenya AA', quantity: 5, dueDate: '2999-01-01', buyer: 'Harbour Cafe' })
  expect(form.get<HTMLInputElement>('#product-name').element.value).toBe('')
})

it('keeps the input and shows server errors beside the field', async () => {
  vi.spyOn(useOrdersStore(), 'create').mockRejectedValue(new ApiError('Check the fields.', { dueDate: 'Roastery is closed.' }))
  const form = mount(OrderForm)
  await fillAndSubmit(form)

  expect(form.get('#due-date-error').text()).toBe('Roastery is closed.')
  expect(form.get('[role="alert"]').text()).toBe('Check the fields.')
  expect(form.get<HTMLInputElement>('#quantity').element.value).toBe('5')
})
