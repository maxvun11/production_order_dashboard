<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref } from 'vue'

/** Shows the data-tip text of whatever is hovered or has keyboard focus. Screen readers get the same text elsewhere. */
const tip = ref<HTMLElement>()
const text = ref('')
const GAP = 8

async function show(event: Event) {
  const target = event.target instanceof Element ? event.target.closest('[data-tip]') : null
  const content = target?.getAttribute('data-tip')
  const readable = target?.matches('.name') && target.scrollWidth <= target.clientWidth // the name is not cut off
  if (!target || !content || readable) return hide()

  text.value = content
  await nextTick()
  if (!tip.value) return
  tip.value.hidePopover() // reopened each time, so that it is above a dialog
  tip.value.showPopover()
  const at = target.getBoundingClientRect()
  const { width, height } = tip.value.getBoundingClientRect()
  const left = Math.max(GAP, Math.min(at.left + at.width / 2 - width / 2, innerWidth - width - GAP))
  const below = at.bottom + GAP
  const top = below + height > innerHeight ? Math.max(GAP, at.top - height - GAP) : below
  Object.assign(tip.value.style, { left: `${left}px`, top: `${top}px` })
}

function showOnFocus(event: FocusEvent) {
  if ((event.target as Element).matches(':focus-visible')) void show(event)
}

function hideOnPress(event: PointerEvent) {
  if (event.pointerType === 'mouse') hide() // a tap is the only way to see a tip on a touch screen
}

function hide() {
  tip.value?.hidePopover()
}

function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape') hide()
}

onMounted(() => {
  document.addEventListener('pointerover', show)
  document.addEventListener('pointerdown', hideOnPress)
  document.addEventListener('focusin', showOnFocus)
  document.addEventListener('focusout', hide)
  document.addEventListener('keydown', onKey)
})
onUnmounted(() => {
  document.removeEventListener('pointerover', show)
  document.removeEventListener('pointerdown', hideOnPress)
  document.removeEventListener('focusin', showOnFocus)
  document.removeEventListener('focusout', hide)
  document.removeEventListener('keydown', onKey)
})
</script>

<template>
  <div ref="tip" class="tip" popover="manual" aria-hidden="true">{{ text }}</div>
</template>

<style scoped>
.tip { position: fixed; inset: auto; margin: 0; max-width: min(18rem, 90vw); padding: 0.375rem 0.625rem; border: 1px solid var(--control); border-radius: var(--radius); box-shadow: 0 6px 18px rgb(0 0 0 / 50%); background: var(--raised); color: var(--ink); font-size: 0.75rem; white-space: pre-line; pointer-events: none; }
</style>
