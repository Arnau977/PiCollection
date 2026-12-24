import { z } from 'zod'
import { AUTO_BACKUP_KEEP_COUNT_OPTIONS } from '../models/Backup'
import { APP_ALERT_KINDS, APP_NOTIFICATION_KINDS } from '../models/Notification'
import { AUTO_TAG_PROPERTIES } from '../models/AutoTag'
import { normalizeTypes } from '../query/mediaTypes'

export type IpcResult<T> =
  | { success: true; data: T }
  | { success: false; error: { code: string; message: string } }

export const MediaFiltersSchema = z.object({
  query: z.string().optional(),
  artistId: z.string().optional(),
  sfw: z.boolean().optional(),
  type: z.preprocess(normalizeTypes, z.array(z.enum(['image', 'video', 'gif'])).optional()),
  tagGroups: z.array(z.array(z.string())).optional(),
  characterGroups: z.array(z.array(z.string())).optional(),
  noCharacter: z.boolean().optional(),
  exactCharacterIds: z.array(z.string()).optional(),
  seriesGroups: z.array(z.array(z.string())).optional(),
  noSeries: z.boolean().optional(),
  noArtist: z.boolean().optional(),
  exactSeriesIds: z.array(z.string()).optional(),
  isAiGenerated: z.boolean().optional(),
  pendingTagging: z.boolean().optional(),
  filterListIds: z.array(z.string()).optional(),
  limit: z.number().int().positive().max(500).optional(),
  offset: z.number().int().nonnegative().optional()
})

export const FilterListInputSchema = z.object({
  name: z.string().min(1),
  filters: MediaFiltersSchema.omit({
    limit: true,
    offset: true,
    pendingTagging: true,
    filterListIds: true
  }),
  includedListIds: z.array(z.string().min(1))
})

/** One entry of a native context menu: an action the renderer runs, a role
 * the OS runs on the focused field (cut/copy/paste/select all), or a line. */
export const ContextMenuItemSchema = z.union([
  z.object({ type: z.literal('separator') }),
  z.object({
    id: z.string().min(1).optional(),
    role: z.enum(['cut', 'copy', 'paste', 'selectAll']).optional(),
    label: z.string().min(1),
    enabled: z.boolean().optional()
  })
])
export type ContextMenuItem = z.infer<typeof ContextMenuItemSchema>
export const ContextMenuSchema = z.array(ContextMenuItemSchema).min(1)

export const SortingSchema = z.object({
  prop: z.enum(['name', 'createdAt', 'fileSize']).optional(),
  desc: z.boolean().optional()
})

export const MediaInputSchema = z.object({
  name: z.string().trim().min(1),
  type: z.enum(['image', 'video', 'gif']),
  route: z.string().min(1),
  alias: z.string().optional(),
  sourceUrl: z.string().optional(),
  sfw: z.boolean(),
  isAiGenerated: z.boolean(),
  artistId: z.string().optional(),
  tagIds: z.array(z.string()).optional(),
  characterIds: z.array(z.string()).optional(),
  seriesIds: z.array(z.string()).optional(),
  pendingTagging: z.boolean().optional()
})

export const MediaCreateManySchema = z.array(MediaInputSchema).min(1)

export const MediaReplaceSchema = z.object({
  targetId: z.string().min(1),
  route: z.string().min(1),
  type: z.enum(['image', 'video', 'gif']),
  sourceMediaId: z.string().min(1).optional(),
  artistId: z.string().min(1).optional(),
  tagIds: z.array(z.string().min(1)),
  characterIds: z.array(z.string().min(1)),
  seriesIds: z.array(z.string().min(1))
})

export const MediaBatchUpdateAssociationsSchema = z
  .object({
    mediaIds: z.array(z.string().min(1)).min(1),
    addTagIds: z.array(z.string().min(1)).default([]),
    removeTagIds: z.array(z.string().min(1)).default([]),
    addCharacterIds: z.array(z.string().min(1)).default([]),
    removeCharacterIds: z.array(z.string().min(1)).default([]),
    addSeriesIds: z.array(z.string().min(1)).default([]),
    removeSeriesIds: z.array(z.string().min(1)).default([]),
    sfw: z.boolean().optional(),
    isAiGenerated: z.boolean().optional()
  })
  .refine(
    (data) =>
      [
        data.addTagIds,
        data.removeTagIds,
        data.addCharacterIds,
        data.removeCharacterIds,
        data.addSeriesIds,
        data.removeSeriesIds
      ].some((list) => list.length > 0) ||
      data.sfw !== undefined ||
      data.isAiGenerated !== undefined,
    { message: 'At least one add, remove, SFW/NSFW or AI selection is required.' }
  )

