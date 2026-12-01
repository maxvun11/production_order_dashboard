<script setup lang="ts" generic="T extends string | number">
defineOptions({ inheritAttrs: false }) // other attributes, such as type and maxlength, go to the input
defineProps<{ id: string; label: string; error?: string; help?: string }>()
const model = defineModel<T>({ required: true })
</script>

<template>
  <div>
    <label :for="id">{{ label }}</label>
    <input
      :id="id"
      v-model="model"
      v-bind="$attrs"
      :aria-invalid="Boolean(error)"
      :aria-describedby="help ? `${id}-error ${id}-help` : `${id}-error`"
    />
    <p :id="`${id}-error`" class="error">{{ error }}</p>
    <p v-if="help" :id="`${id}-help`" class="help">{{ help }}</p>
  </div>
</template>
