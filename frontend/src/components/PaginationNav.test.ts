import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import PaginationNav from './PaginationNav.vue'

const mountAt = (page: number) => mount(PaginationNav, { props: { label: 'Order pages', page, pageCount: 3, count: '45 orders' } })
const disabled = (page: number) => mountAt(page).findAll('button').map((button) => button.element.disabled)

it('stops at the first and last page', () => {
  expect([disabled(1), disabled(2), disabled(3)]).toEqual([[true, false], [false, false], [false, true]])
})

it('names the page and the count', () => {
  expect(mountAt(2).text()).toContain('2/3 (45 orders)')
})

it('asks for the neighboring pages', async () => {
  const nav = mountAt(2)
  for (const button of nav.findAll('button')) await button.trigger('click')
  expect(nav.emitted('change')).toEqual([[1], [3]])
})
