import { hasOwnTitleBar, TITLE_BAR_HEIGHT } from '@shared/titleBar'

/** True when the window has no native title bar and the app draws the strip. */
export function usesOwnTitleBar(): boolean {
  const platform = window.electron?.process?.platform
  return platform !== undefined && hasOwnTitleBar(platform)
}

/**
 * Reserves the strip's height before the first render, so every page sized
 * with --app-h fits under it from the start.
 */
export function setUpTitleBar(): void {
  if (!usesOwnTitleBar()) return
  document.documentElement.style.setProperty('--titlebar-h', `${TITLE_BAR_HEIGHT}px`)
}
