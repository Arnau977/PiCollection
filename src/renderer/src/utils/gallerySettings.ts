import type { MediaFilters, MediaSortableProp } from '@shared/models'
import { normalizeTypes } from '@shared/query/mediaTypes'

export const GALLERY_DEFAULTS_STORAGE_KEY = 'picollection:gallery-defaults'

export type GalleryDensity = 'compact' | 'comfortable' | 'large'

/** What "Hide from screen sharing" hides: the window only while an NSFW media is shown large, or always. */
export type ShareGuardMode = 'nsfw' | 'all'

export interface GalleryDefaults {
  sfw?: boolean
  type?: MediaFilters['type']
  sortProp: MediaSortableProp
  sortDesc: boolean
  blurNsfw: boolean
  hideNames: boolean
  pageSize: number
  density: GalleryDensity
  /** "Hide from screen sharing" is on (Ctrl+Shift+B). Off keeps the mode for the next time. */
  shareGuard: boolean
  shareGuardMode: ShareGuardMode
}

export const FALLBACK_GALLERY_DEFAULTS: GalleryDefaults = {
  sfw: undefined,
  type: undefined,
  sortProp: 'createdAt',
  sortDesc: true,
  blurNsfw: true,
  hideNames: false,
  pageSize: 60,
  density: 'comfortable',
  shareGuard: false,
  shareGuardMode: 'nsfw'
}

export function loadGalleryDefaults(): GalleryDefaults {
  try {
    const raw = window.localStorage.getItem(GALLERY_DEFAULTS_STORAGE_KEY)
    if (!raw) return FALLBACK_GALLERY_DEFAULTS
    const stored = JSON.parse(raw) as GalleryDefaults
    // Saved before the type filter took several types: a single one.
    return { ...FALLBACK_GALLERY_DEFAULTS, ...stored, type: normalizeTypes(stored.type) }
  } catch {
    return FALLBACK_GALLERY_DEFAULTS
  }
}

export function saveGalleryDefaults(defaults: GalleryDefaults): void {
  window.localStorage.setItem(GALLERY_DEFAULTS_STORAGE_KEY, JSON.stringify(defaults))
}

/**
 * While "Hide from screen sharing" covers only NSFW shown large, the grid
 * must not show it either: it stays blurred (blur setting or not) and hover
 * no longer lifts the blur (`html[data-share-guard]`, set by ShareGuard).
 * The whole-app mode hides the window anyway, so it changes nothing here.
 */
export function shareGuardLocksBlur(defaults: GalleryDefaults): boolean {
  return defaults.shareGuard && defaults.shareGuardMode === 'nsfw'
}

/** The blur the grid applies, as opposed to the stored "Blur NSFW" setting. */
export function effectiveBlurNsfw(defaults: GalleryDefaults): boolean {
  return defaults.blurNsfw || shareGuardLocksBlur(defaults)
}

/** Whether the window must be kept out of screen captures right now. */
export function shouldProtect(armed: boolean, mode: ShareGuardMode, nsfwCount: number): boolean {
  return armed && (mode === 'all' || nsfwCount > 0)
}
