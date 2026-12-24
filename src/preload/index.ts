import { electronAPI } from '@electron-toolkit/preload'
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type {
  WatcherSettings,
  AppAlertKind,
  AppNotification,
  AppNotificationKind,
  ArtistInput,
  ArtistModel,
  AutoBackupConfig,
  AutoBackupStatus,
  AutoStartStatus,
  BackupExportResult,
  BackupImportResult,
  CharacterInput,
  CharacterModel,
  DanbooruCredentials,
  DanbooruCharacterInfo,
  DanbooruTagSuggestion,
  EntitiesChangedEvent,
  ExpandedSelection,
  DiscardedMediaModel,
  DiscardFileInput,
  ExtensionBridgeStatus,
  MediaBatchUpdateAssociationsInput,
  MediaReplaceInput,
  MediaDuplicateCheck,
  AiMetadataDetection,
  MediaDuplicateMatch,
  MediaFilteredResult,
  MediaFilters,
  MediaInput,
  MediaModel,
  MissingFilesCheck,
  PickFolderResult,
  RelinkOneResult,
  RelinkResult,
  SauceNaoLookup,
  SauceNaoQuota,
  SeriesInput,
  SeriesModel,
  SocialLinkInput,
  Sorting,
  SourceFolderApplyResult,
  SourceFolderBrowseResult,
  SourceFolderMigrationPlan,
  StatsSummary,
  StorageOverview,
  TagInput,
  TagModel,
  TagWikiEntry,
  UpdateChannel,
  UpdaterEvent,
  Wd14RuntimeEvent,
  Wd14RuntimeStatus,
  Wd14TagSuggestion,
  AutoTagRuleInput,
  AutoTagStatus,
  FilterListInput,
  FilterListModel
} from '@shared/models'
import { IPC, type ContextMenuItem, type IpcResult } from '@shared/ipc/contracts'

