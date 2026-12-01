<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, watch } from 'vue'
import { latestMonth, toSeries, type Series } from '../orders/demandChart'
import { useDemandStore } from '../stores/demand'
import DemandBars from './DemandBars.vue'
import DemandChart from './DemandChart.vue'
import DemandRing from './DemandRing.vue'
import DemandTable from './DemandTable.vue'
import Panel from './Panel.vue'

const store = useDemandStore()
onMounted(store.load)

const series = shallowRef<Series[]>([])
watch(() => store.products, (products) => { series.value = toSeries(products, series.value) }, { immediate: true })

const chosenMonth = ref<number | null>(null)
watch(() => store.year, () => { chosenMonth.value = null })
const month = computed({
  get: () => chosenMonth.value ?? latestMonth(store.products),
  set: (value) => { chosenMonth.value = value },
})
</script>

<template>
  <Panel
    id="demand"
    v-slot="{ expanded }"
    title="Demand"
    hint="Kilograms in completed orders, by the month they were due."
    :error="store.error"
    @reload="store.load"
  >
    <div class="report" :class="{ stale: store.loading, full: expanded }" :style="{ '--products': store.products.length }" :aria-busy="store.loading">
      <DemandRing v-if="store.products.length && !expanded" :series="series" :month="month" :year="store.year" />

      <template v-if="store.years.length">
        <label for="demand-year" class="sr-only">Year</label>
        <select id="demand-year" data-tip="Year" :value="store.year" @change="store.showYear(($event.target as HTMLSelectElement).value)">
          <option v-for="year in store.years" :key="year" :value="year">{{ year }}</option>
        </select>
      </template>

      <template v-if="store.products.length">
        <template v-if="expanded">
          <DemandChart :series="series" :year="store.year" />
          <DemandTable class="table" :products="store.products" :year="store.year" />
        </template>
        <DemandBars v-else v-model:month="month" :series="series" :year="store.year" />
      </template>
      <p v-else-if="store.loading">Loading demand…</p>
      <p v-else-if="!store.error">No completed orders yet. Complete an order to see product demand.</p>
    </div>
  </Panel>
</template>

<style scoped>
.report { display: flex; flex: 1; flex-direction: column; align-items: center; gap: 1rem; min-height: 0; }
.full { align-items: stretch; }
.full select { align-self: flex-start; }
.table { min-height: 8rem; }
.stale { opacity: 0.6; }
</style>
