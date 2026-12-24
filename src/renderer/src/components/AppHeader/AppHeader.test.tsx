// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { loadGalleryDefaults } from '../../utils/gallerySettings'
import { AppHeader } from './AppHeader'
import type { AutoBackupStatus } from '@shared/models'

let emit: (event: unknown) => void = () => {}
let emitBackup: (status: Partial<AutoBackupStatus>) => void = () => {}
let emitAutoImported: (count: number) => void = () => {}

beforeEach(() => {
  emit = () => {}
  Object.defineProperty(window, 'api', {
    value: {
      system: { getAppVersion: vi.fn().mockResolvedValue({ success: true, data: '1.0.0' }) },
      updater: {
        getChannel: vi.fn().mockResolvedValue({ success: true, data: 'stable' }),
        setChannel: vi.fn().mockResolvedValue({ success: true, data: undefined }),
        checkForUpdates: vi.fn().mockResolvedValue({ success: true, data: undefined }),
        downloadUpdate: vi.fn().mockResolvedValue({ success: true, data: undefined }),
        quitAndInstall: vi.fn().mockResolvedValue({ success: true, data: undefined }),
        getStatus: vi.fn().mockResolvedValue({ success: true, data: null }),
        onEvent: vi.fn((listener: (event: unknown) => void) => {
          emit = listener
          return () => {}
        })
      },
      tag: { getAll: vi.fn().mockResolvedValue({ success: true, data: [] }) },
      character: { getAll: vi.fn().mockResolvedValue({ success: true, data: [] }) },
      series: { getAll: vi.fn().mockResolvedValue({ success: true, data: [] }) },
      artist: { getAll: vi.fn().mockResolvedValue({ success: true, data: [] }) },
      entities: { onChanged: vi.fn().mockReturnValue(() => {}) },
      autoImport: {
        onAdded: vi.fn((listener: (count: number) => void) => {
          emitAutoImported = listener
          return () => {}
        })
      },
      notifications: {
        getAll: vi.fn().mockResolvedValue({ success: true, data: [] }),
        snooze: vi.fn(),
        onChanged: vi.fn().mockReturnValue(() => {})
      },
      autoBackup: {
        openFolder: vi.fn().mockResolvedValue({ success: true, data: undefined }),
        onChanged: vi.fn((listener: (status: Partial<AutoBackupStatus>) => void) => {
          emitBackup = listener
          return () => {}
        })
      }
    },
    writable: true,
    configurable: true
  })
})

