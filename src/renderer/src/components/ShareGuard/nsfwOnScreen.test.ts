// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useNsfwOnScreen, useNsfwOnScreenCount } from './nsfwOnScreen'

describe('nsfwOnScreen', () => {
  it('counts the views showing an NSFW media, following each one as it changes', () => {
    const count = renderHook(() => useNsfwOnScreenCount())
    const first = renderHook(({ active }) => useNsfwOnScreen(active), {
      initialProps: { active: true }
    })
    const second = renderHook(({ active }) => useNsfwOnScreen(active), {
      initialProps: { active: true }
    })
    expect(count.result.current).toBe(2)

    first.unmount()
    count.rerender()
    expect(count.result.current).toBe(1)

    second.rerender({ active: false })
    count.rerender()
    expect(count.result.current).toBe(0)
  })
})