export const IdSchema = z.string().min(1)

export const FindSimilarSchema = z.object({
  id: IdSchema,
  includePending: z.boolean().optional()
})

export const RouteSchema = z.object({ route: z.string().min(1) })

/**
 * Largest GIF the app saves. Clips have no length limit, so a long one on the
 * full-quality preset can grow big; past this the renderer explains it
 * instead of sending it (`useVideoToGif`), and this schema is the backstop.
 */
export const MAX_GIF_BYTES = 1024 * 1024 * 1024

/** An animated GIF or WebP the renderer encoded from a video. */
export const CreateGifFromVideoSchema = z.object({
  sourceMediaId: z.string().min(1),
  bytes: z.instanceof(Uint8Array).refine((bytes) => bytes.length <= MAX_GIF_BYTES),
  format: z.enum(['gif', 'webp']).default('gif')
})

export const DanbooruCredentialsInputSchema = z.object({
  username: z.string().min(1),
  apiKey: z.string().min(1)
})

export const AutoTagRuleSchema = z.object({
  property: z.enum(AUTO_TAG_PROPERTIES),
  tagId: z.string().min(1).nullable()
})

/** A PNG captured in the renderer (a paused video frame), sent for a lookup. */
export const ImagePngSchema = z.custom<Uint8Array>((value) => value instanceof Uint8Array)

export const CacheThumbnailSchema = z.object({
  route: z.string().min(1),
  // Structured-clone-transferred from the renderer, so it survives the IPC
  // boundary as a real Uint8Array rather than JSON.
  png: z.custom<Uint8Array>((value) => value instanceof Uint8Array)
})

export const ArtistInputSchema = z.object({
  name: z.string().min(1)
})

export const SocialLinkInputSchema = z.object({
  name: z.string().min(1),
  url: z.string().min(1),
  icon: z.string().optional()
})

export const AddSocialLinkSchema = z.object({
  artistId: z.string().min(1),
  socialLink: SocialLinkInputSchema
})

export const RemoveSocialLinkSchema = z.object({
  artistId: z.string().min(1),
  socialLinkId: z.string().min(1)
})

export const TagInputSchema = z.object({
  name: z.string().min(1),
  aliases: z.array(z.string()).optional()
})

export const SeriesInputSchema = z.object({
  name: z.string().min(1),
  aliases: z.array(z.string()).optional(),
  parentId: z.string().nullable().optional()
})

export const CharacterInputSchema = z.object({
  name: z.string().min(1),
  seriesIds: z.array(z.string()).optional(),
  aliases: z.array(z.string()).optional(),
  parentId: z.string().nullable().optional(),
  inspiredByIds: z.array(z.string()).optional()
})

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- letting zod infer the precise object shape from T
export const UpdateByIdSchema = <T extends z.ZodTypeAny>(inputSchema: T) =>
  z.object({ id: z.string().min(1), input: inputSchema })

export const MediaGetFilteredSchema = z.object({
  filters: MediaFiltersSchema,
  sorting: SortingSchema.optional()
})

export const MediaGetEntityThumbnailsSchema = z.object({
  kind: z.enum(['artist', 'tag', 'character', 'series']),
  ids: z.array(z.string().min(1))
})

export const BackupExportSchema = z.object({ gallerySettings: z.unknown() })
export const NotificationSnoozeSchema = z.object({ kind: z.enum(APP_NOTIFICATION_KINDS) })

export const AutoImportSetSchema = z.object({ enabled: z.boolean() })

export const NotificationSetEnabledSchema = z.object({
  kind: z.enum(APP_ALERT_KINDS),
  enabled: z.boolean()
})

export const AutoBackupConfigPatchSchema = z
  .object({
    enabled: z.boolean(),
    frequency: z.enum(['daily', 'weekly', 'monthly']),
    keepCount: z
      .number()
      .int()
      .refine((n) => (AUTO_BACKUP_KEEP_COUNT_OPTIONS as readonly number[]).includes(n))
  })
  .partial()
  .strict()
