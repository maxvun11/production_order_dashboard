import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it } from 'vitest'
import HoverTip from './HoverTip.vue'

enableAutoUnmount(afterEach)

let open = false
beforeEach(() => {
  open = false
  // jsdom has no popovers
  HTMLElement.prototype.showPopover = () => { open = true }
  HTMLElement.prototype.hidePopover = () => { open = false }
  document.body.innerHTML = '<button data-tip="Start">x</button><p>plain</p><span class="name" data-tip="Kenya AA">Kenya AA</span>'
})

async function point(selector: string, type = 'pointerover', pointerType = 'mouse') {
  document.querySelector(selector)!.dispatchEvent(Object.assign(new Event(type, { bubbles: true }), { pointerType })) // jsdom has no PointerEvent here
  await flushPromises()
}

it('shows the text of what is hovered, and hides it elsewhere, on Escape and on a mouse click', async () => {
  const tip = mount(HoverTip, { attachTo: document.body })
  await point('button')
  expect([open, tip.text()]).toEqual([true, 'Start'])
  await point('p')
  expect(open).toBe(false)

  await point('button')
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  expect(open).toBe(false)

  await point('button')
  await point('button', 'pointerdown')
  expect(open).toBe(false)
})

it('stays after a tap, since touch has no hover', async () => {
  mount(HoverTip, { attachTo: document.body })
  await point('button', 'pointerover', 'touch')
  await point('button', 'pointerdown', 'touch')
  expect(open).toBe(true)
})

it('does not repeat a name that can be read', async () => {
  mount(HoverTip, { attachTo: document.body })
  await point('.name')
  expect(open).toBe(false)
})
