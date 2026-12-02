<script setup lang="ts">
import { computed } from 'vue'
import { formatNumber } from '../format'
import { MONTHS, monthTotals, seriesColor, type Series } from '../orders/demandChart'

const props = defineProps<{ series: Series[]; year: string }>()
const month = defineModel<number>('month', { required: true })

const totals = computed(() => monthTotals(props.series))
const peak = computed(() => Math.max(1, ...totals.value))
const months = computed(() =>
  MONTHS.map((name, index) => {
    const sold = props.series.filter(({ monthly }) => monthly[index]! > 0)
    const lines = sold.map((item) => `${item.name} ${formatNumber(item.monthly[index]!)} kg`)
    return {
      name,
      label: `${name} ${props.year}`,
      lines: lines.length ? lines : ['none'],
      height: `${(totals.value[index]! / peak.value) * 100}%`,
      // The ring's colors, so that a product is the same color in both.
      parts: sold.map((item) => ({ name: item.name, color: seriesColor(item.slot), share: `${(item.monthly[index]! / totals.value[index]!) * 100}%` })),
    }
  }),
)
</script>

<template>
  <div class="bars" role="group" aria-label="Month">
    <button
      v-for="(item, index) in months"
      :key="item.name"
      type="button"
      :aria-pressed="month === index"
      :aria-label="`${item.label}: ${item.lines.join(', ')}`"
      :data-tip="[item.label, ...item.lines].join('\n')"
      @click="month = index"
    >
      <span class="track">
        <span class="bar" :style="{ height: item.height }">
          <span v-for="part in item.parts" :key="part.name" class="part" :style="{ height: part.share, background: part.color }" />
        </span>
      </span>
      <span class="letter">{{ item.name[0] }}</span>
    </button>
  </div>
</template>

<style scoped>
.bars { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); flex: 1; width: 100%; min-height: 6rem; max-height: 16rem; margin-block-start: auto; }
button { display: flex; flex-direction: column; min-width: 0; min-height: 0; padding: 0; border: 0; background: none; color: var(--muted); font-weight: 400; }
button[aria-pressed='true'] { color: var(--ink); font-weight: 600; }
.track { display: flex; flex: 1; align-items: flex-end; min-height: 0; padding-inline: 20%; border-block-end: 1px solid var(--control); }
.track { border-radius: 0.25rem 0.25rem 0 0; }
button:hover .track { background: var(--raised); }
button[aria-pressed='true'] .track { background: var(--line); }
.bar { display: flex; flex-direction: column-reverse; width: 100%; overflow: hidden; border-radius: 0.1875rem 0.1875rem 0 0; }
.part { flex: none; min-height: 2px; border-block-start: 2px solid var(--panel); forced-color-adjust: none; } /* the gap keeps neighbors apart */
button[aria-pressed='true'] .part { border-block-start-color: var(--line); }
.letter { font-size: 0.75rem; line-height: 1.5rem; }
</style>
