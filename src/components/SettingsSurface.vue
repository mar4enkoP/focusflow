<script setup lang="ts">
import { inject, onMounted, onBeforeUnmount, nextTick, ref } from 'vue'
import { settingsSurfaceKey } from './settingsSurface'
const props = defineProps<{ title: string; busy?: boolean; spacious?: boolean; fit?: boolean }>()
const visible = ref(true)
function close() {
  if (!props.busy) visible.value = false
}
const emit = defineEmits<{ close: [] }>()
const host = inject(settingsSurfaceKey, undefined)
const panel = ref<HTMLElement>()
const opener = document.activeElement as HTMLElement | null
onMounted(async () => {
  if (host) host.active.value = true
  await nextTick()
  panel.value?.querySelector<HTMLElement>('button:not(:disabled), input:not(:disabled)')?.focus()
})
onBeforeUnmount(() => {
  if (host) host.active.value = false
  void nextTick(() => {
    if (opener?.isConnected && document.activeElement === document.body) opener.focus()
  })
})
function trap(event: KeyboardEvent) {
  const controls = [
    ...(panel.value?.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not(:disabled):not([type="file"]), [tabindex="0"]',
    ) ?? []),
  ].filter((item) => item.getClientRects().length)
  const first = controls[0],
    last = controls[controls.length - 1]
  if (!first) {
    event.preventDefault()
    return
  }
  if (
    event.shiftKey &&
    (document.activeElement === first || !panel.value?.contains(document.activeElement))
  ) {
    event.preventDefault()
    last?.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}
</script>
<template>
  <Teleport :to="host?.target.value ?? 'body'" :disabled="!host?.target.value">
    <Transition name="surface" appear @after-leave="emit('close')">
      <div
        v-if="visible"
        ref="panel"
        class="settings-surface"
        :class="{ spacious, fit }"
        role="dialog"
        aria-modal="true"
        :aria-label="title"
        @keydown.esc.prevent.stop="close"
        @keydown.tab.stop="trap"
      >
        <div class="surface-content"><slot :close="close" /></div>
      </div>
    </Transition>
  </Teleport>
</template>
<style scoped lang="scss">
.settings-surface {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: grid;
  align-items: safe center;
  justify-items: center;
  padding: clamp(20px, 5vw, 48px);
  overflow: auto;
  color: var(--text);
}
.settings-surface.spacious {
  align-items: stretch;
  padding: clamp(22px, 4vw, 32px);
  .surface-content {
    width: 100%;
    min-height: 390px;
  }
}
.settings-surface.spacious.fit {
  padding: clamp(10px, 2vh, 22px);
  overflow: clip;
  grid-template-rows: minmax(0, 1fr);
  box-sizing: border-box;
  .surface-content {
    min-height: 0;
    height: 100%;
    container-type: size;
  }
}
.surface-content {
  width: min(100%, 520px);
  min-width: 0;
}
.surface-content :deep(.editor),
.surface-content :deep(.fragment-editor),
.surface-content :deep(.confirmation) {
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  box-shadow: none;
}
.surface-content :deep(.confirmation h4) {
  font-size: clamp(20px, 3vw, 26px);
  line-height: 1.25;
  letter-spacing: -0.5px;
}
.surface-content :deep(.confirmation-actions) {
  margin-top: 28px;
}
.surface-enter-active,
.surface-leave-active {
  transition:
    opacity 300ms var(--motion-ease),
    transform 300ms var(--motion-ease);
}
.surface-enter-from,
.surface-leave-to {
  opacity: 0;
  transform: translateY(8px);
}
@media (prefers-reduced-motion: reduce) {
  .surface-enter-active,
  .surface-leave-active {
    transition: none;
  }
}
</style>
