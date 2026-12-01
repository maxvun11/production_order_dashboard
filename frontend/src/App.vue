<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import DemandReport from './components/DemandReport.vue'
import HoverTip from './components/HoverTip.vue'
import Icon from './components/Icon.vue'
import ImportOrders from './components/ImportOrders.vue'
import OrderForm from './components/OrderForm.vue'
import OrderList from './components/OrderList.vue'
import StockForm from './components/StockForm.vue'
import StockList from './components/StockList.vue'
import { useOrdersStore } from './stores/orders'
import { useStockStore } from './stores/stock'

const PANELS = { demand: DemandReport, 'add-order': OrderForm, orders: OrderList, 'add-stock': StockForm, stock: StockList }
const NOTICE_MS = 5000

const expanded = ref('')
const importDialog = ref<HTMLDialogElement>()

const orders = useOrdersStore()
const stock = useStockStore()
const notice = ref('')
watch(() => orders.notice, show)
watch(() => stock.notice, show)

let timer = 0
function show(text: string) {
  clearTimeout(timer)
  notice.value = text
  timer = window.setTimeout(() => { notice.value = '' }, NOTICE_MS)
}
onUnmounted(() => clearTimeout(timer))

function expand(id: string) {
  const still = !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches
  if (still) expanded.value = id
  else document.startViewTransition(() => { expanded.value = id; return nextTick() })
}

/** On the document, because a click on empty space leaves the focus outside the panel. */
function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape' && expanded.value && !importDialog.value?.open) expand('')
}
onMounted(() => document.addEventListener('keydown', onKey))
onUnmounted(() => document.removeEventListener('keydown', onKey))

/** An import can fail after its dialog was closed, and the rows to correct are listed in it. */
function openImport() {
  if (!importDialog.value?.open) importDialog.value?.showModal()
}
</script>

<template>
  <main>
    <div class="top">
      <h1>Coffee bean production orders</h1>
      <p role="status">{{ notice }}</p>
      <button type="button" class="icon-button" aria-label="Import orders" data-tip="Import orders" @click="openImport">
        <Icon name="upload" />
      </button>
    </div>

    <component
      :is="panel"
      v-for="(panel, id) in PANELS"
      v-show="!expanded || expanded === id"
      :key="id"
      :class="id"
      :style="{ viewTransitionName: id }"
      :expanded="expanded === id"
      @update:expanded="expand($event ? id : '')"
    />
  </main>

  <dialog ref="importDialog" aria-labelledby="import-heading">
    <header class="actions">
      <h2 id="import-heading">Import orders</h2>
      <button type="button" class="icon-button" aria-label="Close" data-tip="Close" @click="importDialog?.close()">
        <Icon name="close" />
      </button>
    </header>
    <ImportOrders @imported="importDialog?.close()" @failed="openImport" />
  </dialog>

  <HoverTip />
</template>

<style scoped>
main { display: grid; gap: 0.75rem; padding: 0.5rem 0.75rem 0.75rem; }
.top { display: flex; padding-inline: 1.125rem 0.875rem; align-items: center; justify-content: flex-end; gap: 1rem; min-height: 1.75rem; }
.top p { flex: 1; min-width: 0; color: var(--muted); text-align: end; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
dialog { width: min(48rem, calc(100vw - 2rem)); max-height: calc(100dvh - 2rem); padding: 1rem 1.25rem 1.25rem; border: 1px solid var(--line); border-radius: 0.75rem; background: var(--panel); color: inherit; }
dialog::backdrop { background: rgb(0 0 0 / 60%); }
dialog header { justify-content: space-between; margin-block-end: 0.75rem; }

/* Everything on one screen. Smaller windows, and strong zoom, stack the panels instead of cutting them off. */
@media (min-width: 64rem) and (min-height: 34rem) {
  main {
    height: 100dvh;
    grid-template: auto minmax(0, 1fr) minmax(0, 1fr) / clamp(11.5rem, 16.5vw, 16rem) clamp(17.5rem, 24vw, 22rem) minmax(0, 1fr);
    grid-template-areas: 'top top top' 'demand add-order orders' 'demand add-stock stock';
  }
  .top { grid-area: top; }
  .demand { grid-area: demand; }
  .add-order { grid-area: add-order; }
  .orders { grid-area: orders; }
  .add-stock { grid-area: add-stock; }
  .stock { grid-area: stock; }
  main > .expanded { grid-area: 2 / 1 / -1 / -1; }
}
@media not all and (min-width: 64rem) and (min-height: 34rem) {
  .top { flex-wrap: wrap; justify-content: space-between; row-gap: 0; }
  .top p { order: 1; flex-basis: 100%; text-align: start; }
  .demand, .orders, .stock { min-height: 26rem; }
  main > .expanded { min-height: calc(100dvh - 4rem); }
}
</style>
