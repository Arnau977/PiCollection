import { useState } from 'react'
import { createPortal } from 'react-dom'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Home, Images, Inbox, Database, HardDrive, Settings, ScreenShareOff } from 'lucide-react'
import { PATH } from '@renderer/app.routes.const'
// The same mark the app icons are generated from (scripts/generate-icons.mjs).
import logoUrl from '../../../../../resources/logo.svg?url'
import { useAppUpdater } from '../../hooks/useAppUpdater'
import { useBackupToast } from '../../hooks/useBackupToast'
import { useAutoImportToast } from '../../hooks/useAutoImportToast'
import { useEntityCacheSync } from '../../hooks/useEntityLists'
import { useGalleryDefaults } from '../../hooks/useGalleryDefaults'
import { SHORTCUTS, formatShortcut, useShortcut } from '../../hooks/useShortcut'
import { Toast } from '../Toast/Toast'
import { NotificationBell } from '../NotificationTray/NotificationBell'
import './AppHeader.css'

function navLinkClassName({ isActive }: { isActive: boolean }): string {
  return isActive ? 'app-sidebar-link active' : 'app-sidebar-link'
}

function withExtraActive(extraActive: boolean) {
  return ({ isActive }: { isActive: boolean }): string =>
    isActive || extraActive ? 'app-sidebar-link active' : 'app-sidebar-link'
}

// A media detail page (/media/:id) isn't nested under /gallery or /pending
// in the route tree, so it never matches either NavLink by path alone -
// highlight whichever one it was actually opened from instead, using the
// `pendingQueue` flag MediaPage's own navigation already carries in
// location.state (see MediaPage.tsx's goToMedia/pendingQueue).
const MEDIA_DETAIL_PATTERN = /^\/media\/(?!add$)/

