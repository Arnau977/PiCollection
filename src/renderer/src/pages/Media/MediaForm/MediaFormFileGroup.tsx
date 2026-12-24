import { useState, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { Inbox } from 'lucide-react'
import type { MediaDuplicateCheck, MediaInput, MediaModel } from '@shared/models'
import { VideoPlayer } from '../../../components/VideoPlayer/VideoPlayer'
import type { VideoFrameSource } from '../../../components/VideoPlayer/videoFrame'
import { toMediaUrl } from '@shared/utils/mediaUrl'
import { Lightbox } from '../../../components/Lightbox/Lightbox'
import { MediaFileActions } from '../../../components/MediaFileActions/MediaFileActions'
import { splitRoute } from '../../../utils/splitRoute'
import type { ComparedTaxonomy } from '../../../components/MediaCompare/taxonomyDiff'
import type { InitialFile, QueueInfo } from './MediaForm.types'
import { EditedMediaSimilarWarning, SimilarMediaWarning } from './SimilarMediaWarning'
import { useNsfwOnScreen } from '../../../components/ShareGuard/nsfwOnScreen'

/**
 * Where the file lives on disk - file name first (what the user recognizes),
 * folder second, both truncated with the full path on hover. Routes may be
 * stored relative to the source folder; the actions resolve that themselves.
 */
function MediaFileLocation({
  route,
  type
}: {
  route: string
  type: MediaModel['type']
}): JSX.Element {
  const { t } = useTranslation()
  const { fileName, folder } = splitRoute(route)

  return (
    <div className="media-form-file-location">
      <div className="media-form-file-location-text" title={route}>
        <span className="media-form-file-location-label">{t('addMedia.fileLocation')}</span>
        <span className="media-form-file-location-name">{fileName}</span>
        {folder && <span className="media-form-file-location-folder">{folder}</span>}
      </div>
      <MediaFileActions route={route} type={type} />
    </div>
  )
}

interface MediaFormFileGroupProps {
  queueInfo?: QueueInfo
  isEditing: boolean
  initialFile?: InitialFile
  media?: MediaModel
  input: MediaInput
  duplicateCheck: MediaDuplicateCheck | null
  /** The names picked in the form so far, for the compare view. */
  taxonomy: ComparedTaxonomy
  /** The video preview's shown frame, for the AI suggestions. */
  previewFrameRef?: Ref<VideoFrameSource>
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  /** See SimilarMediaWarning; unset where replacing isn't offered. */
  onReplace?: (media: MediaModel) => void
  /** See SimilarMediaWarning. */
  onCopyCredits?: (media: MediaModel) => void
  canCopyCredits?: (media: MediaModel) => boolean
  busy?: boolean
}

export function MediaFormFileGroup({
  queueInfo,
  isEditing,
  initialFile,
  media,
  input,
  duplicateCheck,
  taxonomy,
  previewFrameRef,
  onFileChange,
  onReplace,
  onCopyCredits,
  canCopyCredits,
  busy
}: MediaFormFileGroupProps): JSX.Element {
  const { t } = useTranslation()
  // Only images/gifs open the Lightbox on click - video already has native
  // controls (play/fullscreen), and layering the Lightbox on top of an
  // already-playing video used to start a second, independent playback (see
  // the same tradeoff in Media.tsx).
  const [lightboxOpen, setLightboxOpen] = useState(false)

  const previewMedia =
    isEditing && media
      ? { src: toMediaUrl(media.route), type: media.type, alt: media.name, route: media.route }
      : !isEditing && input.route
        ? { src: toMediaUrl(input.route), type: input.type, alt: '', route: input.route }
        : null
  // Follows the form's SFW toggle, not the saved media: unticking it hides
  // the preview from screen shares at once.
  useNsfwOnScreen(previewMedia !== null && input.sfw !== true)

  return (
    <div className="media-form-group">
      <h2>{t('addMedia.groupFile')}</h2>
      {queueInfo && (
        <div className="import-queue-progress">
          <span>
            {t('importQueue.progress', { current: queueInfo.current, total: queueInfo.total })}
          </span>
          {/* A whole-batch action, so it sits with the batch's progress rather
              than in the top bar, whose buttons all act on the current file. */}
          {queueInfo.onSendRemainingToPending && (
            <button type="button" className="btn" onClick={queueInfo.onSendRemainingToPending}>
              <Inbox size={14} />
              {t('importQueue.sendRemainingToPending', {
                count: queueInfo.remaining
              })}
            </button>
          )}
        </div>
      )}

      {!isEditing && !initialFile && (
        <div className="field">
          <label htmlFor="media-file">{t('addMedia.file')}</label>
          <input
            id="media-file"
            type="file"
            accept="image/*,video/*,.gif"
            onChange={onFileChange}
            required
          />
        </div>
      )}

      {previewMedia && (
        <div className="media-preview">
          {previewMedia.type === 'video' ? (
            <VideoPlayer
              src={previewMedia.src}
              muted
              compact
              className="media-preview-player"
              frameRef={previewFrameRef}
            />
          ) : (
            <img
              src={previewMedia.src}
              alt={previewMedia.alt}
              onClick={() => setLightboxOpen(true)}
            />
          )}
        </div>
      )}
      {/* Also before saving: with a similar match listed below, the file's
          own name and folder are what tell the two copies apart. */}
      {previewMedia && <MediaFileLocation route={previewMedia.route} type={previewMedia.type} />}
      {lightboxOpen && previewMedia && (
        <Lightbox
          src={previewMedia.src}
          type={previewMedia.type}
          alt={previewMedia.alt}
          route={previewMedia.route}
          onClose={() => setLightboxOpen(false)}
        />
      )}

      {/* An identical copy blocks saving, but can still be replaced - e.g.
          one sent to Pending earlier without knowing this file existed. */}
      {duplicateCheck && (
        <SimilarMediaWarning
          matches={
            duplicateCheck.exactMatch
              ? [{ media: duplicateCheck.exactMatch, distance: 0 }]
              : duplicateCheck.similar
          }
          identical={Boolean(duplicateCheck.exactMatch)}
          title={
            duplicateCheck.exactMatch
              ? t('addMedia.duplicateExact')
              : t('addMedia.duplicateSimilar')
          }
          current={
            input.route
              ? {
                  route: input.route,
                  name: t('mediaCompare.thisFile'),
                  type: input.type,
                  taxonomy
                }
              : undefined
          }
          onReplace={onReplace}
          onCopyCredits={onCopyCredits}
          canCopyCredits={canCopyCredits}
          busy={busy}
        />
      )}
      {isEditing && media && (
        <EditedMediaSimilarWarning
          media={media}
          taxonomy={taxonomy}
          onReplace={onReplace}
          onCopyCredits={onCopyCredits}
          canCopyCredits={canCopyCredits}
          busy={busy}
        />
      )}
    </div>
  )
}