export const api = {
  media: {
    getFiltered: (
      filters: MediaFilters,
      sorting?: Sorting
    ): Promise<IpcResult<MediaFilteredResult>> =>
      ipcRenderer.invoke(IPC.media.getFiltered, { filters, sorting }),
    getOrderedIds: (filters: MediaFilters, sorting?: Sorting): Promise<IpcResult<string[]>> =>
      ipcRenderer.invoke(IPC.media.getOrderedIds, { filters, sorting }),
    getEntityThumbnails: (
      kind: 'artist' | 'tag' | 'character' | 'series',
      ids: string[]
    ): Promise<IpcResult<{ entityId: string; route: string; type: string }[]>> =>
      ipcRenderer.invoke(IPC.media.getEntityThumbnails, { kind, ids }),
    getById: (id: string): Promise<IpcResult<MediaModel | null>> =>
      ipcRenderer.invoke(IPC.media.getById, id),
    create: (input: MediaInput): Promise<IpcResult<MediaModel>> =>
      ipcRenderer.invoke(IPC.media.create, input),
    createMany: (
      inputs: MediaInput[]
    ): Promise<IpcResult<{ created: number; skipped: number; createdIds: string[] }>> =>
      ipcRenderer.invoke(IPC.media.createMany, inputs),
    update: (id: string, input: MediaInput): Promise<IpcResult<MediaModel>> =>
      ipcRenderer.invoke(IPC.media.update, { id, input }),
    batchUpdateAssociations: (input: MediaBatchUpdateAssociationsInput): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(IPC.media.batchUpdateAssociations, input),
    replace: (input: MediaReplaceInput): Promise<IpcResult<MediaModel>> =>
      ipcRenderer.invoke(IPC.media.replace, input),
    clearPendingTagging: (id: string): Promise<IpcResult<MediaModel>> =>
      ipcRenderer.invoke(IPC.media.clearPendingTagging, id),
    delete: (id: string): Promise<IpcResult<void>> => ipcRenderer.invoke(IPC.media.delete, id),
    cacheThumbnail: (route: string, png: Uint8Array): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(IPC.media.cacheThumbnail, { route, png }),
    checkDuplicate: (route: string): Promise<IpcResult<MediaDuplicateCheck>> =>
      ipcRenderer.invoke(IPC.media.checkDuplicate, { route }),
    detectAiMetadata: (route: string): Promise<IpcResult<AiMetadataDetection | null>> =>
      ipcRenderer.invoke(IPC.media.detectAiMetadata, { route }),
    createGifFromVideo: (
      sourceMediaId: string,
      bytes: Uint8Array,
      format: 'gif' | 'webp' = 'gif'
    ): Promise<IpcResult<MediaModel>> =>
      ipcRenderer.invoke(IPC.media.createGifFromVideo, { sourceMediaId, bytes, format }),
    findSimilar: (
      mediaId: string,
      options: { includePending?: boolean } = {}
    ): Promise<IpcResult<MediaDuplicateMatch[]>> =>
      ipcRenderer.invoke(IPC.media.findSimilar, { id: mediaId, ...options })
  },
  artist: {
    getAll: (): Promise<IpcResult<ArtistModel[]>> => ipcRenderer.invoke(IPC.artist.getAll),
    create: (input: ArtistInput): Promise<IpcResult<ArtistModel>> =>
      ipcRenderer.invoke(IPC.artist.create, input),
    update: (id: string, input: ArtistInput): Promise<IpcResult<ArtistModel>> =>
      ipcRenderer.invoke(IPC.artist.update, { id, input }),
    delete: (id: string): Promise<IpcResult<void>> => ipcRenderer.invoke(IPC.artist.delete, id),
    addSocialLink: (
      artistId: string,
      socialLink: SocialLinkInput
    ): Promise<IpcResult<ArtistModel>> =>
      ipcRenderer.invoke(IPC.artist.addSocialLink, { artistId, socialLink }),
    removeSocialLink: (artistId: string, socialLinkId: string): Promise<IpcResult<ArtistModel>> =>
      ipcRenderer.invoke(IPC.artist.removeSocialLink, { artistId, socialLinkId })
  },
  tag: {
    getAll: (): Promise<IpcResult<TagModel[]>> => ipcRenderer.invoke(IPC.tag.getAll),
    create: (input: TagInput): Promise<IpcResult<TagModel>> =>
      ipcRenderer.invoke(IPC.tag.create, input),
    update: (id: string, input: TagInput): Promise<IpcResult<TagModel>> =>
      ipcRenderer.invoke(IPC.tag.update, { id, input }),
    delete: (id: string): Promise<IpcResult<void>> => ipcRenderer.invoke(IPC.tag.delete, id)
  },
  character: {
    getAll: (): Promise<IpcResult<CharacterModel[]>> => ipcRenderer.invoke(IPC.character.getAll),
    create: (input: CharacterInput): Promise<IpcResult<CharacterModel>> =>
      ipcRenderer.invoke(IPC.character.create, input),
    update: (id: string, input: CharacterInput): Promise<IpcResult<CharacterModel>> =>
      ipcRenderer.invoke(IPC.character.update, { id, input }),
    delete: (id: string): Promise<IpcResult<void>> => ipcRenderer.invoke(IPC.character.delete, id)
  },
  series: {
    getAll: (): Promise<IpcResult<SeriesModel[]>> => ipcRenderer.invoke(IPC.series.getAll),
    create: (input: SeriesInput): Promise<IpcResult<SeriesModel>> =>
      ipcRenderer.invoke(IPC.series.create, input),
    update: (id: string, input: SeriesInput): Promise<IpcResult<SeriesModel>> =>
      ipcRenderer.invoke(IPC.series.update, { id, input }),
    delete: (id: string): Promise<IpcResult<void>> => ipcRenderer.invoke(IPC.series.delete, id)
  },
  stats: {
    getSummary: (): Promise<IpcResult<StatsSummary>> => ipcRenderer.invoke(IPC.stats.getSummary),
    getStorage: (): Promise<IpcResult<StorageOverview>> => ipcRenderer.invoke(IPC.stats.getStorage)
  },
  system: {
    showInFolder: (route: string): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(IPC.system.showInFolder, route),
    showPathInFolder: (path: string): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(IPC.system.showPathInFolder, path),
    copyImageToClipboard: (route: string): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(IPC.system.copyImageToClipboard, route),
    copyLocationToClipboard: (route: string): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(IPC.system.copyLocationToClipboard, route),
    showContextMenu: (items: ContextMenuItem[]): Promise<IpcResult<string | null>> =>
      ipcRenderer.invoke(IPC.system.showContextMenu, items),
    getAppVersion: (): Promise<IpcResult<string>> => ipcRenderer.invoke(IPC.system.getAppVersion),
    openThirdPartyNotices: (): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(IPC.system.openThirdPartyNotices),
    restartApp: (): Promise<IpcResult<void>> => ipcRenderer.invoke(IPC.system.restartApp),
    getAutoStart: (): Promise<IpcResult<AutoStartStatus>> =>
      ipcRenderer.invoke(IPC.system.getAutoStart),
    setAutoStart: (enabled: boolean): Promise<IpcResult<AutoStartStatus>> =>
      ipcRenderer.invoke(IPC.system.setAutoStart, enabled),
    setContentProtection: (enabled: boolean): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(IPC.system.setContentProtection, enabled)
  },
  backup: {
    export: (gallerySettings: unknown): Promise<IpcResult<BackupExportResult>> =>
      ipcRenderer.invoke(IPC.backup.export, { gallerySettings }),
    import: (): Promise<IpcResult<BackupImportResult>> => ipcRenderer.invoke(IPC.backup.import)
  },
  autoBackup: {
    getStatus: (): Promise<IpcResult<AutoBackupStatus>> =>
      ipcRenderer.invoke(IPC.autoBackup.getStatus),
    updateConfig: (
      patch: Partial<Omit<AutoBackupConfig, 'folder'>>
    ): Promise<IpcResult<AutoBackupStatus>> =>
      ipcRenderer.invoke(IPC.autoBackup.updateConfig, patch),
    /** Resolves with the unchanged status when the dialog is cancelled. */
    pickFolder: (): Promise<IpcResult<AutoBackupStatus>> =>
      ipcRenderer.invoke(IPC.autoBackup.pickFolder),
    openFolder: (): Promise<IpcResult<void>> => ipcRenderer.invoke(IPC.autoBackup.openFolder),
    runNow: (): Promise<IpcResult<AutoBackupStatus>> => ipcRenderer.invoke(IPC.autoBackup.runNow),
    /** Subscribes to status pushes from scheduled runs; returns an unsubscribe function. */
    onChanged: (listener: (status: AutoBackupStatus) => void): (() => void) => {
      const handler = (_event: IpcRendererEvent, payload: AutoBackupStatus): void =>
        listener(payload)
      ipcRenderer.on(IPC.autoBackup.changed, handler)
      return () => ipcRenderer.removeListener(IPC.autoBackup.changed, handler)
    }
  },
  autoImport: {
    getSettings: (): Promise<IpcResult<WatcherSettings>> =>
      ipcRenderer.invoke(IPC.autoImport.getSettings),
    setEnabled: (enabled: boolean): Promise<IpcResult<WatcherSettings>> =>
      ipcRenderer.invoke(IPC.autoImport.setEnabled, { enabled }),
    /** "N pictures added to Pending" after an auto-import batch; returns an unsubscribe function. */
    onAdded: (listener: (count: number) => void): (() => void) => {
      const handler = (_event: IpcRendererEvent, count: number): void => listener(count)
      ipcRenderer.on(IPC.autoImport.added, handler)
      return () => ipcRenderer.removeListener(IPC.autoImport.added, handler)
    }
  },
  notifications: {
    getAll: (): Promise<IpcResult<AppNotification[]>> =>
      ipcRenderer.invoke(IPC.notifications.getAll),
    snooze: (kind: AppNotificationKind): Promise<IpcResult<AppNotification[]>> =>
      ipcRenderer.invoke(IPC.notifications.snooze, { kind }),
    getAlerts: (): Promise<IpcResult<Record<AppAlertKind, boolean>>> =>
      ipcRenderer.invoke(IPC.notifications.getAlerts),
    setEnabled: (
      kind: AppAlertKind,
      enabled: boolean
    ): Promise<IpcResult<Record<AppAlertKind, boolean>>> =>
      ipcRenderer.invoke(IPC.notifications.setEnabled, { kind, enabled }),
    /** Subscribes to tray pushes; returns an unsubscribe function. */
    onChanged: (listener: (items: AppNotification[]) => void): (() => void) => {
      const handler = (_event: IpcRendererEvent, payload: AppNotification[]): void =>
        listener(payload)
      ipcRenderer.on(IPC.notifications.changed, handler)
      return () => ipcRenderer.removeListener(IPC.notifications.changed, handler)
    }
  },
  maintenance: {
    checkMissingFiles: (): Promise<IpcResult<MissingFilesCheck>> =>
      ipcRenderer.invoke(IPC.maintenance.checkMissingFiles),
    pickFolder: (): Promise<IpcResult<PickFolderResult>> =>
      ipcRenderer.invoke(IPC.maintenance.pickFolder),
    pickFile: (): Promise<IpcResult<PickFolderResult>> =>
      ipcRenderer.invoke(IPC.maintenance.pickFile),
    relinkMissingFiles: (oldRoot: string, newRoot: string): Promise<IpcResult<RelinkResult>> =>
      ipcRenderer.invoke(IPC.maintenance.relinkMissingFiles, { oldRoot, newRoot }),
    relinkOne: (mediaId: string, newRoute: string): Promise<IpcResult<RelinkOneResult>> =>
      ipcRenderer.invoke(IPC.maintenance.relinkOne, { mediaId, newRoute })
  },
  sourceFolder: {
    get: (): Promise<IpcResult<string | null>> => ipcRenderer.invoke(IPC.sourceFolder.get),
    scanMigration: (path: string | null): Promise<IpcResult<SourceFolderMigrationPlan>> =>
      ipcRenderer.invoke(IPC.sourceFolder.scanMigration, { path }),
    applyMigration: (path: string | null): Promise<IpcResult<SourceFolderApplyResult>> =>
      ipcRenderer.invoke(IPC.sourceFolder.applyMigration, { path }),
    browse: (relativePath: string): Promise<IpcResult<SourceFolderBrowseResult>> =>
      ipcRenderer.invoke(IPC.sourceFolder.browse, { relativePath }),
    expandSelection: (selection: {
      files: string[]
      folders: string[]
    }): Promise<IpcResult<ExpandedSelection>> =>
      ipcRenderer.invoke(IPC.sourceFolder.expandSelection, selection)
  },
  discardedMedia: {
    list: (): Promise<IpcResult<DiscardedMediaModel[]>> =>
      ipcRenderer.invoke(IPC.discardedMedia.list),
    discardFile: (input: DiscardFileInput): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(IPC.discardedMedia.discardFile, input),
    trashFiles: (ids: string[]): Promise<IpcResult<{ trashed: number; failed: number }>> =>
      ipcRenderer.invoke(IPC.discardedMedia.trashFiles, ids),
    keepFile: (id: string): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(IPC.discardedMedia.keepFile, id)
  },
  extensionBridge: {
    getStatus: (): Promise<IpcResult<ExtensionBridgeStatus>> =>
      ipcRenderer.invoke(IPC.extensionBridge.getStatus),
    setEnabled: (enabled: boolean): Promise<IpcResult<ExtensionBridgeStatus>> =>
      ipcRenderer.invoke(IPC.extensionBridge.setEnabled, { enabled }),
    setBackgroundMode: (enabled: boolean): Promise<IpcResult<ExtensionBridgeStatus>> =>
      ipcRenderer.invoke(IPC.extensionBridge.setBackgroundMode, { enabled }),
    regenerateToken: (): Promise<IpcResult<ExtensionBridgeStatus>> =>
      ipcRenderer.invoke(IPC.extensionBridge.regenerateToken)
  },
  sauceNao: {
    lookup: (route: string): Promise<IpcResult<SauceNaoLookup>> =>
      ipcRenderer.invoke(IPC.sauceNao.lookup, route),
    lookupImage: (png: Uint8Array): Promise<IpcResult<SauceNaoLookup>> =>
      ipcRenderer.invoke(IPC.sauceNao.lookupImage, png),
    getQuota: (): Promise<IpcResult<SauceNaoQuota>> => ipcRenderer.invoke(IPC.sauceNao.getQuota),
    getApiKey: (): Promise<IpcResult<string | undefined>> =>
      ipcRenderer.invoke(IPC.sauceNao.getApiKey),
    setApiKey: (apiKey: string | undefined): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(IPC.sauceNao.setApiKey, apiKey)
  },
  danbooru: {
    autocompleteTags: (query: string): Promise<IpcResult<DanbooruTagSuggestion[]>> =>
      ipcRenderer.invoke(IPC.danbooru.autocompleteTags, query),
    resolveCharacters: (names: string[]): Promise<IpcResult<DanbooruCharacterInfo[]>> =>
      ipcRenderer.invoke(IPC.danbooru.resolveCharacters, names),
    getCredentials: (): Promise<IpcResult<DanbooruCredentials | undefined>> =>
      ipcRenderer.invoke(IPC.danbooru.getCredentials),
    setCredentials: (credentials: DanbooruCredentials | undefined): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(IPC.danbooru.setCredentials, credentials)
  },
  filterList: {
    getAll: (): Promise<IpcResult<FilterListModel[]>> => ipcRenderer.invoke(IPC.filterList.getAll),
    create: (input: FilterListInput): Promise<IpcResult<FilterListModel>> =>
      ipcRenderer.invoke(IPC.filterList.create, input),
    update: (id: string, input: FilterListInput): Promise<IpcResult<FilterListModel>> =>
      ipcRenderer.invoke(IPC.filterList.update, { id, input }),
    delete: (id: string): Promise<IpcResult<void>> => ipcRenderer.invoke(IPC.filterList.delete, id)
  },
  autoTags: {
    getStatus: (): Promise<IpcResult<AutoTagStatus>> => ipcRenderer.invoke(IPC.autoTags.getStatus),
    setRule: (input: AutoTagRuleInput): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(IPC.autoTags.setRule, input),
    applyDanbooruDefaults: (): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(IPC.autoTags.applyDanbooruDefaults)
  },
  tagWiki: {
    lookup: (tagName: string): Promise<IpcResult<TagWikiEntry | null>> =>
      ipcRenderer.invoke(IPC.tagWiki.lookup, tagName)
  },
  wd14Runtime: {
    getStatus: (): Promise<IpcResult<Wd14RuntimeStatus>> =>
      ipcRenderer.invoke(IPC.wd14Runtime.getStatus),
    install: (): Promise<IpcResult<void>> => ipcRenderer.invoke(IPC.wd14Runtime.install),
    remove: (): Promise<IpcResult<void>> => ipcRenderer.invoke(IPC.wd14Runtime.remove),
    onEvent: (listener: (event: Wd14RuntimeEvent) => void): (() => void) => {
      const handler = (_event: IpcRendererEvent, payload: Wd14RuntimeEvent): void =>
        listener(payload)
      ipcRenderer.on(IPC.wd14Runtime.event, handler)
      return () => ipcRenderer.removeListener(IPC.wd14Runtime.event, handler)
    }
  },
  wd14Tagger: {
    suggestTags: (route: string): Promise<IpcResult<Wd14TagSuggestion[]>> =>
      ipcRenderer.invoke(IPC.wd14Tagger.suggestTags, route),
    suggestTagsForImage: (png: Uint8Array): Promise<IpcResult<Wd14TagSuggestion[]>> =>
      ipcRenderer.invoke(IPC.wd14Tagger.suggestTagsForImage, png)
  },
  logging: {
    getEnabled: (): Promise<IpcResult<boolean>> => ipcRenderer.invoke(IPC.logging.getEnabled),
    setEnabled: (enabled: boolean): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(IPC.logging.setEnabled, enabled),
    openFolder: (): Promise<IpcResult<void>> => ipcRenderer.invoke(IPC.logging.openFolder),
    reportRendererError: (message: string, stack?: string): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(IPC.logging.reportRendererError, { message, stack })
  },
  updater: {
    checkForUpdates: (): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(IPC.updater.checkForUpdates),
    downloadUpdate: (): Promise<IpcResult<void>> => ipcRenderer.invoke(IPC.updater.downloadUpdate),
    quitAndInstall: (): Promise<IpcResult<void>> => ipcRenderer.invoke(IPC.updater.quitAndInstall),
    getChannel: (): Promise<IpcResult<UpdateChannel>> => ipcRenderer.invoke(IPC.updater.getChannel),
    setChannel: (channel: UpdateChannel): Promise<IpcResult<void>> =>
      ipcRenderer.invoke(IPC.updater.setChannel, channel),
    getStatus: (): Promise<IpcResult<UpdaterEvent | null>> =>
      ipcRenderer.invoke(IPC.updater.getStatus),
    /** Subscribes to update-check/download progress; returns an unsubscribe function. */
    onEvent: (listener: (event: UpdaterEvent) => void): (() => void) => {
      const handler = (_event: IpcRendererEvent, payload: UpdaterEvent): void => listener(payload)
      ipcRenderer.on(IPC.updater.event, handler)
      return () => ipcRenderer.removeListener(IPC.updater.event, handler)
    }
  },
  entities: {
    /** Subscribes to entity-kind change notifications (tag/character/series/artist mediaCount changed); returns an unsubscribe function. */
    onChanged: (listener: (event: EntitiesChangedEvent) => void): (() => void) => {
      const handler = (_event: IpcRendererEvent, payload: EntitiesChangedEvent): void =>
        listener(payload)
      ipcRenderer.on(IPC.entities.changed, handler)
      return () => ipcRenderer.removeListener(IPC.entities.changed, handler)
    }
  }
}

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}
