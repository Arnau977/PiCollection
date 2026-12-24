import { useEffect, useLayoutEffect, useState } from 'react'
import { useGalleryDefaults } from '../../hooks/useGalleryDefaults'
import { shareGuardLocksBlur, shouldProtect } from '../../utils/gallerySettings'
import { useNsfwOnScreenCount } from './nsfwOnScreen'
import './ShareGuard.css'

function useHtmlFlag(name: string, on: boolean): void {
  // Layout effect: applied before the browser paints the frame that needs it.
  useLayoutEffect(() => {
    if (!on) return
    document.documentElement.setAttribute(name, '')
    return (): void => document.documentElement.removeAttribute(name)
  }, [name, on])
}

/**
 * "Hide from screen sharing": tells main when to exclude the window from
 * captures. Marks `<html>` with:
 * - `data-share-guard` while it covers NSFW only, so the grid's hover stops
 *   lifting the blur (see Gallery.css);
 * - `data-share-guard-pending` from the moment protection is needed until
 *   main has applied it, so the page stays hidden (ShareGuard.css) instead of
 *   letting a frame of the NSFW media reach the share. Mounted once.
 */
export function ShareGuard(): null {
  const { defaults } = useGalleryDefaults()
  const nsfwCount = useNsfwOnScreenCount()
  const protect = shouldProtect(defaults.shareGuard, defaults.shareGuardMode, nsfwCount)
  const [applied, setApplied] = useState(false)

  useEffect(() => {
    let current = true
    if (!protect) setApplied(false)
    void window.api.system.setContentProtection(protect).then((result) => {
      if (!current || !protect) return
      // A failure (e.g. Windows before 2004) can't be fixed by waiting:
      // show the page rather than leave the app blank.
      if (!result.success) console.warn('Could not hide the window from screen captures')
      setApplied(true)
    })
    return (): void => {
      current = false
    }
  }, [protect])

  useHtmlFlag('data-share-guard', shareGuardLocksBlur(defaults))
  useHtmlFlag('data-share-guard-pending', protect && !applied)

  return null
}
