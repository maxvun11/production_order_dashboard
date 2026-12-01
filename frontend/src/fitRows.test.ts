import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { rowsThatFit, useFitRows } from './fitRows'

it('leaves room for the head, and never shows half a row, none, or more than the API allows', () => {
  expect([360, 395, 396, 20, 99_999].map((height) => rowsThatFit(height, 36))).toEqual([9, 9, 10, 1, 100])
})

it('measures before the first load, follows the height, and ignores a sideways scrollbar and hiding', () => {
  let resized = () => {}
  vi.stubGlobal('ResizeObserver', class { constructor(callback: () => void) { resized = callback } observe() {} disconnect() {} })
  document.documentElement.style.cssText = '--row: 2.25rem; font-size: 16px'
  const height = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(360)
  const scrollbar = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(360)

  let rows = ref(0)
  mount(defineComponent(() => {
    const box = ref<HTMLElement>()
    rows = useFitRows(box)
    return () => h('div', { ref: box })
  }))
  expect(rows.value).toBe(9)

  scrollbar.mockReturnValue(345)
  resized()
  expect(rows.value).toBe(9)

  height.mockReturnValue(0)
  resized()
  expect(rows.value).toBe(9)

  height.mockReturnValue(540)
  resized()
  expect(rows.value).toBe(14)
})
