import { ref } from 'vue'
import { errorMessage } from '../api/orders'

interface LoaderOptions<T> {
  fetch: () => Promise<T>
  show: (result: T) => void | Promise<void>
  clear: () => void // after a failure, so old data is not mistaken for what was asked for
}

/** Loads data for a store. Only the latest load counts, so a slow answer to an older request is never shown. */
export function createLoader<T>({ fetch, show, clear }: LoaderOptions<T>) {
  const loading = ref(false)
  const error = ref('')
  let latest = 0

  async function load(): Promise<void> {
    const current = ++latest
    loading.value = true
    error.value = ''
    try {
      const result = await fetch()
      if (current === latest) await show(result)
    } catch (cause) {
      if (current !== latest) return
      clear()
      error.value = errorMessage(cause)
    } finally {
      if (current === latest) loading.value = false
    }
  }

  return { loading, error, load }
}
