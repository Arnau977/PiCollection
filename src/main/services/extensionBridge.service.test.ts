import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { promises as fs } from 'fs'
import { join } from 'path'
import { tmpdir } from 'os'
import { AppError } from '../errors'

let userDataDir = ''

vi.mock('electron', () => ({
  app: { getPath: () => userDataDir },
  nativeImage: {
    createThumbnailFromPath: () => Promise.reject(new Error('unavailable in tests')),
    createFromPath: () => ({ isEmpty: () => true }),
    createFromBitmap: () => ({ isEmpty: () => true }),
    createFromBuffer: () => ({ isEmpty: () => true })
  }
}))

const { initTestDbSingleton } = await import('../database/testHelpers')
const { extensionBridgeService } = await import('./extensionBridge.service')
const { writeSourceFolder, resetSourceFolderCache } = await import('./sourceFolder')
const { artistService } = await import('./artist.service')
const { tagService } = await import('./tag.service')
const { characterService } = await import('./character.service')
const { seriesService } = await import('./series.service')
const { mediaService } = await import('./media.service')

function createdId(result: Awaited<ReturnType<typeof extensionBridgeService.capture>>): string {
  if (result.status !== 'created') throw new Error(`expected created, got ${result.status}`)
  return result.mediaId
}

/** A JPEG signature, so the bytes pass the media-content check. */
const JPEG_BYTES = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
  Buffer.from('hello world')
])

let cleanup: () => Promise<void>
let sourceDir = ''

function baseCapture(
  overrides: Record<string, unknown> = {}
): Parameters<typeof extensionBridgeService.capture>[0] {
  return {
    fileDataBase64: JPEG_BYTES.toString('base64'),
    fileName: 'post.jpg',
    mediaType: 'image',
    sourceUrl: 'https://example.com/post/1',
    sourceSite: 'danbooru',
    ...overrides
  } as Parameters<typeof extensionBridgeService.capture>[0]
}

beforeEach(async () => {
  userDataDir = await fs.mkdtemp(join(tmpdir(), 'ext-bridge-svc-userdata-'))
  sourceDir = await fs.mkdtemp(join(tmpdir(), 'ext-bridge-svc-src-'))
  resetSourceFolderCache()
  const testDb = await initTestDbSingleton()
  cleanup = testDb.cleanup
})

afterEach(async () => {
  await cleanup()
  await fs.rm(sourceDir, { recursive: true, force: true })
  await fs.rm(userDataDir, { recursive: true, force: true })
})

