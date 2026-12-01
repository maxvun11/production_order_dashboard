<script setup lang="ts">
import Icon from './Icon.vue'

defineProps<{ id: string; title: string; hint: string; error?: string }>()
defineEmits<{ reload: [] }>()
const expanded = defineModel<boolean>('expanded', { default: false })
</script>

<template>
  <section class="panel" :class="{ expanded }" :aria-labelledby="`${id}-heading`">
    <header>
      <!-- Focusable, so that the hint can be read without a mouse. -->
      <h2 :id="`${id}-heading`" tabindex="0" :data-tip="hint">{{ title }}</h2>
      <p class="sr-only">{{ hint }}</p>
      <div class="tools"><slot name="tools" /></div>
      <button
        type="button"
        class="icon-button"
        :aria-expanded="expanded"
        :aria-label="`Expand ${title}`"
        :data-tip="expanded ? 'Back to dashboard' : 'Expand'"
        @click="expanded = !expanded"
      >
        <Icon :name="expanded ? 'collapse' : 'expand'" />
      </button>
    </header>

    <div class="body"><slot :expanded="expanded" /></div>

    <!-- Over the content: if it took space, fewer rows would fit, and reloading them would clear the message. -->
    <div v-show="error" class="alert">
      <p role="alert" class="error">{{ error }}</p>
      <button v-if="error" type="button" @click="$emit('reload')">Reload</button>
    </div>
  </section>
</template>

<style scoped>
.panel { position: relative; display: flex; flex-direction: column; min-width: 0; min-height: 0; padding: 0.875rem 1.125rem 1.125rem; border-radius: 0.75rem; background: var(--panel); container-type: inline-size; }
header { display: flex; flex: none; align-items: center; gap: 0.5rem; min-height: 2.25rem; margin-block-end: 0.25rem; }
h2 { border-radius: 0.25rem; cursor: default; white-space: nowrap; }
.tools { display: flex; flex: 1; align-items: center; justify-content: flex-end; gap: 0.25rem; min-width: 0; }
/* Tabs keep their names on touch screens, so they need a line of their own. */
@media (hover: none) {
  @container (max-width: 48rem) {
    header { flex-wrap: wrap; justify-content: space-between; }
    .tools:not(:empty) { order: 1; flex: 1 0 100%; flex-wrap: wrap; }
  }
}
.body { position: relative; display: flex; flex: 1; flex-direction: column; min-height: 0; overflow: auto; margin: -3px; padding: 3px; /* room for focus rings */ }
.alert { position: absolute; inset: auto 1rem 1rem; display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 0.375rem 0.5rem 0.375rem 0.875rem; border: 1px solid var(--error); border-radius: var(--radius); background: var(--bg); }
</style>
