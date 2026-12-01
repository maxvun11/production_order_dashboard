import { onMounted, onUnmounted, ref, type Ref } from 'vue'

const ROW_REM = 2.25 // --row in style.css

export function rowsThatFit(height: number, rowHeight: number): number {
  return Math.max(1, Math.floor(height / rowHeight) - 1) // one row is the table head
}

/** How many table rows fit in `box` without scrolling. */
export function useFitRows(box: Ref<HTMLElement | undefined>): Ref<number> {
  const rows = ref(20)
  let observer: ResizeObserver | undefined

  onMounted(() => {
    observer = new ResizeObserver(() => {
      const height = box.value?.clientHeight
      if (!height) return // the panel is hidden behind an expanded one
      rows.value = rowsThatFit(height, ROW_REM * parseFloat(getComputedStyle(document.documentElement).fontSize))
    })
    observer.observe(box.value!)
  })
  onUnmounted(() => observer?.disconnect())

  return rows
}
