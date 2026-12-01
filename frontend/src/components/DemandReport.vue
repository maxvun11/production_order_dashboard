<script setup lang="ts">
import { onMounted } from 'vue'
import { useDemandStore } from '../stores/demand'
import DemandChart from './DemandChart.vue'
import DemandTable from './DemandTable.vue'

const store = useDemandStore()
onMounted(store.load)
</script>

<template>
  <p>Kilograms in completed orders, by the month they were due.</p>

  <template v-if="store.years.length">
    <label for="demand-year">Year</label>
    <select id="demand-year" :value="store.year" @change="store.showYear(($event.target as HTMLSelectElement).value)">
      <option v-for="year in store.years" :key="year" :value="year">{{ year }}</option>
    </select>
  </template>

  <p role="alert" class="error">{{ store.error }}</p>
  <button v-if="store.error" type="button" @click="store.load">Reload</button>

  <div v-if="store.products.length" class="report" :class="{ stale: store.loading }" :aria-busy="store.loading">
    <DemandChart :products="store.products" :year="store.year" />
    <DemandTable :products="store.products" :year="store.year" />
  </div>
  <p v-else-if="store.loading">Loading demand…</p>
  <p v-else-if="!store.error">No completed orders yet. Complete an order to see product demand.</p>
</template>

<style scoped>
.report { display: grid; gap: 2rem; margin-block-start: 1rem; }
.report > * { min-width: 0; }
.stale { opacity: 0.6; }
</style>
