import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Bookmark, BookmarkPlus, Plus } from 'lucide-react'
import { PATH } from '@renderer/app.routes.const'
import type { MediaFilters } from '@shared/models'
import Gallery from '../../components/Gallery/Gallery'
import { FilterBar } from '../../components/FilterBar/FilterBar'
import { GalleryToolbar } from '../../components/GalleryToolbar/GalleryToolbar'
import { Toast } from '../../components/Toast/Toast'
import { BatchEditDialog, type BatchEditSelections } from './BatchEditDialog'
import { FilterListChips } from './FilterListChips'
import { GalleryFilterPanel } from './GalleryFilterPanel'
import { FILTER_PANEL_ID, useFilterPanelOpen } from './useFilterPanelOpen'
import { ListEditBar } from './ListEditBar'
import { appliedAfterSaving, beginListEdit, filtersAfterListEdit } from './listEdit'
import { SaveFilterListDialog } from './SaveFilterListDialog'
import { useConfirm } from '../../components/ConfirmDialog/ConfirmDialogContext'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { useGalleryDefaults } from '../../hooks/useGalleryDefaults'
import {
  readGalleryOpenedFrom,
  readGalleryReturn,
  readGallerySelection,
  useGallerySession,
  writeGalleryOpenedFrom,
  writeGalleryReturn,
  writeGallerySelection
} from '../../hooks/useGallerySession'
import { hasActiveFilters } from '@shared/query/hasActiveFilters'
import { pruneMissingEntities } from '@shared/query/pruneMissingEntities'
import {
  useArtists,
  useCharacters,
  useFilterLists,
  useSeries,
  useTags
} from '../../hooks/useEntityLists'
import { useAppliedFilterLists } from './useAppliedFilterLists'
import {
  effectiveBlurNsfw,
  shareGuardLocksBlur,
  type GalleryDensity
} from '../../utils/gallerySettings'
import './GalleryPage.css'

// Kept in sync with the CSS animation duration on .gallery-return-highlight
// (Gallery.css) - the class is removed right as the glow finishes fading.
const RETURN_HIGHLIGHT_MS = 1700
// Safety net for starting the highlight if the browser's native `scrollend`
// never fires (e.g. the target was already in view, so nothing actually
// scrolled) - otherwise the highlight would wait forever for an event that
// isn't coming.
const SCROLL_SETTLE_FALLBACK_MS = 500
// How much of the target's height must already be inside the scroll
// region's viewport to skip the scroll animation entirely - jumping (even
// smoothly) when the card is already mostly on screen is motion for its
// own sake.
const VISIBLE_ENOUGH_RATIO = 0.6
// On the scroll region while it brings a returned-to card into view; see
// the focus effect below.
const RESTORING_CLASS = 'is-restoring-focus'

function isMostlyVisible(target: Element, scrollRegion: Element): boolean {
  const targetRect = target.getBoundingClientRect()
  if (targetRect.height === 0) return false
  const regionRect = scrollRegion.getBoundingClientRect()
  const visibleTop = Math.max(targetRect.top, regionRect.top)
  const visibleBottom = Math.min(targetRect.bottom, regionRect.bottom)
  const visibleHeight = Math.max(0, visibleBottom - visibleTop)
  return visibleHeight / targetRect.height >= VISIBLE_ENOUGH_RATIO
}

