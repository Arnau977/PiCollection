import { useState } from 'react'
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { MediaModel } from '@shared/models'
import { toMediaUrl } from '@shared/utils/mediaUrl'
import { useCharacters, useSeries } from '../../hooks/useEntityLists'
import { ariaShortcut, formatShortcut, SHORTCUTS } from '../../hooks/useShortcut'
import { useTagFinder } from '../../hooks/useTagFinder'
import { buildAncestorAwareEntityTree } from '../../utils/buildEntityTree'
import { formatDate, formatDateTime } from '../../utils/formatDate'
import { Lightbox } from '../Lightbox/Lightbox'
import { VideoPlayer, type Section } from '../VideoPlayer/VideoPlayer'
import { TagFinder } from '../TagFinder/TagFinder'
import { MediaFileInfo } from './MediaFileInfo'
import { SimilarMediaPanel } from './SimilarMediaPanel'
import { TagChip } from './TagChip'
import { autoTagProperties, useAutoTags } from '../../hooks/useAutoTags'
import { useNsfwOnScreen } from '../ShareGuard/nsfwOnScreen'
import './Media.css'

interface MediaProps extends MediaModel {
  /** Sibling ids in the current gallery order, for the left/right click zones. Omitted (or both
   * null) outside the detail page - e.g. nothing renders the zones without navigation to do. */
  previousId?: string | null
  nextId?: string | null
  onNavigate?: (id: string) => void
  /** The section marked in a video's player, so Make GIF can start from it. */
  onVideoSectionChange?: (section: Section | null) => void
}