export const RelinkMissingFilesSchema = z.object({
  oldRoot: z.string().min(1),
  newRoot: z.string().min(1)
})

export const RelinkOneFileSchema = z.object({
  mediaId: z.string().min(1),
  newRoute: z.string().min(1)
})

export const SourceFolderPathSchema = z.object({
  path: z.string().min(1).nullable()
})

export const SourceFolderBrowsePathSchema = z.object({
  relativePath: z.string()
})

export const SourceFolderExpandSelectionSchema = z.object({
  files: z.array(z.string()),
  folders: z.array(z.string())
})

export const DiscardFileSchema = z.object({
  route: z.string().min(1),
  name: z.string(),
  type: z.enum(['image', 'video', 'gif'])
})

export const IdListSchema = z.array(z.string().min(1))

export const ExtensionBridgeSetEnabledSchema = z.object({ enabled: z.boolean() })
export const ExtensionBridgeSetBackgroundModeSchema = z.object({ enabled: z.boolean() })

export const MediaUpdateSchema = UpdateByIdSchema(MediaInputSchema)
export const ArtistUpdateSchema = UpdateByIdSchema(ArtistInputSchema)
export const CharacterUpdateSchema = UpdateByIdSchema(CharacterInputSchema)
export const TagUpdateSchema = UpdateByIdSchema(TagInputSchema)
export const FilterListUpdateSchema = UpdateByIdSchema(FilterListInputSchema)
export const SeriesUpdateSchema = UpdateByIdSchema(SeriesInputSchema)

