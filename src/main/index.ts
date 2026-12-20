import { electronApp, is, optimizer } from '@electron-toolkit/utils'
import { app, BrowserWindow, dialog, shell } from 'electron'
import { join } from 'path'
import icon from '../../resources/icon.png?asset'
import iconIco from '../../resources/icon.ico?asset'
import { initDb } from './database/connection'
import { resolveElectronDbPath, resolveBackupsDir } from './database/electronDbPath'
import { runMigrations } from './database/migrations/migrator'
import {
  hasPendingMigrations,
  pruneSnapshots,
  snapshotDatabase
} from './database/migrations/preMigrationBackup'
import { backfillMediaHashes } from './services/mediaHashBackfill'
import { analyzeNewFiles } from './services/autoTags.service'
import { readNewFileSizes } from './services/fileSizes.service'
import { onAppStateChanged } from './events/appStateEvents'
import { registerMediaProtocolHandler, registerMediaProtocolScheme } from './media-protocol'
import { registerIpcHandlers } from './ipc/registerIpcHandlers'
import { createWindowStateKeeper } from './window/windowState'
import { MIN_WIDTH, MIN_HEIGHT } from './window/windowBounds'
import {
  hasOwnTitleBar,
  TITLE_BAR_COLOR,
  TITLE_BAR_HEIGHT,
  TITLE_BAR_SYMBOL_COLOR
} from '@shared/titleBar'
import { checkForUpdates, initAutoUpdater, setUpdaterWindow } from './updater/autoUpdater'
import { setWd14RuntimeWindow } from './ipc/wd14Runtime.handlers'
import { setEntityEventsWindow } from './events/entityEvents'
import { flushLogBuffer, logError, logInfo } from './logging/logger'
import { readExtensionBridgeSettings } from './services/extensionBridgeSettings'
import { startExtensionBridgeServer } from './services/extensionBridge.server'
import { setTrayWindow, syncAppTray } from './window/tray'
import { isHiddenLaunch } from './window/autoStart'
import { setAutoBackupEventsWindow } from './events/autoBackupEvents'
import { startAutoBackupScheduler, stopAutoBackupScheduler } from './services/autoBackup.service'
import {
  startNotifications,
  stopNotifications
} from './services/notifications/notifications.service'
import { setNotificationEventsWindow } from './events/notificationEvents'
import { setAutoImportEventsWindow } from './events/autoImportEvents'
import {
  startSourceFolderWatcher,
  stopSourceFolderWatcher
} from './services/sourceFolderWatcher/sourceFolderWatcher'

// Two instances writing to the same SQLite file (and racing each other's
// windowState/settings writes) would corrupt state with no user-visible
// benefit - bail out before touching anything else if another instance
// already holds the lock.
if (!app.requestSingleInstanceLock()) {
  app.quit()
  process.exit(0)
}

registerMediaProtocolScheme()

// Node's default behavior for an uncaught exception is to print and terminate
// the process. Registering a handler at all suppresses that default, so this
// handler restores it after logging - it exists to capture the crash on the
// way out, not to keep the app limping along in a possibly-corrupted state
// (e.g. a half-open DB handle or half-initialized window).
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception', err)
  logError('process', 'Uncaught exception', err)
  flushLogBuffer()
  dialog.showErrorBox(
    'Unexpected error',
    'PiCollection hit an unrecoverable error and needs to close.\n\n' +
      (err instanceof Error ? err.message : String(err))
  )
  app.exit(1)
})

// Unlike an uncaught exception, Node does not treat an unhandled rejection as
// fatal by default, and nothing in this app currently relies on that being
// fatal for correctness - so this stays log-only, matching pre-existing
// behavior. It must not silently suppress anything beyond logging.
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection', reason)
  logError('process', 'Unhandled rejection', reason)
})

/**
 * Thrown by `setupDatabase()` when the pre-migration safety snapshot itself
 * fails (disk full, permissions, antivirus lock) - as opposed to a failure
 * in the migrations that snapshot exists to protect against. Kept as a
 * distinct type (not just a distinct message) so the top-level error dialog
 * can tell the two apart and avoid pointing the user at a backup folder that,
 * in this case, was never populated.
 */
class SnapshotFailedError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'SnapshotFailedError'
  }
}

/** Give the window a moment to finish loading before an update check starts competing for bandwidth. */
const STARTUP_UPDATE_CHECK_DELAY_MS = 5000
/** Also re-check periodically for sessions left running across days, not just at launch. */
const DAILY_UPDATE_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000

const APP_VERSION: string = require('../../package.json').version