describe('extensionBridgeService.capture', () => {
  it('throws NO_SOURCE_FOLDER when none is configured', async () => {
    await expect(extensionBridgeService.capture(baseCapture())).rejects.toMatchObject(
      new AppError('NO_SOURCE_FOLDER', 'Configure a source folder in PiCollection first.')
    )
  })

  it('writes the file under <sourceFolder>/Web Imports/<site>/ and creates the media', async () => {
    writeSourceFolder(sourceDir)

    const result = await extensionBridgeService.capture(baseCapture())

    expect(result.status).toBe('created')
    const files = await fs.readdir(join(sourceDir, 'Web Imports', 'danbooru'))
    expect(files).toHaveLength(1)
    expect(files[0]).toMatch(/post\.jpg$/)
  })

  it('refuses content that is not an image or video, such as a hotlink-protection page', async () => {
    writeSourceFolder(sourceDir)
    const html = Buffer.from('<!DOCTYPE html><html><title>post</title></html>').toString('base64')

    await expect(
      extensionBridgeService.capture(baseCapture({ fileDataBase64: html, fileName: 'post.png' }))
    ).rejects.toMatchObject({ code: 'NOT_MEDIA' })

    const files = await fs.readdir(join(sourceDir, 'Web Imports', 'danbooru')).catch(() => [])
    expect(files).toHaveLength(0)
  })

  it('sanitizes a path-traversal sourceSite instead of escaping the source folder', async () => {
    writeSourceFolder(sourceDir)

    const result = await extensionBridgeService.capture(baseCapture({ sourceSite: '../../evil' }))

    expect(result.status).toBe('created')
    const webImportsDir = join(sourceDir, 'Web Imports')
    const siteDirs = await fs.readdir(webImportsDir)
    // A single sanitized directory landed inside Web Imports/ - the '/'
    // separators were replaced, so this can't be interpreted as '..' by
    // the filesystem even though the dots survive the allowlist.
    expect(siteDirs).toEqual(['.._.._evil'])
    const files = await fs.readdir(join(webImportsDir, '.._.._evil'))
    expect(files).toHaveLength(1)
  })

  it('cleans up the written file if a failure occurs after it lands on disk', async () => {
    writeSourceFolder(sourceDir)
    const { mediaService } = await import('./media.service')
    const addMediaSpy = vi.spyOn(mediaService, 'addMedia').mockRejectedValueOnce(new Error('boom'))

    await expect(extensionBridgeService.capture(baseCapture())).rejects.toThrow('boom')

    const files = await fs.readdir(join(sourceDir, 'Web Imports', 'danbooru')).catch(() => [])
    expect(files).toHaveLength(0)

    addMediaSpy.mockRestore()
  })

  it('never creates entities for unknown names, keeping them as source metadata', async () => {
    writeSourceFolder(sourceDir)

    const result = await extensionBridgeService.capture(
      baseCapture({
        artistName: 'Some Artist',
        tagNames: ['   ', 'closed_eyes'],
        characterNames: ['usada_pekora'],
        seriesNames: ['hololive']
      })
    )

    expect(await artistService.getAllArtists()).toEqual([])
    expect(await tagService.getAllTags()).toEqual([])
    expect(await characterService.getAllCharacters()).toEqual([])
    expect(await seriesService.getAllSeries()).toEqual([])
    const media = await mediaService.getMediaById(createdId(result))
    expect(media?.sourceMetadata).toEqual({
      site: 'danbooru',
      artist: 'Some Artist',
      tags: ['closed_eyes'],
      characters: ['usada_pekora'],
      series: ['hololive']
    })
  })

  it("keeps the artist's profile on the site (Pixiv) as source info", async () => {
    writeSourceFolder(sourceDir)

    const result = await extensionBridgeService.capture(
      baseCapture({
        sourceSite: 'pixiv',
        sourceMetadata: {
          artist: '赤倉',
          artistUrl: 'https://www.pixiv.net/users/882569',
          tags: ['Genshin Impact'],
          characters: [],
          series: []
        }
      })
    )

    const media = await mediaService.getMediaById(createdId(result))
    expect(media?.sourceMetadata).toMatchObject({
      site: 'pixiv',
      artistUrl: 'https://www.pixiv.net/users/882569'
    })
  })

  it('links only a sole artist, keeping names, rating and AI flag as suggestions', async () => {
    writeSourceFolder(sourceDir)
    const artist = await artistService.createArtist({ name: 'Some Artist' })
    await tagService.createTag({ name: 'Closed eyes' })
    const parent = await seriesService.createSeries({ name: 'Xenoblade Chronicles (series)' })
    await seriesService.createSeries({ name: 'Xenoblade Chronicles 2', parentId: parent.id })

    const result = await extensionBridgeService.capture(
      baseCapture({
        artistName: 'some artist',
        tagNames: ['closed_eyes'],
        seriesNames: ['xenoblade_chronicles_(series)', 'xenoblade_chronicles_2'],
        sfw: false,
        isAiGenerated: true
      })
    )

    const media = await mediaService.getMediaById(createdId(result))
    expect(media?.artist?.id).toBe(artist.id)
    expect(media?.tags).toEqual([])
    expect(media?.series).toEqual([])
    // Starts SFW like any new media; the site's NSFW rating is only a hint.
    expect(media?.sfw).toBe(true)
    expect(media?.isAiGenerated).toBe(false)
    expect(media?.sourceMetadata).toMatchObject({
      tags: ['closed_eyes'],
      series: ['xenoblade_chronicles_(series)', 'xenoblade_chronicles_2'],
      sfw: false,
      isAiGenerated: true
    })
  })

  it('leaves several credited artists for the user to pick', async () => {
    writeSourceFolder(sourceDir)
    await artistService.createArtist({ name: 'sketchdrif' })

    const result = await extensionBridgeService.capture(
      baseCapture({ artistName: 'keihh, sketchdrif' })
    )

    const media = await mediaService.getMediaById(createdId(result))
    expect(media?.artist).toBeUndefined()
    expect(media?.sourceMetadata?.artist).toBe('keihh, sketchdrif')
  })

  it('returns duplicate status without creating a second row for identical bytes', async () => {
    writeSourceFolder(sourceDir)
    const first = await extensionBridgeService.capture(baseCapture())

    const second = await extensionBridgeService.capture(
      baseCapture({ fileName: 'different-name.jpg' })
    )

    expect(second).toEqual({
      status: 'duplicate',
      mediaId: first.status === 'created' ? first.mediaId : undefined
    })
  })

  it('refuses a picture deleted from the library before, unless told to save it anyway', async () => {
    writeSourceFolder(sourceDir)
    const first = await extensionBridgeService.capture(baseCapture())
    if (first.status !== 'created') throw new Error('expected created')
    await mediaService.deleteMedia(first.mediaId)
    const siteDir = join(sourceDir, 'Web Imports', 'danbooru')
    const filesBefore = await fs.readdir(siteDir)

    const refused = await extensionBridgeService.capture(baseCapture({ fileName: 'again.jpg' }))

    expect(refused).toEqual({ status: 'discarded' })
    expect(await fs.readdir(siteDir)).toEqual(filesBefore)

    const forced = await extensionBridgeService.capture(
      baseCapture({ fileName: 'again.jpg', allowDiscarded: true })
    )
    expect(forced.status).toBe('created')
  })

  it('always creates pending media, even when an older extension asks otherwise', async () => {
    writeSourceFolder(sourceDir)

    const result = await extensionBridgeService.capture(baseCapture({ pendingTagging: false }))

    expect(result.status).toBe('created')
    const { mediaService } = await import('./media.service')
    const created =
      result.status === 'created' ? await mediaService.getMediaById(result.mediaId) : null
    expect(created?.pendingTagging).toBe(true)
    expect(created?.sourceUrl).toBe('https://example.com/post/1')
  })
})

