// Height of the app's own title strip on Windows, where the native title bar
// is hidden and only its caption buttons stay (titleBarOverlay in main).
// Both sides read it: main sizes the overlay, the renderer the strip.
export const TITLE_BAR_HEIGHT = 32

// The window's background behind the strip and the caption buttons:
// --color-background, and --color-text flattened onto it (they must be
// opaque hex values for titleBarOverlay).
export const TITLE_BAR_COLOR = '#17181d'
export const TITLE_BAR_SYMBOL_COLOR = '#ececE4'

export function hasOwnTitleBar(platform: string): boolean {
  return platform === 'win32'
}
