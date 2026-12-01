import { onMounted, onUnmounted, ref, type Ref } from 'vue'

const MAX_ROWS = 100 // the API's limit for one page

export function rowsThatFit(height: number, rowHeight: number): number {
  return Math.min(MAX_ROWS, Math.max(1, Math.floor(height / rowHeight) - 1)) // one row is the table head
}

/** How many table rows fit in `box` without scrolling. Known from the moment the component is mounted. */
export function useFitRows(box: Ref<HTMLElement | undefined>): Ref<number> {
  const rows = ref(20)
  let observer: ResizeObserver | undefined

  function measure() {
    // Not clientHeight: it shrinks with a sideways scrollbar, and the row that fits without one could bring it back.
    const height = box.value?.offsetHeight
    if (!height) return // the panel is hidden behind an expanded one
    const root = getComputedStyle(document.documentElement)
    rows.value = rowsThatFit(height, parseFloat(root.getPropertyValue('--row')) * parseFloat(root.fontSize)) // --row is in rem
  }

  onMounted(() => {
    measure()
    observer = new ResizeObserver(measure)
    observer.observe(box.value!)
  })
  onUnmounted(() => observer?.disconnect())

  return rows
}