describe('extensionBridgeService.lookup', () => {
  it('returns name matches, case-insensitive substring', async () => {
    writeSourceFolder(sourceDir)
    await artistService.createArtist({ name: 'Yoshitaka Amano' })
    await artistService.createArtist({ name: 'Someone Else' })

    const matches = await extensionBridgeService.lookup('artist', 'amano')

    expect(matches.map((m) => m.name)).toEqual(['Yoshitaka Amano'])
  })

  it('flags the entity capture would link, ignoring booru underscores', async () => {
    writeSourceFolder(sourceDir)
    await tagService.createTag({ name: 'Closed eyes' })

    const matches = await extensionBridgeService.lookup('tag', 'closed_eyes')

    expect(matches).toEqual([expect.objectContaining({ name: 'Closed eyes', exact: true })])
  })

  it('flags a character stored without the Danbooru series qualifier', async () => {
    writeSourceFolder(sourceDir)
    await characterService.createCharacter({ name: 'Sylphiette' })

    const matches = await extensionBridgeService.lookup('character', 'sylphiette_(mushoku_tensei)')

    expect(matches).toEqual([expect.objectContaining({ name: 'Sylphiette', exact: true })])
  })
})

describe('extensionBridgeService.lookup name matching', () => {
  it('matches tags by alias', async () => {
    writeSourceFolder(sourceDir)
    await tagService.createTag({ name: 'Nude', aliases: ['completely_nude'] })

    const matches = await extensionBridgeService.lookup('tag', 'completely_nude')

    expect(matches).toEqual([expect.objectContaining({ name: 'Nude', exact: true })])
  })

  it('does not strip qualifiers from general tags', async () => {
    writeSourceFolder(sourceDir)
    await tagService.createTag({ name: 'Bow' })

    const matches = await extensionBridgeService.lookup('tag', 'bow_(weapon)')

    expect(matches.some((m) => m.exact)).toBe(false)
  })
})

describe('ExtensionBridgeCaptureInputSchema', () => {
  it('accepts a minimal valid payload', async () => {
    const { ExtensionBridgeCaptureInputSchema } = await import('./extensionBridge.service')
    const result = ExtensionBridgeCaptureInputSchema.safeParse(baseCapture())
    expect(result.success).toBe(true)
  })

  it('rejects a payload with an invalid mediaType', async () => {
    const { ExtensionBridgeCaptureInputSchema } = await import('./extensionBridge.service')
    const result = ExtensionBridgeCaptureInputSchema.safeParse(baseCapture({ mediaType: 'audio' }))
    expect(result.success).toBe(false)
  })

  it('rejects a payload missing required fields', async () => {
    const { ExtensionBridgeCaptureInputSchema } = await import('./extensionBridge.service')
    const result = ExtensionBridgeCaptureInputSchema.safeParse({ fileName: 'a.jpg' })
    expect(result.success).toBe(false)
  })

  it('rejects a literal empty string in tagNames/characterNames/seriesNames', async () => {
    const { ExtensionBridgeCaptureInputSchema } = await import('./extensionBridge.service')
    expect(
      ExtensionBridgeCaptureInputSchema.safeParse(baseCapture({ tagNames: [''] })).success
    ).toBe(false)
    expect(
      ExtensionBridgeCaptureInputSchema.safeParse(baseCapture({ characterNames: [''] })).success
    ).toBe(false)
    expect(
      ExtensionBridgeCaptureInputSchema.safeParse(baseCapture({ seriesNames: [''] })).success
    ).toBe(false)
  })

  it('rejects a non-http(s) sourceUrl', async () => {
    const { ExtensionBridgeCaptureInputSchema } = await import('./extensionBridge.service')
    const result = ExtensionBridgeCaptureInputSchema.safeParse(
      baseCapture({ sourceUrl: 'javascript:alert(1)' })
    )
    expect(result.success).toBe(false)
  })
})
