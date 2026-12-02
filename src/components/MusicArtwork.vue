<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from 'vue'
const props = defineProps<{ artwork?: Blob }>()
const canvas = ref<HTMLCanvasElement>()
let revision = 0
watch(
  [() => props.artwork, canvas],
  async () => {
    const ticket = ++revision
    const target = canvas.value
    if (!target || !props.artwork) return
    target.getContext('2d')?.clearRect(0, 0, 96, 96)
    try {
      const bitmap = await createImageBitmap(props.artwork)
      if (ticket === revision) {
        const side = Math.min(bitmap.width, bitmap.height)
        target
          .getContext('2d')
          ?.drawImage(
            bitmap,
            (bitmap.width - side) / 2,
            (bitmap.height - side) / 2,
            side,
            side,
            0,
            0,
            96,
            96,
          )
      }
      bitmap.close()
    } catch {
      /* Invalid embedded artwork must not interrupt playback. */
    }
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  revision++
})
</script>
<template><canvas ref="canvas" width="96" height="96" aria-hidden="true" /></template>
<style scoped>
canvas {
  width: 100%;
  height: 100%;
  border-radius: inherit;
  object-fit: cover;
}
</style>
