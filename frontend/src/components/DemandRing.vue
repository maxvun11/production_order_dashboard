<script setup lang="ts">
import { computed } from 'vue'
import { formatNumber } from '../format'
import { MONTHS, seriesColor, type Series } from '../orders/demandChart'

const GAP = 1.5 // percent of the ring

const props = defineProps<{ series: Series[]; month: number; year: string }>()

const total = computed(() => props.series.reduce((sum, { monthly }) => sum + monthly[props.month]!, 0))
const parts = computed(() => {
  const sold = props.series.filter(({ monthly }) => monthly[props.month]! > 0)
  const gap = sold.length > 1 ? GAP : 0
  let start = 0
  return sold.map(({ name, slot, monthly }) => {
    const quantity = monthly[props.month]!
    const share = (quantity / total.value) * 100
    const part = {
      name,
      color: seriesColor(slot),
      dash: `${Math.max(share - gap, 0.5)} 100`,
      offset: -start,
      tip: `${name}\n${formatNumber(quantity)} kg (${Math.round(share)}%)`,
    }
    start += share
    return part
  })
})
const summary = computed(() => `${MONTHS[props.month]} ${props.year}: ${formatNumber(total.value)} kg in total`)
</script>

<template>
  <div class="ring" :data-tip="summary">
    <svg viewBox="0 0 100 100" role="img" :aria-label="summary">
      <circle class="track" cx="50" cy="50" r="47" />
      <circle
        v-for="part in parts"
        :key="part.name"
        cx="50"
        cy="50"
        r="47"
        pathLength="100"
        :stroke="part.color"
        :stroke-dasharray="part.dash"
        :stroke-dashoffset="part.offset"
        :data-tip="part.tip"
      />
    </svg>
    <div class="center" aria-hidden="true">
      <span class="month">{{ MONTHS[month]!.slice(0, 3) }}</span>
      <span class="total">{{ formatNumber(total) }} kg</span>
    </div>
  </div>
</template>

<style scoped>
.ring { position: relative; flex: 0 1 auto; min-height: 0; width: min(100%, 30dvh, 13rem); aspect-ratio: 1; }
svg { display: block; width: 100%; height: 100%; rotate: -90deg; }
circle { fill: none; stroke-width: 6; pointer-events: stroke; forced-color-adjust: none; }
.track { stroke: var(--raised); }
.center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; pointer-events: none; }
.month { font-size: 2rem; font-weight: 600; line-height: 1.1; letter-spacing: -0.03em; }
.total { color: var(--muted); font-variant-numeric: tabular-nums; }
</style>