// Declared at module scope, assigned late in the whenReady handler: the
// `before-quit` handler that clears it is registered before that assignment
// runs, and at least one path (a database-initialization failure calling
// app.quit()) fires `before-quit` while the timer has never been created.
let dailyUpdateCheckTimer: NodeJS.Timeout | undefined

// Set on the way to any real quit path (before-quit) so the window's own
// `close` handler can tell "the app is quitting" apart from "the user just
// clicked the window's close button" - only the latter should be intercepted
// for background mode.
let isQuitting = false

function createWindow(): BrowserWindow {
  const windowState = createWindowStateKeeper()

  const mainWindow = new BrowserWindow({
    x: windowState.state.x,
    y: windowState.state.y,
    width: windowState.state.width,
    height: windowState.state.height,
    minWidth: MIN_WIDTH,
    minHeight: MIN_HEIGHT,
    show: false,
    title: `PiCollection${is.dev ? ' (Dev)' : ''} - ${APP_VERSION}`,
    // Windows: an installed build takes it from its .exe already, but under
    // `npm run dev` the .exe is Electron's own, so the title bar and taskbar
    // showed its atom. The .ico carries every size Windows picks from.
    // macOS uses the app bundle's icon.
    ...(process.platform === 'linux'
      ? { icon }
      : process.platform === 'win32'
        ? { icon: iconIco }
        : {}),
    // Windows: no native title bar (it repeated the sidebar's logo and name);
    // the renderer draws a drag strip (TitleBar) and the system's own caption
    // buttons stay over it, Snap Layouts included. macOS and Linux keep theirs.
    ...(hasOwnTitleBar(process.platform)
      ? {
          titleBarStyle: 'hidden' as const,
          titleBarOverlay: {
            color: TITLE_BAR_COLOR,
            symbolColor: TITLE_BAR_SYMBOL_COLOR,
            height: TITLE_BAR_HEIGHT
          }
        }
      : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  // No menu bar: Electron's default one (File/Edit/View...) only showed up on
  // Alt and offers nothing the app needs. A no-op on macOS, whose menu is app-wide.
  mainWindow.removeMenu()

  windowState.register(mainWindow)
  setUpdaterWindow(mainWindow)
  setEntityEventsWindow(mainWindow)
  setWd14RuntimeWindow(mainWindow)
  setAutoBackupEventsWindow(mainWindow)
  setNotificationEventsWindow(mainWindow)
  setAutoImportEventsWindow(mainWindow)

  mainWindow.on('close', (event) => {
    if (!isQuitting && readExtensionBridgeSettings().backgroundModeEnabled) {
      event.preventDefault()
      mainWindow.hide()
      syncAppTray(true)
    }
  })

  // A launch at sign-in (see autoStart.ts) starts hidden in the tray - the
  // tray is created even with background mode off, since it's the only way
  // to open the window in that case.
  mainWindow.on('ready-to-show', () => {
    if (isHiddenLaunch()) {
      syncAppTray(true)
    } else {
      mainWindow.show()
    }
  })

  // External links (social links, "View source" on a suggested match, etc.)
  // open in the user's default OS browser instead of a new Electron window -
  // there's no in-app use for a second window today.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  // HMR for renderer base on electron-vite cli.
  // Load the remote URL for development or the local html file for production.
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  // The window title (with the version) is set once above. Chromium re-applies
  // the page's <title> on some navigations (e.g. a history back/forward),
  // which would silently drop the version - keep ours instead.
  mainWindow.on('page-title-updated', (event) => event.preventDefault())

  return mainWindow
}

const setupDatabase = async (): Promise<void> => {
  const dbPath = resolveElectronDbPath()
  const db = initDb(dbPath, { verboseLogging: !app.isPackaged })

  try {
    if (await hasPendingMigrations(db)) {
      const backupsDir = resolveBackupsDir()
      await snapshotDatabase(dbPath, backupsDir)
      await pruneSnapshots(backupsDir)
      logInfo('lifecycle', 'Pre-migration snapshot created', { backupsDir })
    }
  } catch (err) {
    logError('lifecycle', 'Pre-migration snapshot failed', err)
    // Don't fall through to running migrations without a backup in place -
    // that would defeat the whole point of snapshotting first. Thrown as a
    // distinct error type so the top-level dialog below can tell this
    // apart from a genuine migration failure and avoid claiming a snapshot
    // exists when it never got created. Wrapping hasPendingMigrations too
    // (not just the snapshot/prune calls) means any failure in deciding
    // whether to snapshot also gets this accurate error, not the generic
    // "database could not initialize" one.
    throw new SnapshotFailedError(
      'Could not create a safety backup before updating the database, so the update was ' +
        'stopped before making any changes. Your data is untouched.'
    )
  }

  await runMigrations(db)
  console.info('Database ready')
  logInfo('lifecycle', 'Database ready')
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(async () => {
  logInfo('lifecycle', 'App ready')

  // Set app user model id for windows
  electronApp.setAppUserModelId('com.arnau977.picollection')
  app.setName('PiCollection')

  // Default open or close DevTools by F12 in development
  // and ignore CommandOrControl + R in production.
  // see https://github.com/alex8088/electron-toolkit/tree/master/packages/utils
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  app.on('second-instance', () => {
    const [mainWindow] = BrowserWindow.getAllWindows()
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.show()
    mainWindow.focus()
  })

  app.on('before-quit', () => {
    isQuitting = true
    // flushLogBuffer first: it is the call that must never be skipped (on the
    // DB-failure quit path it carries the diagnostic for the crash currently
    // happening). Clearing an unref'd interval during shutdown is comparatively
    // unimportant, and the timer may not exist yet on that same path.
    flushLogBuffer()
    if (dailyUpdateCheckTimer) clearInterval(dailyUpdateCheckTimer)
    stopAutoBackupScheduler()
    stopNotifications()
    stopSourceFolderWatcher()
  })

  try {
    await setupDatabase()
  } catch (err) {
    console.error('Failed to initialize database', err)
    logError('lifecycle', 'Failed to initialize database', err)
    const detail = err instanceof Error ? err.message : String(err)
    // A snapshot failure gets its own wording: the boilerplate below claims a
    // pre-update snapshot may be sitting in the backups folder, which is
    // false in exactly this case - the snapshot is the thing that failed.
    const message =
      err instanceof SnapshotFailedError
        ? `PiCollection could not initialize its local database and cannot continue.\n\n${detail}`
        : 'PiCollection could not initialize its local database and cannot continue.\n\n' +
          'If this happened right after an update, a snapshot of your database from just ' +
          'before the update may be available in:\n' +
          resolveBackupsDir() +
          '\n\n' +
          detail
    dialog.showErrorBox('Database error', message)
    app.quit()
    return
  }

  registerMediaProtocolHandler()
  registerIpcHandlers()
  const mainWindow = createWindow()
  setTrayWindow(mainWindow)
  logInfo('lifecycle', 'Main window created')

  if (readExtensionBridgeSettings().enabled) {
    startExtensionBridgeServer().catch((err) => {
      console.error('Failed to start extension bridge server', err)
      logError('lifecycle', 'Failed to start extension bridge server', err)
    })
  }

  // Fire-and-forget: fills in hash/phash for media added before duplicate
  // detection existed, without delaying the window from showing.
  // Same for automatic tags: reads size/transparency of pictures not read
  // yet - now, and after any media change (a new or replaced file) - and
  // for each file's weight on disk (sorting by size).
  void analyzeNewFiles()
  void readNewFileSizes()
  onAppStateChanged((change) => {
    if (change !== 'media') return
    void analyzeNewFiles()
    void readNewFileSizes()
  })
  backfillMediaHashes().catch((err) => {
    console.error('Media hash backfill failed', err)
    logError('lifecycle', 'Media hash backfill failed', err)
  })

  // Checks are cheap no-ops unless automatic backups are on and one is due.
  startAutoBackupScheduler()
  startNotifications()
  startSourceFolderWatcher()

  initAutoUpdater(mainWindow)
  // A quiet startup check - the renderer surfaces the result and lets the
  // user decide whether to download, it never installs anything on its own.
  setTimeout(() => {
    checkForUpdates().catch((err) => console.info('Startup update check skipped:', err.message))
  }, STARTUP_UPDATE_CHECK_DELAY_MS)

  // Catches updates published while the app stays open across multiple days -
  // the startup check alone only covers the moment of launch.
  dailyUpdateCheckTimer = setInterval(() => {
    checkForUpdates().catch((err) => console.info('Daily update check skipped:', err.message))
  }, DAILY_UPDATE_CHECK_INTERVAL_MS)
  dailyUpdateCheckTimer.unref()

  app.on('activate', function () {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open. But a
    // window can also already exist and simply be hidden (background mode's
    // close interception), in which case it needs to be shown, not skipped.
    const [mainWindow] = BrowserWindow.getAllWindows()
    if (!mainWindow) {
      createWindow()
    } else {
      mainWindow.show()
    }
  })
})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// In this file you can include the rest of your app"s specific main process
// code. You can also put them in separate files and require them here.
