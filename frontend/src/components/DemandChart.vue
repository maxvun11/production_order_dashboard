<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { formatNumber } from '../format'
import { axisTicks, MONTHS, toSeries, type Series } from '../orders/demandChart'
import type { ProductDemand } from '../orders/order'

const COMPACT_FROM = 10_000

const props = defineProps<{ products: ProductDemand[]; year: string }>()

const series = shallowRef<Series[]>([])
watch(() => props.products, (products) => { series.value = toSeries(products, series.value) }, { immediate: true })

const activeMonth = ref<number | null>(null)

const peak = computed(() => Math.max(0, ...series.value.flatMap(({ monthly }) => monthly)))
const ticks = computed(() => axisTicks(peak.value))
const axisMax = computed(() => ticks.value.at(-1)!)

const months = computed(() =>
  MONTHS.map((name, month) => {
    const bars = series.value.map((item) => ({ ...item, quantity: item.monthly[month]! }))
    const sold = bars.filter(({ quantity }) => quantity > 0)
    const summary = sold.map((bar) => `${bar.name} ${formatNumber(bar.quantity)} kg`).join(', ') || 'none'
    return { name, bars, sold, label: `${name} ${props.year}: ${summary}` }
  }),
)

// Only the first bar that reaches the year's peak gets a printed value; the rest is in the tooltip and the table.
const peakMonth = computed(() => months.value.findIndex(({ bars }) => bars.some((bar) => bar.quantity === peak.value)))
const peakBar = computed(() => months.value[peakMonth.value]?.bars.findIndex((bar) => bar.quantity === peak.value))

function formatTick(value: number): string {
  return axisMax.value < COMPACT_FROM ? formatNumber(value) : value.toLocaleString('en', { notation: 'compact' })
}
function color(slot: number | null): string {
  return slot === null ? 'var(--series-other)' : `var(--series-${slot})`
}
const percent = (quantity: number) => `${(quantity / axisMax.value) * 100}%`
</script>

<template>
  <figure class="chart" aria-labelledby="demand-chart-title">
    <figcaption id="demand-chart-title">
      {{ series.length === 1 ? series[0]!.name : 'Quantity by product' }}, kilograms per month, {{ year }}
    </figcaption>

    <ul v-if="series.length > 1" class="legend" aria-label="Products">
      <li v-for="item in series" :key="item.name">
        <span class="swatch" :style="{ background: color(item.slot) }" />{{ item.name }}
      </li>
    </ul>

    <div class="table-scroll">
      <div class="plot" :style="{ '--bars': series.length }">
        <div class="axis" aria-hidden="true">
          <span v-for="tick in ticks" :key="tick" :style="{ bottom: percent(tick) }">{{ formatTick(tick) }}</span>
        </div>

        <div class="months">
          <div v-for="tick in ticks" :key="tick" class="gridline" :style="{ bottom: percent(tick) }" />
          <div
            v-for="(month, index) in months"
            :key="month.name"
            class="month"
            :class="{ active: activeMonth === index && month.sold.length }"
            role="img"
            :aria-label="month.label"
            :tabindex="month.sold.length ? 0 : undefined"
            @pointerenter="activeMonth = index"
            @pointerleave="activeMonth = null"
            @focus="activeMonth = index"
            @blur="activeMonth = null"
            @keydown.esc="activeMonth = null"
          >
            <div class="bars">
              <div
                v-for="(bar, barIndex) in month.bars"
                :key="bar.name"
                class="bar"
                :style="{ height: percent(bar.quantity), background: color(bar.slot) }"
              >
                <span v-if="index === peakMonth && barIndex === peakBar" class="cap">{{ formatNumber(bar.quantity) }}</span>
              </div>
            </div>
            <span class="month-label">{{ month.name.slice(0, 3) }}</span>

            <div v-if="activeMonth === index && month.sold.length" class="tooltip" :class="{ left: index > 5 }">
              <p>{{ month.name }} {{ year }}</p>
              <p v-for="bar in month.sold" :key="bar.name" class="tooltip-row">
                <span class="key" :style="{ background: color(bar.slot) }" />
                <strong>{{ formatNumber(bar.quantity) }} kg</strong>
                <span class="tooltip-name">{{ bar.name }}</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </figure>
</template>

<style scoped>
.chart {
  --series-0: #257de0;
  --series-1: #f47230;
  --series-2: #00b894;
  --series-3: #f2a600;
  --series-4: #ee7fac;
  --series-5: #008a17;
  --series-6: #6a4ce2;
  --series-7: #ec4647;
  --series-other: #8c8c8c;
  --grid: #e7e7e7;
  --ink-secondary: #666;
  --plot-height: 18rem;
  margin: 0;
}
.legend { display: flex; flex-wrap: wrap; gap: 0.25rem 1rem; margin: 0.5rem 0; padding: 0; list-style: none; }
.legend li { display: flex; align-items: baseline; gap: 0.5rem; overflow-wrap: anywhere; }
.swatch { flex: none; width: 0.75rem; height: 0.75rem; border-radius: 2px; }
.bar, .swatch, .key { forced-color-adjust: none; }

.plot { display: grid; grid-template-columns: auto 1fr; gap: 0.5rem; min-width: max(40rem, calc(3rem + 12 * (var(--bars) * 8px + 1rem))); padding-block: 1.5rem 0.5rem; }
.axis { position: relative; width: 3rem; height: var(--plot-height); }
.axis span { position: absolute; right: 0; transform: translateY(50%); font-size: 0.75rem; color: var(--ink-secondary); font-variant-numeric: tabular-nums; }
.months { position: relative; display: grid; grid-template-columns: repeat(12, 1fr); height: var(--plot-height); margin-block-end: 1.75rem; }
.gridline { position: absolute; inset-inline: 0; height: 1px; background: var(--grid); }

.month { position: relative; height: 100%; padding-inline: 0.5rem; }
.month.active { background: rgb(0 0 0 / 5%); }
.bars { display: flex; gap: 2px; align-items: flex-end; justify-content: center; height: 100%; }
.bar { position: relative; flex: 1 1 0; max-width: 24px; border-radius: 4px 4px 0 0; }
.cap { position: absolute; bottom: 100%; left: 50%; transform: translateX(-50%); font-size: 0.75rem; white-space: nowrap; }
.month-label { position: absolute; top: 100%; inset-inline: 0; padding-block-start: 0.25rem; text-align: center; font-size: 0.75rem; color: var(--ink-secondary); }

.tooltip { position: absolute; z-index: 1; top: 0; left: 100%; width: max-content; max-width: 16rem; padding: 0.5rem 0.75rem; background: #fff; border: 1px solid var(--border); border-radius: 4px; font-size: 0.875rem; pointer-events: none; }
.tooltip.left { left: auto; right: 100%; }
.tooltip p { margin: 0; }
.tooltip-row { display: flex; align-items: center; gap: 0.5rem; white-space: nowrap; }
.tooltip-name { overflow: hidden; text-overflow: ellipsis; color: var(--ink-secondary); }
.key { flex: none; width: 0.75rem; height: 2px; }
</style>
