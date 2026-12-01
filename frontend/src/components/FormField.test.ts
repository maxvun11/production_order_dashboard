import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import FormField from './FormField.vue'

const mountField = (props = {}) =>
  mount(FormField, { props: { id: 'kg', label: 'Quantity', modelValue: '', ...props }, attrs: { type: 'number', min: '1' } })

it('passes attributes to the input and gives numbers back as numbers', async () => {
  const field = mountField()
  const input = field.get('input')
  expect([input.attributes('type'), input.attributes('min'), field.get('div').attributes('min')]).toEqual(['number', '1', undefined])

  await input.setValue('25')
  expect(field.emitted('update:modelValue')).toEqual([[25]])
})

it('links the label, error, and help to the input', () => {
  const field = mountField({ error: 'Too small.', help: 'In kilograms.' })
  expect(field.get('label').attributes('for')).toBe('kg')
  const described = field.get('input').attributes('aria-describedby')!.split(' ')
  expect(described.map((id) => field.get(`#${id}`).text())).toEqual(['Too small.', 'In kilograms.'])
})
