// Height of the app's own title strip on Windows, where the native title bar
// is hidden and only its caption buttons stay (titleBarOverlay in main).
// Both sides read it: main sizes the overlay, the renderer the strip.
export const TITLE_BAR_HEIGHT = 32

// The strip's background behind the caption buttons: --titlebar-bg, and
// --color-text flattened onto it (titleBarOverlay takes opaque hex values).
export const TITLE_BAR_COLOR = '#0f1013'
export const TITLE_BAR_SYMBOL_COLOR = '#ececE4'

export function hasOwnTitleBar(platform: string): boolean {
  return platform === 'win32'
}
