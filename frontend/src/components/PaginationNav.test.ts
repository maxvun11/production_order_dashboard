import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import PaginationNav from './PaginationNav.vue'

const mountAt = (page: number) => mount(PaginationNav, { props: { page, pageCount: 3, total: 45 } })
const disabled = (page: number) => mountAt(page).findAll('button').map((button) => button.element.disabled)

it('stops at the first and last page', () => {
  expect([disabled(1), disabled(2), disabled(3)]).toEqual([[true, false], [false, false], [false, true]])
})

it.each([[1, '(1 order)'], [2, '(2 orders)']])('counts %i as %s', (total, text) => {
  expect(mount(PaginationNav, { props: { page: 1, pageCount: 1, total } }).text()).toContain(text)
})

it('asks for the neighboring pages', async () => {
  const nav = mountAt(2)
  for (const button of nav.findAll('button')) await button.trigger('click')
  expect(nav.emitted('change')).toEqual([[1], [3]])
})