describe('AppHeader', () => {
  it('toggles NSFW blur with Ctrl+B from any page, confirming it with a toast', () => {
    window.localStorage.clear()
    render(
      <MemoryRouter>
        <AppHeader />
      </MemoryRouter>
    )

    fireEvent.keyDown(document.body, { key: 'b', ctrlKey: true })

    expect(loadGalleryDefaults().blurNsfw).toBe(false)
    expect(screen.getByText('NSFW blur off')).toBeInTheDocument()
  })

  it('turns hiding from screen sharing on with Ctrl+Shift+B, shows it in the sidebar, and turns it off from there', () => {
    window.localStorage.clear()
    render(
      <MemoryRouter>
        <AppHeader />
      </MemoryRouter>
    )
    expect(screen.queryByRole('button', { name: /stop hiding from screen sharing/i })).toBeNull()

    fireEvent.keyDown(document.body, { key: 'B', ctrlKey: true, shiftKey: true })

    expect(loadGalleryDefaults().shareGuard).toBe(true)
    expect(loadGalleryDefaults().blurNsfw).toBe(true)
    expect(screen.getByText('Hidden from screen sharing')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /stop hiding from screen sharing/i }))
    expect(loadGalleryDefaults().shareGuard).toBe(false)
  })

  it('turns hiding from screen sharing on even over a modal such as the full-size view', () => {
    window.localStorage.clear()
    render(
      <MemoryRouter>
        <AppHeader />
        <div role="dialog" aria-modal="true" />
      </MemoryRouter>
    )

    fireEvent.keyDown(document.body, { key: 'B', ctrlKey: true, shiftKey: true })
    expect(loadGalleryDefaults().shareGuard).toBe(true)

    // Other shortcuts still leave the keyboard to the modal.
    fireEvent.keyDown(document.body, { key: 'b', ctrlKey: true })
    expect(loadGalleryDefaults().blurNsfw).toBe(true)
  })

  it('links to the home, gallery, pending, metadata and settings routes', () => {
    render(
      <MemoryRouter>
        <AppHeader />
      </MemoryRouter>
    )

    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'Gallery' })).toHaveAttribute('href', '/gallery')
    expect(screen.getByRole('link', { name: 'Pending' })).toHaveAttribute('href', '/pending')
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings')
    expect(screen.getByRole('link', { name: 'Metadata' })).toHaveAttribute('href', '/manage')
  })

  it('links the brand logo to home and shows the running version beside it', async () => {
    render(
      <MemoryRouter>
        <AppHeader />
      </MemoryRouter>
    )

    const version = await screen.findByText('v1.0.0')
    const brand = screen.getByRole('link', { name: /^PiCollection/ })
    expect(brand).toHaveAttribute('href', '/')
    expect(brand).toContainElement(version)
  })

  it('leaves the update to the notification bell: no dot on Settings', () => {
    const { container } = render(
      <MemoryRouter>
        <AppHeader />
      </MemoryRouter>
    )

    act(() => emit({ type: 'available', version: '2.0.0', highlights: null }))

    expect(container.querySelector('.app-sidebar-badge')).not.toBeInTheDocument()
  })

  it('shows an update toast once, and dismisses it for the rest of the session', () => {
    render(
      <MemoryRouter>
        <AppHeader />
      </MemoryRouter>
    )

    act(() => emit({ type: 'available', version: '2.0.0', highlights: null }))
    expect(screen.getByText('Version 2.0.0 is available.')).toBeInTheDocument()

    act(() => screen.getByRole('button', { name: 'View' }).click())
    expect(screen.queryByText('Version 2.0.0 is available.')).not.toBeInTheDocument()

    // A later background check re-confirming the same update shouldn't bring it back.
    act(() => emit({ type: 'checking' }))
    act(() => emit({ type: 'available', version: '2.0.0', highlights: null }))
    expect(screen.queryByText('Version 2.0.0 is available.')).not.toBeInTheDocument()
  })

  it('highlights Gallery when on a media detail page opened without a pending queue', () => {
    render(
      <MemoryRouter initialEntries={['/media/abc']}>
        <AppHeader />
      </MemoryRouter>
    )

    expect(screen.getByRole('link', { name: 'Gallery' })).toHaveClass('active')
    expect(screen.getByRole('link', { name: 'Pending' })).not.toHaveClass('active')
  })

  it('highlights Pending when on a media detail page opened from the pending queue', () => {
    render(
      <MemoryRouter
        initialEntries={[{ pathname: '/media/abc', state: { pendingQueue: true } }]}
      >
        <AppHeader />
      </MemoryRouter>
    )

    expect(screen.getByRole('link', { name: 'Pending' })).toHaveClass('active')
    expect(screen.getByRole('link', { name: 'Gallery' })).not.toHaveClass('active')
  })

  it('does not highlight Gallery or Pending on the add-media page', () => {
    render(
      <MemoryRouter initialEntries={['/media/add']}>
        <AppHeader />
      </MemoryRouter>
    )

    expect(screen.getByRole('link', { name: 'Gallery' })).not.toHaveClass('active')
    expect(screen.getByRole('link', { name: 'Pending' })).not.toHaveClass('active')
  })
})

describe('AppHeader backup toast', () => {
  function finishRun(status: Partial<AutoBackupStatus>): void {
    act(() => emitBackup({ running: true }))
    act(() => emitBackup({ running: false, lastError: null, lastRunWroteBackup: false, ...status }))
  }

  it('announces a written backup and a failed one, but not a run that wrote nothing', () => {
    render(
      <MemoryRouter>
        <AppHeader />
      </MemoryRouter>
    )

    finishRun({})
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    finishRun({ lastRunWroteBackup: true })
    expect(screen.getByText('Backup saved')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Open folder' }))
    expect(window.api.autoBackup.openFolder).toHaveBeenCalled()

    finishRun({ lastError: 'disk full' })
    expect(screen.getByRole('alert')).toHaveTextContent('The automatic backup failed')
  })
})

describe('AppHeader auto-import toast', () => {
  function Where(): JSX.Element {
    return <p data-testid="where">{useLocation().pathname}</p>
  }

  it('announces auto-imported pictures, and opens Pending', () => {
    render(
      <MemoryRouter>
        <AppHeader />
        <Routes>
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    )

    act(() => emitAutoImported(3))
    expect(screen.getByText('3 pictures added to Pending')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Open Pending' }))
    expect(screen.getByTestId('where')).toHaveTextContent('/pending')
  })
})