const GalleryPage: React.FC = () => {
  const { t } = useTranslation()
  const { defaults, setDefaults } = useGalleryDefaults()
  // Filters survive navigating away and back; only "Clear filters" or closing
  // the app resets them.
  const { filters, sorting, page, listEdit, setFilters, setSorting, setPage, setListEdit } =
    useGallerySession(() => ({
      filters: { sfw: defaults.sfw, type: defaults.type },
      sorting: { prop: defaults.sortProp, desc: defaults.sortDesc },
      page: 0
    }))
  const navigate = useNavigate()
  const location = useLocation()
  const confirm = useConfirm()
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set(readGallerySelection()))
  useEffect(() => writeGallerySelection(selectedIds), [selectedIds])
  const [showBatchEdit, setShowBatchEdit] = useState(false)
  const [deletingSelected, setDeletingSelected] = useState(false)
  const [showSaveList, setShowSaveList] = useState(false)
  const [savedListName, setSavedListName] = useState<string | null>(null)
  // A new list's chip waits for the list to arrive, or it'd count as deleted.
  const [appliedOnceLoaded, setAppliedOnceLoaded] = useState<{
    listId: string
    filters: MediaFilters
  } | null>(null)
  const saveListRef = useRef<HTMLButtonElement>(null)
  const [panelOpen, togglePanel] = useFilterPanelOpen()
  // "Back to gallery" passes the media you were viewing (and its position
  // under the gallery's own filters/sorting) so its card can be scrolled
  // back into view (centered) once the grid re-renders, instead of leaving
  // you at the top of whatever page you land on.
  const focusState = location.state as { focusMediaId?: string; focusIndex?: number } | null
  // Going back through history (the mouse's back button) carries no state,
  // so the media page leaves the same thing behind for it. Only then: opening
  // the gallery on purpose starts at the top.
  const navigationType = useNavigationType()
  const [historyFocus] = useState(() => (navigationType === 'POP' ? readGalleryReturn() : null))
  useEffect(() => writeGalleryReturn(null), [])
  const focusMediaId = focusState?.focusMediaId ?? historyFocus?.mediaId
  const focusIndex = focusState?.focusIndex ?? historyFocus?.focusIndex
  const hasScrolledToFocusRef = useRef(false)
  const hasJumpedToFocusPageRef = useRef(false)
  const [returnHighlightId, setReturnHighlightId] = useState<string | undefined>(undefined)
  const highlightTimeoutRef = useRef<ReturnType<typeof setTimeout>>()
  const scrollSettleCleanupRef = useRef<() => void>()
  const scrollRegionRef = useRef<HTMLDivElement>(null)

  // Own effect (mount/unmount only) so the pending clear-highlight timeout
  // (and the scroll-settle listener/fallback, if the highlight hasn't shown
  // yet) isn't cancelled by the focus effect below re-running once
  // `navigate` clears focusMediaId from router state right after scheduling
  // it.
  useEffect(() => {
    return (): void => {
      clearTimeout(highlightTimeoutRef.current)
      scrollSettleCleanupRef.current?.()
    }
  }, [])

  const pageSize = defaults.pageSize
  // Pending media lives only under the dedicated Pending tab - always excluded
  // here regardless of the user's own filters, so clearing filters can't
  // surface it either.
  const effectiveFilters = useMemo(
    () => ({ ...filters, pendingTagging: false, limit: pageSize, offset: page * pageSize }),
    [filters, page, pageSize]
  )
  const { data: media, total, loading, error, refetch } = useMediaQuery(effectiveFilters, sorting)
  useAppliedFilterLists(filters, setFilters, refetch)

  const filterLists = useFilterLists()

  useEffect(() => {
    if (!appliedOnceLoaded) return
    if (!filterLists.data.some((list) => list.id === appliedOnceLoaded.listId)) return
    setAppliedOnceLoaded(null)
    setFilters(appliedOnceLoaded.filters)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setFilters is stable
  }, [appliedOnceLoaded, filterLists.data])

  // The list went away mid-edit (deleted from Lists): nothing left to save to.
  useEffect(() => {
    if (!listEdit || filterLists.loading || filterLists.error) return
    if (filterLists.data.some((list) => list.id === listEdit.id)) return
    setListEdit(listEdit.before, undefined)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setListEdit is stable
  }, [listEdit, filterLists.loading, filterLists.error, filterLists.data])

  // A filter on an entity deleted or merged since it was set has no chip
  // to show (no name left) yet still applies - an invisible filter that can
  // empty the gallery. Drop those ids once every list has loaded cleanly;
  // a failed or in-flight load must never wipe the user's filters.
  const artists = useArtists()
  const tags = useTags()
  const characters = useCharacters()
  const series = useSeries()
  const listsReady = [artists, tags, characters, series].every(
    (list) => !list.loading && !list.error
  )
  useEffect(() => {
    if (!listsReady) return
    const ids = (items: { id: string }[]): Set<string> => new Set(items.map((item) => item.id))
    const pruned = pruneMissingEntities(filters, {
      artists: ids(artists.data),
      tags: ids(tags.data),
      characters: ids(characters.data),
      series: ids(series.data)
    })
    if (pruned !== filters) setFilters(pruned)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setFilters is stable
  }, [listsReady, filters, artists.data, tags.data, characters.data, series.data])

  // Selected ids may no longer be relevant once the filtered/sorted set
  // changes - but not on mount, which is coming back from a media with the
  // same filters and the selection kept (readGallerySelection). Compared by
  // value: the same filters can come back as a new object (StrictMode's
  // double effects in dev made that clear the selection on every return).
  const selectionKey = JSON.stringify([filters, sorting])
  const selectionKeyRef = useRef(selectionKey)
  useEffect(() => {
    if (selectionKeyRef.current === selectionKey) return
    selectionKeyRef.current = selectionKey
    setSelectedIds(new Set())
  }, [selectionKey])

  // The gallery session usually already keeps the same page/filters across
  // the round trip to a media's detail view, so the item is normally already
  // in this page's list - just needs its card scrolled into view. But it may
  // not be (e.g. arriving from Home's differently-filtered/sorted "recent
  // additions" grid instead of the gallery itself): if `focusIndex` (the
  // item's position under the gallery's own filters/sorting) is known and
  // the item isn't on the currently loaded page, jump to the page that
  // contains it and let this effect re-run once that page's data lands.
  // Both steps are guarded by a ref so each only ever fires once per visit,
  // and the router state is cleared once the target is found so paging
  // afterwards, or a refetch, doesn't re-trigger any of this.
  useEffect(() => {
    if (!focusMediaId || loading || hasScrolledToFocusRef.current) return
    const target = document.querySelector(`[data-media-id="${focusMediaId}"]`)
    if (target) {
      hasScrolledToFocusRef.current = true

      // Cards off screen skip layout (`content-visibility: auto`) and stand
      // in at an estimated height, so every unpainted row above the target
      // would skew where it's centered by the gap to its real height. Lay them
      // all out for real until the scroll settles; after that the browser
      // remembers their sizes (`contain-intrinsic-size: auto`).
      const region = scrollRegionRef.current
      region?.classList.add(RESTORING_CLASS)
      const endRestoring = (): void => {
        requestAnimationFrame(() => region?.classList.remove(RESTORING_CLASS))
      }

      const showHighlight = (): void => {
        endRestoring()
        setReturnHighlightId(focusMediaId)
        highlightTimeoutRef.current = setTimeout(
          () => setReturnHighlightId(undefined),
          RETURN_HIGHLIGHT_MS
        )
      }

      // Back to the media you opened: the view goes exactly where it was, the
      // card in the same spot on screen. Anything else (prev/next moved on,
      // arriving from Home) has no such spot, so its card gets centered.
      const openedFrom = readGalleryOpenedFrom()
      writeGalleryOpenedFrom(null)
      if (region && openedFrom?.mediaId === focusMediaId) {
        const offset = target.getBoundingClientRect().top - region.getBoundingClientRect().top
        region.scrollTop += offset - openedFrom.offsetTop
        showHighlight()
      } else if (region && isMostlyVisible(target, region)) {
        // Already on screen - scrolling at all would just be motion for no
        // reason, so skip straight to the highlight.
        showHighlight()
      } else {
        const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        target.scrollIntoView({
          block: 'center',
          behavior: prefersReducedMotion ? 'auto' : 'smooth'
        })

        if (prefersReducedMotion) {
          // No scroll animation to wait out.
          showHighlight()
        } else {
          // Starting the glow immediately would mean most of it fades while
          // the card is still sliding into place off in peripheral vision -
          // wait for the smooth scroll to actually finish first. The
          // fallback covers cases where `scrollend` never fires.
          let settled = false
          const onScrollEnd = (): void => {
            if (settled) return
            settled = true
            showHighlight()
          }
          region?.addEventListener('scrollend', onScrollEnd)
          const fallback = setTimeout(onScrollEnd, SCROLL_SETTLE_FALLBACK_MS)
          scrollSettleCleanupRef.current = (): void => {
            region?.removeEventListener('scrollend', onScrollEnd)
            clearTimeout(fallback)
          }
        }
      }

      navigate(location.pathname, { replace: true, state: null })
      return
    }
    if (focusIndex != null && !hasJumpedToFocusPageRef.current) {
      hasJumpedToFocusPageRef.current = true
      setPage(Math.floor(focusIndex / pageSize))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only re-run when the loaded media set changes
  }, [focusMediaId, focusIndex, loading, media, pageSize])

  // Notes where the opened card sits on screen, for the return trip above.
  function rememberOpenedCard(event: React.MouseEvent<HTMLDivElement>): void {
    const tile = (event.target as Element).closest<HTMLElement>('[data-media-id]')
    const mediaId = tile?.dataset.mediaId
    if (!tile || !mediaId) return
    writeGalleryOpenedFrom({
      mediaId,
      offsetTop: tile.getBoundingClientRect().top - event.currentTarget.getBoundingClientRect().top
    })
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  // A page past the last (a stale position, fewer results after a change
  // elsewhere) would show an empty gallery with "Page 18 of 11": go to the last.
  useEffect(() => {
    if (!loading && !error && page >= totalPages) setPage(totalPages - 1)
  }, [loading, error, page, totalPages, setPage])
  const filtersActive = hasActiveFilters(filters)

  function closeSaveList(): void {
    setShowSaveList(false)
    saveListRef.current?.focus()
  }

  function removeFilterList(id: string): void {
    const rest = filters.filterListIds?.filter((other) => other !== id) ?? []
    setFilters({ ...filters, filterListIds: rest.length > 0 ? rest : undefined })
  }

  function editFilterList(id: string): void {
    const list = filterLists.data.find((other) => other.id === id)
    if (!list) return
    const opened = beginListEdit(list, filters, defaults)
    setListEdit(opened.filters, opened.listEdit)
  }

  function handlePageSizeChange(nextPageSize: number): void {
    setDefaults({ ...defaults, pageSize: nextPageSize })
    setPage(0)
  }

  function handleDensityChange(density: GalleryDensity): void {
    setDefaults({ ...defaults, density })
  }

  function toggleSelect(id: string): void {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function selectAllOnPage(): void {
    setSelectedIds((prev) => new Set([...prev, ...media.map((item) => item.id)]))
  }

  function clearSelection(): void {
    setSelectedIds(new Set())
  }

  async function handleDeleteSelected(): Promise<void> {
    const ok = await confirm({
      message: t('gallery.confirmDeleteSelected', { count: selectedIds.size }),
      danger: true
    })
    if (!ok) return
    setDeletingSelected(true)
    await Promise.all([...selectedIds].map((id) => window.api.media.delete(id)))
    clearSelection()
    refetch()
    setDeletingSelected(false)
  }

  async function handleBatchEditApply(selections: BatchEditSelections): Promise<void> {
    await window.api.media.batchUpdateAssociations({
      mediaIds: [...selectedIds],
      ...selections,
      sfw: selections.sfw ?? undefined,
      isAiGenerated: selections.isAiGenerated ?? undefined
    })
    setShowBatchEdit(false)
    clearSelection()
    refetch()
  }

  // Where it shows depends on the panel: at its top, or above the gallery
  // while the panel is hidden, so an active filter or an edit never goes unseen.
  const filterStatus = (
    <>
      {listEdit && (
        <ListEditBar
          filters={filters}
          listEdit={listEdit}
          onRemoveList={removeFilterList}
          onCancel={() => setListEdit(listEdit.before, undefined)}
          onSaved={(name) => {
            setListEdit(filtersAfterListEdit(listEdit), undefined)
            setSavedListName(name)
          }}
        />
      )}

      {!listEdit && filtersActive && (
        <div className="gallery-active-filters">
          <FilterListChips
            ids={filters.filterListIds ?? []}
            onRemove={removeFilterList}
            onEdit={editFilterList}
          />
          <span className="gallery-active-filters-text">{t('gallery.filtersActive')}</span>
          <span className="action-bar-spacer" />
          <button
            ref={saveListRef}
            type="button"
            className="btn"
            onClick={() => setShowSaveList(true)}
          >
            <BookmarkPlus size={16} />
            {t('filterLists.saveAs')}
          </button>
          <button type="button" className="btn" onClick={() => setFilters({} as MediaFilters)}>
            {t('gallery.clearFilters')}
          </button>
        </div>
      )}
    </>
  )

  return (
    <div className="page gallery-page">
      <div className="gallery-page-header">
        <h1 className="page-title">{t('gallery.title')}</h1>
        <div className="gallery-page-header-actions">
          <button className="btn" onClick={() => navigate(PATH.FILTER_LISTS)}>
            <Bookmark size={16} />
            {t('filterLists.lists')}
          </button>
          <button className="btn btn-primary" onClick={() => navigate(PATH.ADD_MEDIA)}>
            <Plus size={16} />
            {t('gallery.addMedia')}
          </button>
        </div>
      </div>

      <FilterBar
        filters={filters}
        onFiltersChange={setFilters}
        sorting={sorting}
        onSortingChange={setSorting}
        editingListId={listEdit?.id}
        panelToggle={{
          open: panelOpen,
          controls: FILTER_PANEL_ID,
          onToggle: togglePanel
        }}
      />

      <div className="gallery-body">
        <GalleryFilterPanel
          filters={filters}
          onFiltersChange={setFilters}
          open={panelOpen}
          header={filterStatus}
        />

        <div className="gallery-main">
          {!panelOpen && filterStatus}

          <GalleryToolbar
            total={total}
            density={defaults.density}
            onDensityChange={handleDensityChange}
            blurNsfw={defaults.blurNsfw}
            onBlurNsfwChange={(blurNsfw) => setDefaults({ ...defaults, blurNsfw })}
            pageSize={pageSize}
            onPageSizeChange={handlePageSizeChange}
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
          />

          <div
            className="gallery-scroll-region"
            ref={scrollRegionRef}
            onClickCapture={rememberOpenedCard}
          >
            {error && (
              <p className="gallery-page-error" role="alert">
                {error}
              </p>
            )}
            {loading ? (
              <p className="loading-state">{t('gallery.loading')}</p>
            ) : (
              <Gallery
                media={media}
                blurNsfw={effectiveBlurNsfw(defaults)}
                blurLocked={shareGuardLocksBlur(defaults)}
                hideNames={defaults.hideNames}
                density={defaults.density}
                selectedIds={selectedIds}
                onToggleSelect={toggleSelect}
                returnHighlightId={returnHighlightId}
                filtered={filtersActive}
              />
            )}
          </div>

          {selectedIds.size > 0 && (
            <div className="gallery-bulk-bar">
              <span className="gallery-bulk-count">
                {t('gallery.selectedCount', { count: selectedIds.size })}
              </span>
              <button type="button" className="btn" onClick={selectAllOnPage}>
                {t('gallery.selectAllOnPage')}
              </button>
              <button type="button" className="btn" onClick={clearSelection}>
                {t('gallery.clearSelection')}
              </button>
              <button type="button" className="btn" onClick={() => setShowBatchEdit(true)}>
                {t('gallery.editMetadata')}
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={deletingSelected}
                onClick={handleDeleteSelected}
              >
                {deletingSelected ? t('media.deleting') : t('gallery.deleteSelected')}
              </button>
            </div>
          )}
        </div>
      </div>

      {showSaveList && (
        <SaveFilterListDialog
          filters={filters}
          onClose={closeSaveList}
          onSaved={(list, draft) => {
            closeSaveList()
            setSavedListName(list.name)
            const next = appliedAfterSaving(filters, draft, list.id)
            if (next) setAppliedOnceLoaded({ listId: list.id, filters: next })
          }}
        />
      )}

      {savedListName && (
        <Toast
          message={t('filterLists.saved', { name: savedListName })}
          onDismiss={() => setSavedListName(null)}
        />
      )}

      {showBatchEdit && (
        <BatchEditDialog
          count={selectedIds.size}
          onApply={handleBatchEditApply}
          onCancel={() => setShowBatchEdit(false)}
        />
      )}
    </div>
  )
}

export default GalleryPage
