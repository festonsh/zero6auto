<script setup lang="ts">
/**
 * A labelled dropdown for search filters: small caps label above, native <select> below
 * (the phone's own picker opens on touch). '' in the model means "any" (the placeholder).
 *
 * @prop label       Visible label, also the select's accessible name.
 * @prop options     Values and labels to pick from.
 * @prop placeholder Text of the "any" option.
 * @prop disabled    Greys the field out (e.g. model before a make is chosen).
 * @prop hint        Small text under the field (why it is disabled).
 */
const props = defineProps<{
  label: string
  options: readonly { value: string; label: string }[]
  placeholder: string
  disabled?: boolean
  hint?: string
}>()
const model = defineModel<string>({ default: '' })
const id = useId()
</script>

<template>
  <div class="fs" :class="{ off: disabled }">
    <label :for="id" class="fs-label">{{ label }}</label>
    <div class="fs-box">
      <select :id="id" v-model="model" :disabled="disabled" :class="{ empty: !model }" :aria-describedby="hint ? `${id}-h` : undefined">
        <option value="">{{ placeholder }}</option>
        <option v-for="o in props.options" :key="o.value" :value="o.value">{{ o.label }}</option>
      </select>
      <AppIcon name="chevron" :size="16" class="fs-chev" aria-hidden="true" />
    </div>
    <small v-if="hint" :id="`${id}-h`" class="muted fs-hint">{{ hint }}</small>
  </div>
</template>

<style scoped>
.fs { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.fs-label { font-size: 12px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); }
.fs-box { position: relative; }
.fs select {
  width: 100%; height: 52px; padding: 0 44px 0 16px; border-radius: 10px; border: 1px solid var(--line);
  background: var(--surface); color: var(--ink); font: inherit; font-size: 15px; font-weight: 500;
  appearance: none; cursor: pointer; text-overflow: ellipsis; transition: border-color .15s, box-shadow .15s;
}
.fs select.empty { color: var(--muted); font-weight: 400; }
.fs select:hover:not(:disabled) { border-color: var(--ink); }
.fs select:focus-visible { outline: 2px solid var(--accent-strong); outline-offset: 2px; border-color: var(--ink); }
.fs select:disabled { cursor: not-allowed; background: var(--bg); }
.fs option { color: var(--ink); }
.fs-chev { position: absolute; right: 16px; top: 50%; transform: translateY(-50%); pointer-events: none; color: var(--muted); }
.fs-hint { font-size: 12px; }
</style>
