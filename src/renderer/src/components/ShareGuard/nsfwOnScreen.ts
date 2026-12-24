import { useEffect, useSyncExternalStore } from 'react'

// How many views are showing an NSFW media large right now (detail page,
// Lightbox, edit form preview, compare, hover preview). A count, not a flag:
// two can be open at once, and closing one must not lift the protection.
let count = 0
const listeners = new Set<() => void>()

function change(delta: number): void {
  count += delta
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return (): void => {
    listeners.delete(listener)
  }
}

/** Marks the calling view as showing an NSFW media large while `active`. */
export function useNsfwOnScreen(active: boolean): void {
  useEffect(() => {
    if (!active) return
    change(1)
    return (): void => change(-1)
  }, [active])
}

export function useNsfwOnScreenCount(): number {
  return useSyncExternalStore(subscribe, () => count)
}
