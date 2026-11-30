// Shared by the scene, card glow and completion status.
export const THEME_FADE_OUT_MS = 600
export const THEME_REVEAL_MS = 800
export const THEME_TRANSITION_MS = THEME_FADE_OUT_MS + THEME_REVEAL_MS

export const themeMotionStyle = {
  '--theme-fade-out': `${THEME_FADE_OUT_MS}ms`,
  '--theme-reveal': `${THEME_REVEAL_MS}ms`,
}
