// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render } from '@testing-library/react'
import { setGalleryDefaults } from '../../hooks/useGalleryDefaults'
import { FALLBACK_GALLERY_DEFAULTS, shouldProtect } from '../../utils/gallerySettings'
import { useNsfwOnScreen } from './nsfwOnScreen'
import { ShareGuard } from './ShareGuard'

const setContentProtection = vi.fn()

beforeEach(() => {
  window.localStorage.clear()
  setContentProtection.mockReset().mockResolvedValue({ success: true, data: undefined })
  Object.defineProperty(window, 'api', {
    configurable: true,
    value: { system: { setContentProtection } }
  })
})

function NsfwView(): null {
  useNsfwOnScreen(true)
  return null
}

describe('shouldProtect', () => {
  it('protects always in whole-app mode, and only with NSFW on screen in the NSFW mode', () => {
    expect(shouldProtect(false, 'all', 3)).toBe(false)
    expect(shouldProtect(true, 'all', 0)).toBe(true)
    expect(shouldProtect(true, 'nsfw', 0)).toBe(false)
    expect(shouldProtect(true, 'nsfw', 1)).toBe(true)
  })
})

describe('ShareGuard', () => {
  it('protects the window while an NSFW view is mounted, and marks the page while armed', () => {
    setGalleryDefaults({ ...FALLBACK_GALLERY_DEFAULTS, shareGuard: true, shareGuardMode: 'nsfw' })
    const { rerender } = render(
      <>
        <ShareGuard />
        <NsfwView />
      </>
    )
    expect(setContentProtection).toHaveBeenLastCalledWith(true)
    expect(document.documentElement).toHaveAttribute('data-share-guard')

    rerender(<ShareGuard />)
    expect(setContentProtection).toHaveBeenLastCalledWith(false)

    // Already unprotected: disarming changes nothing to send.
    const calls = setContentProtection.mock.calls.length
    act(() => setGalleryDefaults({ ...FALLBACK_GALLERY_DEFAULTS, shareGuard: false }))
    expect(document.documentElement).not.toHaveAttribute('data-share-guard')
    expect(setContentProtection).toHaveBeenCalledTimes(calls)
  })
})
