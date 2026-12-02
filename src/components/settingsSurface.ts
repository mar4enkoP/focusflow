import type { InjectionKey, Ref } from 'vue'
export const settingsSurfaceKey: InjectionKey<{
  target: Ref<HTMLElement | undefined>
  active: Ref<boolean>
}> = Symbol('settingsSurface')