export const IPC = {
  media: {
    getFiltered: 'db:media:get-filtered',
    getOrderedIds: 'db:media:get-ordered-ids',
    getEntityThumbnails: 'db:media:get-entity-thumbnails',
    getById: 'db:media:get-by-id',
    create: 'db:media:create',
    createMany: 'db:media:create-many',
    update: 'db:media:update',
    batchUpdateAssociations: 'db:media:batch-update-associations',
    replace: 'db:media:replace',
    clearPendingTagging: 'db:media:clear-pending-tagging',
    delete: 'db:media:delete',
    cacheThumbnail: 'db:media:cache-thumbnail',
    checkDuplicate: 'db:media:check-duplicate',
    findSimilar: 'db:media:find-similar',
    detectAiMetadata: 'media:detect-ai-metadata',
    createGifFromVideo: 'media:create-gif-from-video'
  },
  artist: {
    getAll: 'db:artist:get-all',
    create: 'db:artist:create',
    update: 'db:artist:update',
    delete: 'db:artist:delete',
    addSocialLink: 'db:artist:add-social-link',
    removeSocialLink: 'db:artist:remove-social-link'
  },
  tag: {
    getAll: 'db:tag:get-all',
    create: 'db:tag:create',
    update: 'db:tag:update',
    delete: 'db:tag:delete'
  },
  character: {
    getAll: 'db:character:get-all',
    create: 'db:character:create',
    update: 'db:character:update',
    delete: 'db:character:delete'
  },
  series: {
    getAll: 'db:series:get-all',
    create: 'db:series:create',
    update: 'db:series:update',
    delete: 'db:series:delete'
  },
  stats: {
    getSummary: 'db:stats:get-summary',
    getStorage: 'db:stats:get-storage'
  },
  system: {
    openThirdPartyNotices: 'system:open-third-party-notices',
    showInFolder: 'system:show-in-folder',
    showPathInFolder: 'system:show-path-in-folder',
    copyImageToClipboard: 'system:copy-image-to-clipboard',
    copyLocationToClipboard: 'system:copy-location-to-clipboard',
    showContextMenu: 'system:show-context-menu',
    getAppVersion: 'system:get-app-version',
    restartApp: 'system:restart-app',
    getAutoStart: 'system:get-auto-start',
    setAutoStart: 'system:set-auto-start',
    setContentProtection: 'system:set-content-protection'
  },
  backup: {
    export: 'backup:export',
    import: 'backup:import'
  },
  autoBackup: {
    getStatus: 'auto-backup:get-status',
    updateConfig: 'auto-backup:update-config',
    pickFolder: 'auto-backup:pick-folder',
    openFolder: 'auto-backup:open-folder',
    runNow: 'auto-backup:run-now',
    /** main -> renderer push (webContents.send), not an invoke channel. */
    changed: 'auto-backup:changed'
  },
  autoImport: {
    getSettings: 'auto-import:get-settings',
    setEnabled: 'auto-import:set-enabled',
    /** main -> renderer push (webContents.send), not an invoke channel. */
    added: 'auto-import:added'
  },
  notifications: {
    getAll: 'notifications:get-all',
    snooze: 'notifications:snooze',
    getAlerts: 'notifications:get-alerts',
    setEnabled: 'notifications:set-enabled',
    /** main -> renderer push (webContents.send), not an invoke channel. */
    changed: 'notifications:changed'
  },
  maintenance: {
    checkMissingFiles: 'maintenance:check-missing-files',
    pickFolder: 'maintenance:pick-folder',
    pickFile: 'maintenance:pick-file',
    relinkMissingFiles: 'maintenance:relink-missing-files',
    relinkOne: 'maintenance:relink-one'
  },
  discardedMedia: {
    list: 'db:discarded-media:list',
    discardFile: 'db:discarded-media:discard-file',
    trashFiles: 'db:discarded-media:trash-files',
    keepFile: 'db:discarded-media:keep-file'
  },
  sourceFolder: {
    get: 'source-folder:get',
    scanMigration: 'source-folder:scan',
    applyMigration: 'source-folder:apply',
    browse: 'source-folder:browse',
    expandSelection: 'source-folder:expand-selection'
  },
  extensionBridge: {
    getStatus: 'extension-bridge:get-status',
    setEnabled: 'extension-bridge:set-enabled',
    setBackgroundMode: 'extension-bridge:set-background-mode',
    regenerateToken: 'extension-bridge:regenerate-token'
  },
  sauceNao: {
    lookup: 'sauce-nao:lookup',
    lookupImage: 'sauce-nao:lookup-image',
    getQuota: 'sauce-nao:get-quota',
    getApiKey: 'sauce-nao:get-api-key',
    setApiKey: 'sauce-nao:set-api-key'
  },
  danbooru: {
    autocompleteTags: 'danbooru:autocomplete-tags',
    resolveCharacters: 'danbooru:resolve-characters',
    getCredentials: 'danbooru:get-credentials',
    setCredentials: 'danbooru:set-credentials'
  },
  filterList: {
    getAll: 'db:filter-list:get-all',
    create: 'db:filter-list:create',
    update: 'db:filter-list:update',
    delete: 'db:filter-list:delete'
  },
  autoTags: {
    getStatus: 'auto-tags:get-status',
    setRule: 'auto-tags:set-rule',
    applyDanbooruDefaults: 'auto-tags:apply-danbooru-defaults'
  },
  tagWiki: {
    lookup: 'tag-wiki:lookup'
  },
  wd14Runtime: {
    getStatus: 'wd14-runtime:get-status',
    install: 'wd14-runtime:install',
    remove: 'wd14-runtime:remove',
    /** Main -> renderer push channel; not invoked directly, see `onEvent` in preload. */
    event: 'wd14-runtime:event'
  },
  wd14Tagger: {
    suggestTags: 'wd14-tagger:suggest-tags',
    suggestTagsForImage: 'wd14-tagger:suggest-tags-for-image'
  },
  logging: {
    getEnabled: 'logging:get-enabled',
    setEnabled: 'logging:set-enabled',
    openFolder: 'logging:open-folder',
    reportRendererError: 'logging:report-renderer-error'
  },
  updater: {
    checkForUpdates: 'updater:check-for-updates',
    downloadUpdate: 'updater:download-update',
    quitAndInstall: 'updater:quit-and-install',
    getChannel: 'updater:get-channel',
    setChannel: 'updater:set-channel',
    /** Last event the main process broadcast (or null before any check has run) - lets a component that mounts after that broadcast (e.g. navigating to Settings later) learn the current state without forcing a fresh check. */
    getStatus: 'updater:get-status',
    /** Main -> renderer push channel; not invoked directly, see `onEvent` in preload. */
    event: 'updater:event'
  },
  entities: {
    /** Main -> renderer push channel; not invoked directly, see `onChanged` in preload. */
    changed: 'entities:changed'
  }
} as const