export default function Media({
  id,
  tags = [],
  autoTagIds = [],
  sfw,
  isAiGenerated,
  name,
  characters = [],
  series = [],
  type,
  artist,
  route,
  sourceUrl,
  createdAt,
  pendingTagging,
  previousId = null,
  nextId = null,
  onNavigate,
  onVideoSectionChange
}: MediaProps): JSX.Element {
  const { t } = useTranslation()
  const mediaUrl = toMediaUrl(route)
  const tagFinder = useTagFinder()
  const shownTags = tags.filter(tagFinder.matches)
  const { status: autoTags } = useAutoTags({ enabled: autoTagIds.length > 0 })
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const { data: allSeries } = useSeries()
  const { data: allCharacters } = useCharacters()
  const seriesTree = buildAncestorAwareEntityTree(series, allSeries)
  const charactersTree = buildAncestorAwareEntityTree(characters, allCharacters)
  const showNavZones = Boolean(onNavigate)
  // The detail page and its Lightbox: shown large, so hidden from screen shares.
  useNsfwOnScreen(!sfw)

  return (
    <div className="media-detail">
      {/* data-media-id: the right-click menu acts on this media. */}
      <div className="media-detail-media" data-media-id={id}>
        {(type === 'image' || type === 'gif') && (
          <img src={mediaUrl} alt={name} onClick={() => setLightboxOpen(true)} />
        )}
        {type === 'video' && (
          // Never opens the Lightbox: the player handles play/fullscreen itself,
          // and opening the Lightbox on top of an already-playing video used to
          // start a second, independent playback (double audio).
          <VideoPlayer
            src={mediaUrl}
            className="media-detail-player"
            onSectionChange={onVideoSectionChange}
          />
        )}
        {showNavZones && previousId && (
          <button
            type="button"
            className={`media-detail-nav media-detail-nav-prev${type === 'video' ? ' media-detail-nav-video' : ''}`}
            aria-label={t('media.previousImage')}
            title={t('media.previousImage')}
            onClick={() => onNavigate?.(previousId)}
          >
            <ChevronLeft size={22} />
          </button>
        )}
        {showNavZones && nextId && (
          <button
            type="button"
            className={`media-detail-nav media-detail-nav-next${type === 'video' ? ' media-detail-nav-video' : ''}`}
            aria-label={t('media.nextImage')}
            title={t('media.nextImage')}
            onClick={() => onNavigate?.(nextId)}
          >
            <ChevronRight size={22} />
          </button>
        )}
      </div>

      {lightboxOpen && (
        <Lightbox
          mediaId={id}
          src={mediaUrl}
          type={type}
          alt={name}
          route={route}
          onClose={() => setLightboxOpen(false)}
        />
      )}

      <div className="media-detail-info">
        <div className="media-detail-header">
          <h1>{name}</h1>
          <div className="media-detail-badges">
            {sfw ? (
              <span className="badge badge-neutral" title={t('media.sfwTitle')}>
                <ShieldCheck size={14} />
                {t('media.sfwBadge')}
              </span>
            ) : (
              <span className="badge badge-neutral" title={t('media.nsfwTitle')}>
                <ShieldAlert size={14} />
                {t('media.nsfwBadge')}
              </span>
            )}
            {isAiGenerated && (
              <span className="badge badge-neutral" title={t('media.aiGeneratedTitle')}>
                <Sparkles size={14} />
                {t('media.aiGeneratedBadge')}
              </span>
            )}
            <span
              className="badge badge-neutral"
              title={t('media.addedOnTitle', { date: formatDateTime(createdAt) })}
            >
              <Calendar size={14} />
              {formatDate(createdAt)}
            </span>
            {sourceUrl && (
              <a
                className="badge badge-neutral"
                href={sourceUrl}
                target="_blank"
                rel="noreferrer"
                title={t('media.sourceUrlTitle')}
              >
                <ExternalLink size={14} />
                {t('media.sourceUrlBadge')}
              </a>
            )}
          </div>
          <MediaFileInfo route={route} src={mediaUrl} type={type} />
        </div>

        <div className="media-detail-section media-detail-section-artist">
          <h2>{t('filters.artist')}</h2>
          <p className="media-detail-name media-detail-name-artist">
            {artist?.name ?? t('media.unknownArtist')}
          </p>
        </div>

        {series.length > 0 && (
          <div className="media-detail-section media-detail-section-series">
            <h2>{t('manage.series')}</h2>
            <ul className="media-detail-list media-detail-list-series">
              {seriesTree.map((node) => (
                <li
                  key={node.entity.id}
                  className="media-detail-name-series"
                  style={node.depth > 0 ? { marginLeft: node.depth * 16 } : undefined}
                >
                  {node.depth > 0 && (
                    <span className="media-detail-tree-connector" aria-hidden="true">
                      └
                    </span>
                  )}
                  {node.entity.name}
                </li>
              ))}
            </ul>
          </div>
        )}

        {characters.length > 0 && (
          <div className="media-detail-section media-detail-section-characters">
            <h2>{t('filters.characters')}</h2>
            <ul className="media-detail-list media-detail-list-characters">
              {charactersTree.map((node) => (
                <li
                  key={node.entity.id}
                  className="media-detail-name-character"
                  style={node.depth > 0 ? { marginLeft: node.depth * 16 } : undefined}
                >
                  {node.depth > 0 && (
                    <span className="media-detail-tree-connector" aria-hidden="true">
                      └
                    </span>
                  )}
                  {node.entity.name}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Shown while finding even without tags: "not on this media" is the answer. */}
        {(tags.length > 0 || tagFinder.open) && (
          <div className="media-detail-section media-detail-section-tags">
            <div className="media-detail-section-header">
              <h2>{t('filters.tags')}</h2>
              {!tagFinder.open && (
                <button
                  type="button"
                  className="media-detail-find-tag"
                  onClick={tagFinder.openFinder}
                  aria-label={t('tagFinder.open')}
                  title={`${t('tagFinder.open')} (${formatShortcut(SHORTCUTS.findTag)})`}
                  aria-keyshortcuts={ariaShortcut(SHORTCUTS.findTag)}
                >
                  <Search size={14} aria-hidden="true" />
                </button>
              )}
            </div>
            <TagFinder finder={tagFinder} matchCount={shownTags.length} total={tags.length} />
            {shownTags.length > 0 && (
              <ul className="chip-list chip-list-tags">
                {shownTags.map((tag) => (
                  <TagChip
                    key={tag.id}
                    name={tag.name}
                    autoProperties={
                      autoTagIds.includes(tag.id) ? autoTagProperties(autoTags, tag.id) : null
                    }
                  />
                ))}
              </ul>
            )}
          </div>
        )}

        <SimilarMediaPanel
          media={{ id, route, name, type, sfw, pendingTagging, characters, series, tags }}
        />
      </div>
    </div>
  )
}
