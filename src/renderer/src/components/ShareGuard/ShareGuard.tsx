import { useEffect } from 'react'
import { useGalleryDefaults } from '../../hooks/useGalleryDefaults'
import type { ShareGuardMode } from '../../utils/gallerySettings'
import { useNsfwOnScreenCount } from './nsfwOnScreen'

/** Whether the window must be kept out of screen captures right now. */
export function shouldProtect(armed: boolean, mode: ShareGuardMode, nsfwCount: number): boolean {
  return armed && (mode === 'all' || nsfwCount > 0)
}

/**
 * "Hide from screen sharing": tells main when to exclude the window from
 * captures, and marks `<html data-share-guard>` while armed so the grid's
 * hover stops lifting the NSFW blur (see Gallery.css). Mounted once.
 */
export function ShareGuard(): null {
  const { defaults } = useGalleryDefaults()
  const nsfwCount = useNsfwOnScreenCount()
  const armed = defaults.shareGuard
  const protect = shouldProtect(armed, defaults.shareGuardMode, nsfwCount)

  useEffect(() => {
    void window.api.system.setContentProtection(protect)
  }, [protect])

  useEffect(() => {
    if (!armed) return
    document.documentElement.setAttribute('data-share-guard', '')
    return (): void => document.documentElement.removeAttribute('data-share-guard')
  }, [armed])

  return null
}