export function AppHeader(): JSX.Element {
  const { t } = useTranslation()
  const { status, appVersion } = useAppUpdater()
  const location = useLocation()
  const navigate = useNavigate()
  useEntityCacheSync()

  // Ctrl+B works on every page (Home, detail, Pending also blur NSFW); the
  // toast confirms it where there's no toolbar button showing the state.
  const { defaults, setDefaults } = useGalleryDefaults()
  const [blurToast, setBlurToast] = useState<string | null>(null)
  useShortcut(SHORTCUTS.toggleBlur, () => {
    const blurNsfw = !defaults.blurNsfw
    setDefaults({ ...defaults, blurNsfw })
    setBlurToast(t(blurNsfw ? 'gallery.blurOn' : 'gallery.blurOff'))
  })
  // Same toast for Ctrl+Shift+B; the sidebar row below shows the state while on.
  const toggleShareGuard = (): void => {
    const shareGuard = !defaults.shareGuard
    setDefaults({ ...defaults, shareGuard })
    setBlurToast(t(shareGuard ? 'gallery.shareGuardOn' : 'gallery.shareGuardOff'))
  }
  // Over modals too: the Lightbox or compare view is where it's needed most.
  useShortcut(SHORTCUTS.toggleShareGuard, toggleShareGuard, true, { evenInModal: true })
  const shareGuardStopLabel = t('nav.shareGuardStop', {
    keys: formatShortcut(SHORTCUTS.toggleShareGuard)
  })

  // The badge stays up for as long as an update is pending, but the toast is
  // a one-time nudge - once dismissed (by the user, or by its own auto-hide
  // timer), it shouldn't come back just because a later background check
  // re-confirms the same update is still available.
  const [updateToastDismissed, setUpdateToastDismissed] = useState(false)
  const showUpdateToast = status.state === 'available' && !updateToastDismissed
  const backupToast = useBackupToast()
  const autoImportToast = useAutoImportToast()

  const isMediaDetail = MEDIA_DETAIL_PATTERN.test(location.pathname)
  const fromPendingQueue = Boolean(
    (location.state as { pendingQueue?: boolean } | null)?.pendingQueue
  )

  return (
    <aside className="app-sidebar">
      <NavLink to={PATH.HOME} className="app-brand" end>
        <img className="app-brand-mark" src={logoUrl} alt="" width={28} height={28} />
        <span className="app-brand-name">
          <span className="app-brand-text">PiCollection</span>
          {appVersion && <span className="app-brand-version">v{appVersion}</span>}
        </span>
      </NavLink>

      <nav className="app-sidebar-nav">
        <NavLink to={PATH.HOME} className={navLinkClassName} end title={t('nav.home')}>
          <Home size={19} aria-hidden="true" />
          <span className="app-sidebar-label">{t('nav.home')}</span>
        </NavLink>
        <NavLink
          to={PATH.GALLERY}
          className={withExtraActive(isMediaDetail && !fromPendingQueue)}
          title={t('nav.gallery')}
        >
          <Images size={19} aria-hidden="true" />
          <span className="app-sidebar-label">{t('nav.gallery')}</span>
        </NavLink>
        <NavLink
          to={PATH.PENDING}
          className={withExtraActive(isMediaDetail && fromPendingQueue)}
          title={t('nav.pending')}
        >
          <Inbox size={19} aria-hidden="true" />
          <span className="app-sidebar-label">{t('nav.pending')}</span>
        </NavLink>
        <NavLink to={PATH.MANAGE} className={navLinkClassName} title={t('nav.manage')}>
          <Database size={19} aria-hidden="true" />
          <span className="app-sidebar-label">{t('nav.manage')}</span>
        </NavLink>
        <NavLink to={PATH.STORAGE} className={navLinkClassName} title={t('nav.storage')}>
          <HardDrive size={19} aria-hidden="true" />
          <span className="app-sidebar-label">{t('nav.storage')}</span>
        </NavLink>
        <NavLink to={PATH.SETTINGS} className={navLinkClassName} title={t('nav.settings')}>
          <span className="app-sidebar-icon-wrap">
            <Settings size={19} aria-hidden="true" />
          </span>
          <span className="app-sidebar-label">{t('nav.settings')}</span>
        </NavLink>
      </nav>

      {/* While on, a sidebar row says so and turns it off (above the bell). */}
      {defaults.shareGuard && (
        <button
          type="button"
          className="app-sidebar-link share-guard-indicator"
          aria-pressed="true"
          aria-label={shareGuardStopLabel}
          title={shareGuardStopLabel}
          onClick={toggleShareGuard}
        >
          <ScreenShareOff size={19} aria-hidden="true" className="share-guard-indicator-icon" />
          <span className="app-sidebar-label" aria-hidden="true">
            {t('nav.shareGuardIndicator')}
          </span>
        </button>
      )}
      <NotificationBell />

      {status.state === 'available' &&
        showUpdateToast &&
        // Portaled to <body>: .app-sidebar's backdrop-filter makes it a
        // containing block for `position: fixed` descendants, which would
        // pin the toast to the sidebar's own box instead of the viewport.
        createPortal(
          <Toast
            message={t('settings.updateAvailable', { version: status.version })}
            actionLabel={t('settings.updateToastView')}
            onAction={() => {
              setUpdateToastDismissed(true)
              navigate(PATH.SETTINGS, { state: { settingsTab: 'advanced' } })
            }}
            onDismiss={() => setUpdateToastDismissed(true)}
          />,
          document.body
        )}
      {/* Waits for the update toast instead of stacking on top of it. */}
      {backupToast.toast &&
        !showUpdateToast &&
        createPortal(
          backupToast.toast === 'success' ? (
            <Toast
              message={t('settings.autoBackupToastDone')}
              actionLabel={t('settings.autoBackupToastOpenFolder')}
              onAction={() => {
                backupToast.dismiss()
                window.api.autoBackup.openFolder()
              }}
              onDismiss={backupToast.dismiss}
            />
          ) : (
            <Toast
              variant="error"
              message={t('settings.autoBackupToastFailed')}
              actionLabel={t('settings.updateToastView')}
              onAction={() => {
                backupToast.dismiss()
                navigate(PATH.SETTINGS, { state: { settingsTab: 'data' } })
              }}
              onDismiss={backupToast.dismiss}
            />
          ),
          document.body
        )}
      {/* Like the backup toast: waits instead of stacking. */}
      {autoImportToast.count !== null &&
        !showUpdateToast &&
        !backupToast.toast &&
        createPortal(
          <Toast
            key={autoImportToast.count}
            message={t('notifications.autoImportToast', { count: autoImportToast.count })}
            actionLabel={t('notifications.actionGo')}
            onAction={() => {
              autoImportToast.dismiss()
              navigate(PATH.PENDING)
            }}
            onDismiss={autoImportToast.dismiss}
          />,
          document.body
        )}
      {blurToast &&
        createPortal(
          <Toast
            key={blurToast}
            message={blurToast}
            durationMs={2500}
            onDismiss={() => setBlurToast(null)}
          />,
          document.body
        )}
    </aside>
  )
}
