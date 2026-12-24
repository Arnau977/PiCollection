import { useEffect, useRef } from 'react'

export interface Shortcut {
  /** `KeyboardEvent.key`, case-insensitive: 's', 'b', 'ArrowLeft'... */
  key: string
  /** Ctrl on Windows/Linux, Cmd on macOS. */
  ctrl?: boolean
  shift?: boolean
  alt?: boolean
}

export const SHORTCUTS = {
  save: { key: 's', ctrl: true },
  edit: { key: 'e' },
  suggestLocally: { key: 'a', ctrl: true, shift: true },
  previous: { key: 'ArrowLeft', alt: true },
  next: { key: 'ArrowRight', alt: true },
  toggleBlur: { key: 'b', ctrl: true },
  toggleShareGuard: { key: 'b', ctrl: true, shift: true },
  saveAndResolve: { key: 's', ctrl: true, shift: true },
  leaveEdit: { key: 'Escape' },
  findTag: { key: 'f', ctrl: true },
  selectAll: { key: 'a', ctrl: true },
  clearSelection: { key: 'Escape' }
} satisfies Record<string, Shortcut>

const TEXT_INPUT_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT'])

/** Whether a key event lands in a text field (where plain-key shortcuts must not fire). */
export function isTypingTarget(target: EventTarget | null): target is HTMLElement {
  const element = target as HTMLElement | null
  return Boolean(element && (TEXT_INPUT_TAGS.has(element.tagName) || element.isContentEditable))
}

const KEY_LABELS: Record<string, string> = { ArrowLeft: '←', ArrowRight: '→', Escape: 'Esc' }

function matches(e: KeyboardEvent, shortcut: Shortcut): boolean {
  return (
    e.key.toLowerCase() === shortcut.key.toLowerCase() &&
    Boolean(shortcut.ctrl) === (e.ctrlKey || e.metaKey) &&
    Boolean(shortcut.shift) === e.shiftKey &&
    Boolean(shortcut.alt) === e.altKey
  )
}

/** "Ctrl+Shift+A" - for tooltips. */
export function formatShortcut(shortcut: Shortcut): string {
  const key = KEY_LABELS[shortcut.key] ?? shortcut.key.toUpperCase()
  return [shortcut.ctrl && 'Ctrl', shortcut.shift && 'Shift', shortcut.alt && 'Alt', key]
    .filter(Boolean)
    .join('+')
}

/** The `aria-keyshortcuts` value ("Control+Shift+A"). */
export function ariaShortcut(shortcut: Shortcut): string {
  const key = shortcut.key.length === 1 ? shortcut.key.toUpperCase() : shortcut.key
  return [shortcut.ctrl && 'Control', shortcut.shift && 'Shift', shortcut.alt && 'Alt', key]
    .filter(Boolean)
    .join('+')
}

/**
 * Runs `handler` on `shortcut` anywhere in the window. A plain-key shortcut
 * (no Ctrl/Alt) is ignored while typing in a field - except that a plain
 * Escape there leaves the field, so a second Escape reaches the shortcut
 * (typing a tag and pressing Esc twice exits) - and every shortcut is
 * ignored while a modal dialog (confirm, lightbox, compare) is open - those
 * own the keyboard. `evenInModal` lifts that last rule for a shortcut that
 * must work over anything (hiding from screen sharing over the Lightbox).
 */
export function useShortcut(
  shortcut: Shortcut,
  handler: () => void,
  enabled = true,
  { evenInModal = false }: { evenInModal?: boolean } = {}
): void {
  const handlerRef = useRef(handler)
  handlerRef.current = handler
  const { key, ctrl, shift, alt } = shortcut

  useEffect(() => {
    if (!enabled) return
    function handleKeyDown(e: KeyboardEvent): void {
      if (e.repeat || !matches(e, { key, ctrl, shift, alt })) return
      const target = e.target
      if (isTypingTarget(target) && !ctrl && !alt) {
        if (e.key === 'Escape') target.blur()
        return
      }
      if (!evenInModal && document.querySelector('[aria-modal="true"]')) return
      e.preventDefault()
      handlerRef.current()
    }
    document.addEventListener('keydown', handleKeyDown)
    return (): void => document.removeEventListener('keydown', handleKeyDown)
  }, [enabled, evenInModal, key, ctrl, shift, alt])
}
