<script setup lang="ts">
import { useId } from 'vue'
import type { LightTheme } from '@/stores/appearance'

defineProps<{ theme: LightTheme; selected: boolean }>()
const id = useId()
// A miniature of the settled workspace source from FocusBackdrop, with the same
// aperture, vertical colour falloff, clipped volume and optical layers.
const light = { width: 700, bend: 170, depth: 230, concentration: 0.5, radiance: 0.45 }
const r = light.width / 2
const { bend, depth } = light
const lip = `M ${-r} 0 C ${-r} ${bend * 0.55} ${-r * 0.55} ${bend} 0 ${bend} C ${r * 0.55} ${bend} ${r} ${bend * 0.55} ${r} 0`
const geometry = {
  lip,
  body: `${lip} C ${r} ${-depth * 0.7} ${r * 0.55} ${-depth} 0 ${-depth} C ${-r * 0.55} ${-depth} ${-r} ${-depth * 0.7} ${-r} 0 Z`,
}
</script>

<template>
  <svg class="theme-light" :class="{ selected }" viewBox="0 0 240 180" fill="none" aria-hidden="true">
    <defs>
        <linearGradient
          :id="`${id}-volume`"
          gradientUnits="userSpaceOnUse"
          x1="0"
          :y1="-light.depth"
          x2="0"
          :y2="light.bend"
        >
          <stop offset="0" stop-color="#a51d08" stop-opacity="0" />
          <stop offset=".22" stop-color="#d52a07" stop-opacity=".08" />
          <stop
            :offset="0.48 + light.concentration * 0.48"
            stop-color="#f64409"
            stop-opacity=".32"
          />
          <stop
            :offset="0.72 + light.concentration * 0.3"
            stop-color="#ff8217"
            stop-opacity=".75"
          />
          <stop
            :offset="0.91 + light.concentration * 0.1 - light.radiance * 0.065"
            stop-color="#ffc747"
          />
          <stop offset="1" stop-color="#ffe9ac" />
        </linearGradient>
        <radialGradient :id="`${id}-envelope`" cx="50%" cy="70%" r="50%">
          <stop offset="0" stop-color="white" />
          <stop offset=".55" stop-color="white" stop-opacity=".95" />
          <stop offset="1" stop-color="white" stop-opacity="0" />
        </radialGradient>
        <linearGradient
          :id="`${id}-rim`"
          gradientUnits="userSpaceOnUse"
          :x1="-light.width / 2"
          y1="0"
          :x2="light.width / 2"
          y2="0"
        >
          <stop offset="0" stop-color="#ff761c" stop-opacity="0" />
          <stop offset=".3" stop-color="#ffb53b" stop-opacity=".5" />
          <stop offset=".52" stop-color="#ffe7a5" stop-opacity=".85" />
          <stop offset=".8" stop-color="#ffab32" stop-opacity=".4" />
          <stop offset="1" stop-color="#ff6017" stop-opacity="0" />
        </linearGradient>
        <linearGradient
          :id="`${id}-air-color`"
          x1="0"
          y1="0"
          x2="0"
          y2="1"
          gradientUnits="objectBoundingBox"
        >
          <stop offset="0" stop-color="#d92a0c" stop-opacity="0" />
          <stop offset=".55" stop-color="#ef3e0c" stop-opacity=".2" />
          <stop offset="1" stop-color="#ff6515" stop-opacity=".75" />
        </linearGradient>
        <clipPath :id="`${id}-aperture`"><path :d="geometry.body" /></clipPath>
        <mask
          :id="`${id}-falloff`"
          maskUnits="userSpaceOnUse"
          :x="-light.width"
          :y="-light.depth * 2"
          :width="light.width * 2"
          :height="(light.depth + light.bend) * 3"
        >
          <rect
            :x="-light.width / 2"
            :y="-light.depth"
            :width="light.width"
            :height="light.depth + light.bend + 1"
            :fill="`url(#${id}-envelope)`"
          />
        </mask>
        <filter
          v-for="[name, blur] in [
            ['air', 52],
            ['bloom', 16],
            ['soft', 7],
            ['edge', 3],
          ]"
          :id="`${id}-${name}`"
          :key="name"
          filterUnits="userSpaceOnUse"
          :x="-light.width / 2 - 180"
          :y="-light.depth - 180"
          :width="light.width + 360"
          :height="light.depth + light.bend + 360"
        >
          <feGaussianBlur :stdDeviation="blur" />
        </filter>
      <!-- Same straight-source colour stops as LegacyFocusBackdrop. -->
      <linearGradient :id="id + '-horizon'" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1000" y2="0">
        <stop offset="0%" stop-color="#a51226" stop-opacity="0" />
        <stop offset="12%" stop-color="#db2525" stop-opacity=".25" />
        <stop offset="30%" stop-color="#ff401c" />
        <stop offset="45%" stop-color="#ff751e" />
        <stop offset="60%" stop-color="#ff4c16" />
        <stop offset="76%" stop-color="#ff2035" />
        <stop offset="90%" stop-color="#bc102c" stop-opacity=".35" />
        <stop offset="100%" stop-color="#8b102b" stop-opacity="0" />
      </linearGradient>
      <clipPath :id="id + '-horizon-interior'"><path d="M0 800H1000V-500H0Z" /></clipPath>
      <filter v-for="[name, blur] in [['halo', 40], ['band', 18], ['core', 7]]"
        :id="id + '-horizon-' + name" :key="name"
        filterUnits="userSpaceOnUse" x="-200" y="400" width="1400" height="800">
        <feGaussianBlur :stdDeviation="blur" />
      </filter>
    </defs>
    <g class="source">
      <g v-if="theme === '2'" transform="translate(120 86) rotate(-12) scale(.28)" opacity=".85">
            <g class="preview-atmosphere" :style="{ transformOrigin: `0px ${light.bend}px` }">
              <!-- The air, bloom and aperture all emit from the same filled shape. -->
              <path
                :d="geometry.body"
                :fill="`url(#${id}-air-color)`"
                :filter="`url(#${id}-air)`"
                :opacity="0.52 + light.radiance * 0.23"
              />
              <path
                :d="geometry.body"
                :fill="`url(#${id}-volume)`"
                :filter="`url(#${id}-bloom)`"
                opacity=".45"
              />
              <g :clip-path="`url(#${id}-aperture)`" :mask="`url(#${id}-falloff)`">
                <path
                  :d="geometry.body"
                  :fill="`url(#${id}-volume)`"
                  :filter="`url(#${id}-soft)`"
                />
              </g>
            </g>
            <g class="preview-core">
              <!-- A soft caustic follows the same aperture edge, giving the wide
             focus source a luminous lip without introducing another light. -->
              <path
                :d="geometry.lip"
                fill="none"
                :stroke="`url(#${id}-rim)`"
                :filter="`url(#${id}-edge)`"
                stroke-width="5"
                :opacity="light.radiance * 0.55"
              />
              <path
                :d="geometry.lip"
                fill="none"
                :stroke="`url(#${id}-rim)`"
                stroke-width=".8"
                opacity=".72"
              />
            </g>
      </g>
      <g v-else transform="translate(12 99) scale(.216) translate(0 -800)"
        :stroke="`url(#${id}-horizon)`" stroke-linecap="round">
        <path d="M0 800H1000" stroke-width="24" opacity=".35" style="filter: blur(12px)" />
        <g :clip-path="`url(#${id}-horizon-interior)`">
          <path d="M0 800H1000" stroke-width="180" opacity=".28" :filter="`url(#${id}-horizon-halo)`" />
          <path d="M0 800H1000" stroke-width="84" opacity=".7" :filter="`url(#${id}-horizon-band)`" />
          <path d="M0 800H1000" stroke-width="28" opacity=".95" :filter="`url(#${id}-horizon-core)`" />
        </g>
        <path d="M0 800H1000" stroke-width="2" opacity=".8" style="filter: blur(1.5px)" />
      </g>
    </g>
  </svg>
</template>

<style scoped lang="scss">
.theme-light { display: block; width: 100%; height: 100%; }
.source {
  opacity: .7;
  transition: opacity var(--theme-fade-out) ease;
}
.selected .source {
  opacity: 1;
  transition: opacity var(--theme-reveal) ease var(--theme-fade-out);
}
@media (prefers-reduced-motion: reduce) {
  .source, .selected .source { transition: none; }
}
</style>
