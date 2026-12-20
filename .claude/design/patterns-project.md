# Patterns found in this project

Decisions already made in PiCollection, with where they live. Reuse these
before inventing anything. Everything here comes from this codebase and its
history; ideas from outside go in the shared `patterns-external.md` of the
`aurum977:design-council` skill (claude-skills repo).

Entry format: **Pattern** - when to use / when not - where (file) - origin.

## Project context (for the design council)

- **Platform:** Electron desktop file/collection manager. Prefer
  desktop-native sources: Microsoft Fluent 2 / Windows app design, Apple HIG,
  Nielsen Norman Group; Material Design only for comparison.
- **Platform judge (20%)** = "desktop app structure": what is native for an
  Electron file/collection manager versus a transplanted web pattern.
- **Visual language:** category colors `--color-artist` / `--color-series` /
  `--color-character` / `--color-tag`, and the "Archive Cabinet" `--accent`.
  Tokens live in `src/renderer/src/assets/base.css`.
- **Narrow breakpoint:** 900px.
- **Renderer rules on top of the shared ones:**
  - Bound the page to the viewport with its own inner scroll region; don't
    use `position: sticky` (see "Layout" below).
  - Batch writes go through one sequential IPC call, not N concurrent ones.
- The council table is reused as the PR's `### Design council` section
  (see the `pr-flow` skill).

## Contrast facts

Check with the `aurum977:contrast-check` skill; it reads `base.css` on its
own. The standard pairs to re-run after any change to `base.css`:

```
text:background text:surface text-muted:background text-muted:surface
text-muted:surface-hover text-faint:surface accent-fg:background accent-fg:surface
accent-fg:surface-hover accent-text:accent accent-text:accent-hover
field-text-color:field-background danger:surface success:surface info:surface
```

Known facts (re-verify with the script if `base.css` changes):

- `--accent` fails as text/icon color (~2.6-2.8:1). Use it as a button
  background with `--accent-text`, and use `--accent-fg` for accent-colored
  text/icons.
- `--accent-fg` passes on `background`/`surface`, but **not** on
  `surface-hover` or `surface-2` (~4.2-4.4:1). On those, switch hover text to
  `--color-text` instead of keeping it accent-colored.
- `--color-text-faint` passes as small text since the 2026-11 audit (4.70:1 on
  `surface-hover`, the worst surface). It stays the quietest text tone.
- `--focus-ring-color` is `--accent-fg` (4.22:1 at worst); `--accent` is under
  3:1 on every surface, so it can't be the only sign of a state.
- A field's border carries meaning, so it's `--field-border` (3.48:1 on
  `surface`), opaque because a translucent one blends with the dark field.
  Decorative borders keep `--border-color`.
- If the real background under a translucent one is not the page background
  (e.g. `accent-soft` on a sidebar), pass that pair explicitly.

State the ratio of every pair checked in the PR's design-council notes
(accessibility judge), e.g. "`accent-fg` on `surface` 4.72:1".

## Layout

- **Own title strip on Windows; pages size with `--app-h`, never `100vh`.**
  The native title bar is hidden (`titleBarStyle: 'hidden'` + the system's
  caption buttons via `titleBarOverlay`) and `TitleBar` draws an empty
  32 px drag strip in `--titlebar-bg`, a shade darker than the app with a
  `--border-color` line under it, so the draggable part reads as the frame
  (a DEV mark only in dev): the
  sidebar already shows the logo and name. The document never scrolls;
  `.app-content` does, so no scrollbar runs under the caption buttons.
  Anything fixed to the top edge must clear `--titlebar-h` (Lightbox
  actions), and dialogs/menus opt out of the drag region (`main.css`).
  Where: `src/renderer/src/components/TitleBar/`, `src/shared/titleBar.ts`,
  `src/main/index.ts`.

- **Page-owned scroll region instead of `position: sticky`.** The page is
  bounded to the viewport, and only an inner `*-scroll-region` scrolls, so
  action bars, pagination and errors never scroll out of view. Sticky was
  rejected because translucent sticky elements let content show through.
  Where: `.gallery-page` / `.manage-page` / `.add-media-page` /
  `MediaPage.css`, rationale in `src/renderer/src/pages/Manage/ManagePage.css`.
- **Fixed top action bar in the edit form.** It stays in the same spot
  whatever the item's tag count, so buttons don't jump between queue items.
  Where: `src/renderer/src/pages/Media/MediaForm/MediaFormTopActions.tsx`.
- **A failed save shows right under that fixed bar, naming the field.** A
  danger-soft banner (`role="alert"`) between the bar and the scroll region,
  never at the bottom of the form; a field error (main-process `AppError`
  code, mapped in `mediaFormError.ts`) says which field and offers "Go to
  <field>", and the field's input gets a danger border (`invalid` on
  `Autocomplete`, aria-invalid). Where: `MediaFormSaveError.tsx`.
- **Suggestions rail: side column on wide screens, above the fields and
  collapsed below 900px**, with one tab per source (the capture's site,
  SauceNAO, Local AI) instead of stacked sections, each tab showing its
  pending count. Captures open on their site's tab; otherwise the lookup
  picked last is remembered (localStorage). Where:
  `src/renderer/src/pages/Media/MediaForm/SuggestionsRail.tsx`,
  `useSuggestionsTab.ts`.
- **Suggested SFW uses `.badge-safe`** (green, `--color-success` on its soft
  fill, 6.79:1) as the counterpart of the accent NSFW badge; the muted
  neutral badge was nearly invisible. Where: `main.css`.
- **Loading placeholders use the shared `media-thumb-shimmer`** (e.g. the
  SauceNAO tag skeleton while Danbooru answers), with a visible
  "Loading..." label in a `role="status"` and no animation under
  reduced motion. Where: `SauceNaoSuggestionsPanel.tsx`.

## Actions

- **Group buttons by intent, separated by `.action-divider`.** The only
  discarding action (Cancel/Close) stands alone; Previous/Next stay paired;
  the primary action sits last. Where: `MediaFormTopActions.tsx`,
  `.action-group` / `.action-divider` / `.action-bar-spacer` in
  `src/renderer/src/assets/main.css`.
- **Place an action with what it acts on.** Per-item actions go in the top
  bar; whole-batch actions go next to the batch context (e.g. "Send the
  remaining N to Pending" beside "File N of M"). Where:
  `src/renderer/src/pages/Media/MediaForm/MediaFormFileGroup.tsx` (#92).
- **Primary actions save first.** A button that ends the task ("Save & mark
  resolved") persists the form before moving on, and stays put with the
  error shown if saving fails. Where: `MediaForm.tsx` `saveForm()` (#90).
- **An action that's temporarily unavailable stays visible, is marked
  `aria-disabled` (not `disabled`) and explains why in a tooltip** that also
  opens on keyboard focus and says when it comes back. `.btn[aria-disabled]`
  in `main.css` gives it the disabled look. Where:
  `SauceNaoSuggestionsPanel.tsx` (SauceNAO daily limit).
- **A button whose label changes while busy ("Save" -> "Saving...") keeps
  its width** by reserving every label with `StableLabel`, so the rest of
  the action bar doesn't twitch. Where:
  `src/renderer/src/components/StableLabel/StableLabel.tsx`,
  `MediaFormTopActions.tsx`.
- **Confirm before bulk or destructive actions** with the shared dialog
  (`useConfirm`); name the count in the message and on the button. Where:
  `src/renderer/src/components/ConfirmDialog/ConfirmDialogContext.tsx`.
- **Deleting never touches the file; files are cleaned up from Disk space >
  Discarded.** Delete (gallery, pending, batch import - same danger button
  slot at the end of the edit form's bar, same confirm) records the file;
  the Discarded page lists it, with why it left worked out at that moment and
  stored (repeated, variant, deleted, replaced; never asked in the confirm), and with
  "Keep file" / "Move to Recycle Bin" per row and a bulk "Move all N" behind
  a confirm, one sequential IPC call, all buttons locked while it runs.
  Where: `DiscardedManager.tsx`, `ImportQueue.tsx`.
- **Block the UI during bulk async work**: a full-screen busy overlay with a
  spinner, plus a ref guard against double clicks. It was added after
  re-entrancy created hundreds of duplicate rows. Where:
  `src/renderer/src/pages/Media/ImportQueue/ImportQueue.tsx`.

- **Keyboard shortcuts go through `useShortcut`** (`hooks/useShortcut.ts`,
  keys listed in `SHORTCUTS`): plain keys are skipped while typing, all
  are skipped while a modal is open, and a shortcut presses the real button
  (via a ref) so it inherits its disabled state. Every button with a
  shortcut shows it in its tooltip ("Save (Ctrl+S)") and `aria-keyshortcuts`.
  A plain Esc inside a field only leaves the field.
- **Leaving an edit form with unsaved changes asks first** (Cancel or Esc,
  "Discard changes" as a danger confirm); nothing to lose, no dialog. A
  batch import's Close keeps its own exit dialog instead. Where:
  `MediaFormTopActions.tsx` (`isDirty` from `MediaForm.tsx`). A list open
  in the gallery asks the same way before anything replaces the session; the
  cancel button says "Keep editing" and the message names the list, since it
  shows from another page. Where: `hooks/useOpenInGallery.ts`.
- **A view setting toggled away from its settings page confirms with a
  toast** when the change isn't otherwise visible (Ctrl+B on a page without
  the gallery toolbar). Gallery view settings are a shared store
  (`useGalleryDefaults`), so every consumer updates at once.
- **"You are here" uses the teal return glow** (`--gallery-return-glow`),
  never the accent used for hover/selection: the gallery card you come back
  to (`Gallery.css`, outer glow + scale pulse) and the Metadata entry just
  saved (`useRevealAfterSave.ts` + `ManagePage.css`, an inset ring because
  the list's scroll box clips outer shadows; no background tint, which would
  drop `accent-fg` below AA). Both fade over 1.7s, static ring under reduced
  motion.
- **Things still waiting for the user go in the sidebar bell, not a toast
  that vanishes.** Each row is a condition (it leaves once resolved) with
  one action that lands on the right tab and, unless it must be fixed, a
  7-day snooze. One badge color (accent, count capped 9+, count in the
  bell's accessible name); severity is the row's icon. Toasts stay for
  one-off events; the sidebar Settings dot was dropped as a duplicate.
  Where: `components/NotificationTray/`, `services/notifications/`.
- **Background work that finishes on its own reports with a global toast**
  from `AppHeader` (portaled to `<body>`): `variant="error"` (warning icon in
  `--color-danger`, `role="alert"`) for failures, whose "View" opens the
  Settings tab in question via `navigate(PATH.SETTINGS, { state: { settingsTab } })`.
  Toasts share one corner, so a later one waits for the earlier one instead
  of stacking on it. Where: `useBackupToast.ts`, `AppHeader.tsx`. The source-folder
  watcher's "N pictures added to Pending" toast (`useAutoImportToast.ts`)
  follows it, waiting for both the update and the backup toast.

- **A per-chip on/off option is a small round toggle inside the chip**
  (`ChipToggle` in `MultiSelectAutocomplete`), shown only where it
  applies (e.g. the crosshair "only this one, without its forms" on a
  character/series that has children), `aria-pressed`, inverted when on.
  Where: `MultiSelectAutocomplete.tsx`, `FilterBar.tsx`.
- **Setting something about one chip opens an inline bar under the field**,
  not a floating popover: the chip gets a round button in the toggle's
  style (`ChipAction`, `aria-expanded`), the bar sits in the field's
  `chipsHeader` slot (where the tag finder's goes), focus moves to its
  picker and returns to the chip's button on Esc/×. The result shows inside
  the chip as `chipHint` text in the chip's own color (6.29:1). Where:
  the edit form's "Form of…" (`CharacterParentBar.tsx`,
  `MediaFormTaxonomyFields.tsx`).
- **Include/exclude on a filter chip is a checkbox-like box at its start**
  (`ChipExclusion`): square-check = must have, square-x = must not have
  (the square frame keeps it distinct from the bare remove ×); no chip is
  the third "not filtered" state. Excluded chips get a danger outline and a
  struck-through name, so the state never relies on color alone. Where:
  `MultiSelectAutocomplete.tsx`, `GroupedEntityFilter.tsx`.
- **Gallery filters: global controls on one top row, entity filters in a
  left panel** (2026-11-08). Search, type, sort and More filters stay on top;
  Artist/Tags/Characters/Series stack in a panel left of the grid that
  scrolls as a whole (so chips are never capped inside it). The gallery page
  has no max-width (2026-11-08): `--page-max-w` is for text pages, and the
  grid's auto-fill columns turn extra width into more thumbnails per row. A **Filters** button at the
  start of the top row (accent-soft while open) slides it shut in 220ms
  (width and fade; no motion under `prefers-reduced-motion`), remembered in
  localStorage; below 1180px it opens over the
  grid's left side like a drawer (stacked above the grid, a filled panel
  pushed the grid out of a 760px-tall window). The user wanted the grid's height back: the
  filters and the list-edit bar used to push it about 300px down. Where:
  `GalleryFilterPanel.tsx`, `FilterBar.tsx`, `GalleryPage.css`.
- **What's acting on the gallery lives in the active-filters row**: one
  neutral chip per applied filter list (bookmark icon, `surface-2`, 13.17:1;
  no category color, a list mixes them; the × is named "Remove list X"), then
  **Save as list** and **Clear filters**. It's the top of the filter panel,
  stacked, or a row above the grid while the panel is hidden, so an active
  filter or a list edit never goes unseen. Where: `FilterListChips.tsx`,
  `GalleryPage.tsx`.
- **Saving a set of filters shows what gets stored first.** The dialog lists
  every item by section, each with its ×, so a gallery default isn't kept by
  accident; taking one out touches only what's saved. Save goes aria-disabled
  with the reason when nothing is left. Where: `SaveFilterListDialog.tsx`,
  `filterListDraft.ts`.
- **Refine a list against its results, in place.** The pencil on a list's chip
  opens it into the gallery's normal filters, and the active-filters row turns
  into a bar saying `Editing "X"` with **Cancel** and **Save changes**, which
  replaces Save as list and Clear filters so there's one way out of each kind.
  The state lives in the gallery session, so opening a media doesn't end it.
  Going back and forth to a form on another page was what the user objected to
  (2026-11-05). A gallery default stays on but isn't saved, and the bar says
  so: what you see is what's stored, except what's named as not. Where:
  `ListEditBar.tsx`, `listEdit.ts`.
- **Discarded files live under Disk space, not in Metadata** (`/storage/discarded`,
  from the Reclaimable card's link, with the same back button and title as
  Lists): they're files, not data about media, and sending them to the Recycle
  Bin is how that card's space is won back. A sub-page, not a Disk space tab:
  those tabs break down what the library weighs. The user questioned the
  Metadata tab. The link shows even at zero: the card counts files on disk, the
  list every record, so hiding it would strand records whose file is gone.
  Where: `pages/Storage/DiscardedPage.tsx`.
- **Filter lists are managed off the gallery, not in Metadata** (`/gallery/lists`,
  a Lists button in the gallery's header): they're a way of finding media, not
  data about it. The user questioned the Metadata tab first proposed. Same
  split as Manage, wider form, Save fixed at the top and only the fields
  scrolling. A row sums up its list in one muted line. Where:
  `pages/FilterLists/`.
- **A filter list that lost a filter says so where it's used**: "Lost a filter"
  on its row and a warning button (opens Lists) instead of the bookmark on the gallery chip, also
  when the list that lost it is one it includes. A notice only on the
  management page wouldn't reach someone applying the list. Where:
  `FilterListChips.tsx`, `reachesLostFilter`.
- **An empty search box lists the saved lists on focus**, with nothing
  preselected so Tab still leaves the box; an arrow key picks one. The options
  stop `mousedown` so pressing one doesn't blur the box first. A list can't be
  excluded, so a leading `-` doesn't offer them. Where: `SearchBar.tsx`.
- **A long filter selection never collapses to "+N more"**, because each
  chip is managed one by one. Every chip stays rendered at full height and
  the container scrolls as a whole: the gallery's filter panel, the edit
  form, the list form. (Until 2026-11-08 the gallery's top filter bar
  scrolled each field's chips; the side panel made that a scroller inside a
  scroller.) The count shows from 10 chips, and a picked chip is brought into
  view (`revealAddedChip`). Where: `GroupedEntityFilter.tsx` + `.css`.
- **A window too short for a bound page scrolls the page as a last resort.**
  `.gallery-page` is `overflow-y: auto` and its scroll region keeps a
  `min-height`, so bars below the filters are never clipped out of reach.
  Where: `GalleryPage.css`.
- **The smallest window is 800 x 600 of content** (`MIN_WIDTH`/`MIN_HEIGHT`
  in `windowBounds.ts` are the outer size, frame included: 816 x 640 on
  Windows 11). Below 900px, bars shed height before the content does: field
  titles become visually hidden (still naming their control), and secondary
  button labels collapse to icon + tooltip, so the gallery's filters take two
  rows and its toolbar one. Wider than 900px nothing changes. Where:
  `FilterBar.css`, `GalleryToolbar.css`. Secondary buttons collapse with
  `<span className="btn-label-collapse">` plus a `title` (back/cancel,
  Create animation, Delete on the media page and form); Edit/Save keep their
  words. Where: `main.css`.
- **A side form above a list folds below 900px.** Metadata's add/edit
  panel is a side column when wide; stacked over the list at 800 x 600 it
  left the list one row, so there its heading becomes a disclosure button
  (`aria-expanded`, chevron) that starts folded and opens when an item is
  edited, the same idea as the media form's suggestions rail. Where:
  `ManageFormPanel.tsx`. Control rows next to a list wrap
  (`.manage-sort-row`), with a small basis on the selects so they shrink
  before wrapping.
- **Finding within a media's tags filters the chips, it doesn't just
  highlight them** (Ctrl+F or a magnifier by the Tags title): a highlight
  among dozens of same-colored chips still has to be scanned. The bar says
  "N of M tags" or "Not on this media" in a `role="status"`, matches
  aliases too, and `Esc`/× restores every chip (Esc stops there, so it
  doesn't also leave the edit form). Where: `hooks/useTagFinder.ts`,
  `components/TagFinder/`, used by `Media.tsx` and
  `MediaFormTaxonomyFields.tsx` (`chipFilter`/`chipsHeader` on
  `MultiSelectAutocomplete`).
- **A list of free-text names is a textarea, one per line** (not a
  comma-separated input: titles contain commas). It grows with its content
  (`field-sizing: content`) from 2 to 6 lines, then scrolls, so the form's
  Save stays in view; shown elsewhere joined with " · ". Where:
  `src/renderer/src/pages/Manage/AliasesField.tsx`, `utils/aliasLines.ts`.
- **Autocomplete "Create ..." goes last, pinned to the list's bottom**
  (opaque, separated only when matches sit above it): a typed name is
  usually one that exists, yet a long fuzzy list never hides Create; a
  `scroll-padding-bottom` keeps keyboard focus clear of it. The popover
  opens above when one page of options doesn't fit below - react-aria
  measures the popover (`scrollRef`), not the full ListBox. Where:
  `src/renderer/src/components/Autocomplete/Autocomplete.tsx` + `.css`.

## Suggestions and metadata

- **Suggestions never apply silently unless they match something already in
  the library.** Existing matches are applied; everything else becomes a
  "create" chip (`.sauce-add-chip`) that does nothing until clicked. That
  goes for SauceNAO, WD14 and source-site tags. A suggestion only fills an
  empty field, and offers a one-click replacement otherwise. Where:
  `SauceNaoSuggestionsPanel.tsx`, `Wd14SuggestionsPanel.tsx` (#83, #88).
- **Extension captures apply nothing but a sole credited artist.** Which
  of a parent/child series pair, a base character and its form, or the
  site's rating the user wants can't be told from code, so the source panel
  offers everything: library matches as "add" chips first, unknown names as
  "create" chips marked "· new" (muted `.suggestion-form-of`), an "Add the N
  already in your library" button (artists excluded) and the site's
  rating/AI flag as hint rows. Chips disappear once the form has them,
  automatic tags included.
  Where: `SourceSuggestionsPanel.tsx`, `useSourceSuggestions.ts`.
- **A capture the app refuses on purpose (a picture deleted before) is a
  "Not saved" row in the extension's queue, not a silent success**, with
  **Save anyway** (resends with `allowDiscarded`) and **Don't save** -
  never "Retry" (it would bounce again) nor "Discard" (clashes with the
  app's discarded files). "Retry all" skips such rows; the notification
  carries the same **Save anyway** button. Where (PiCollection_Capture):
  `src/ui/queueView.ts`, `src/background/notify.ts`.
- **A hint about a record field sits under that field, and only applies
  itself when the file itself is the source.** The file-metadata AI
  detection turns AI on for new and pending media and says why ("Marked
  as AI: the file's metadata says it was made with X"); for library media,
  or once turned off, it offers "Mark as AI" instead. Right under the
  SFW/AI toggles (`.media-form-ai-hint`, muted text 6.44:1 on surface).
  Guesses (SauceNAO, WD14, source sites) still never apply themselves.
  Where: `MediaFormDetailsFields.tsx`, `MediaForm.tsx`.
- **An ambiguous suggestion asks instead of applying**: a recognized
  character others are inspired by is held back with her own series, and
  the panel shows "Recognized as X - which one is it?" with one chip per
  choice (the expys say "· inspired by X", like "· form of"). It counts in
  the tab badge and disappears once one of them is in the form. Where:
  `MediaForm/HeldCharacterChoices.tsx`.

- **A suggested form/costume is a child character**: its chip reads
  "Pyra (Pro Swimmer) · form of Pyra" (muted `.suggestion-form-of`); the
  base character is applied right away if it exists, and accepting the chip
  creates the form under it and swaps it in. Where:
  `src/renderer/src/hooks/resolveCharacterCandidates.ts`,
  `CharacterFormOfHint.tsx`.
- **Category colors per metadata type**: `--color-artist` /
  `--color-tag` / `--color-character` / `--color-series`, shown as the
  `.field-accent-*` left bar on form fields. Where: `main.css`.
- **A count is a drill-down.** A media count opens the gallery filtered to
  that entity, keeping the SFW default. Zero stays plain text. Where:
  `src/renderer/src/components/EntityCountButton/EntityCountButton.tsx` (#84).
- **Non-blocking "looks similar" lists** with hover previews and the
  "N/64 difference", and a compact "Replace with this file" button at the
  right of each match (not for a video/GIF relation), behind a confirm that
  says what the match keeps and that its file goes to Discarded; it locks
  while the form saves. An exact copy uses the same list (`identical`: an
  alert title, "identical file", Save blocked) so it can still be replaced -
  a bare blocking error left a pending copy impossible to swap. Where:
  `src/renderer/src/pages/Media/MediaForm/SimilarMediaWarning.tsx` (#91).
  Left of Replace, **Copy artist, characters & series** (add-only, like the
  suggestion chips; not on an identical copy or a match with no credits)
  turns into an aria-disabled **Already in the form** instead of vanishing,
  so keyboard focus stays put. The row's buttons get `margin-left: auto`
  by class, never `:first-of-type` - the match's name is a `<button>` too
  when it opens the compare view. Where: `copyCredits.ts`.
- **Compare two images at full size with a drag divider** (`MediaCompare`):
  both fitted to the same box so identical pictures line up; the stage
  handles the pointer (continuous, not the range input's 1% steps) and a
  hidden native range input keeps arrows/Home/End; the divider is clamped
  to the images' on-screen span (`dividerBounds.ts`); shared zoom via
  `useZoomPan` + `ZoomControls`, with each image in an unzoomed clipping
  layer so the clip follows the divider; zoomed, drag pans and only the
  divider line moves it (Lightroom). Each side shows its format ("PNG"),
  resolution, file size (read from the protocol's Content-Range, one byte fetched) and a
  solid status pill (library / pending / being added); zoom + close sit
  centered between the two labels.
  A click (no drag) both pressed and released outside the images
  closes it; a drag that only ends out there never does
  (`isOverImage`). Images/GIFs only.
  Where: `src/renderer/src/components/MediaCompare/`, opened from
  `SimilarMediaWarning.tsx` and the detail page's `SimilarMediaPanel.tsx`
  (a compare button revealed on hover/focus).
  Each label also shows the file's folder relative to the source folder
  (`utils/relativeFolder.ts`; full path on hover) - two copies often differ
  only there. **Side by side** (toggle in the actions pill, `S`,
  `aria-pressed`) puts the two pictures in equal panes with the same shared
  zoom (the left pane is the zoom box; the right pane replays wheel events
  over it) and lists, under them, what only each file has and, once and full
  width, what both share (`CompareTaxonomy.tsx`, its own `30vh` scroll
  region). The current file's side uses the form's live picks.
- **A tag the media has only through a rule is an outlined chip**
  (`.chip-auto`: dashed outline in the category color, no fill), with a
  tooltip naming the rule and a screen-reader ", automatic". The edit form
  lists such tags read-only under the field, pointing to where they're set,
  never as removable chips. Where: `components/Media/TagChip.tsx`,
  `MediaFormTaxonomyFields.tsx`.

- **A setting that maps something to one entity is a SettingsRow with an
  Autocomplete** (label hidden, named "Tag for X") plus an × to turn it
  off, rather than a checkbox and a separate picker. Where:
  `pages/Settings/AutoTagsSection.tsx`.

- **Chips that mix categories use `.chip-category-characters/-series/-tags`**
  (`main.css`) for their category color. Where: `CompareTaxonomy.tsx`,
  `MediaHoverPreview.tsx`.
- **Previews meant for telling images apart are letterboxed, never
  cropped** (`object-fit: contain`). Where: `MediaHoverPreview.css`.
- **A hover card is hoverable and dismissible** (WCAG 1.4.13): it hides
  after a short delay so the pointer can cross onto it (and scroll its
  chips), sits flush against its trigger (held by `bottom` when above),
  keeps focus on the trigger when pressed, and Esc closes only the card.
  Where: `MediaHoverPreview.tsx`.

## Media

- **Lightbox only for images/GIFs**, never over a playing video (that
  started a second playback). Where: `MediaFormFileGroup.tsx`.
- **Zoom in the Lightbox**: wheel toward the cursor, drag to pan
  (limited so the image always covers its box), double-click toggles
  fit/2x, `+`/`-`/`0`, and -/%/+ buttons in the action pill. A pan that
  ends over the backdrop must not close it. Images/GIFs only. Where:
  `src/renderer/src/components/Lightbox/useZoomPan.ts`.
- **Thumbnail badges share the bottom-right corner** (`.media-thumb-badges`):
  AI (named for screen readers, since it isn't visible in the picture),
  then ANIM/play; top-left is the selection checkbox. Same dark translucent
  pill, white text 4.74:1 over a white picture. Where: `MediaThumb.tsx`.
- **"Animated", not "GIF", names the media type** (GIFs and animated WebPs
  share type `gif` internally): ANIM badge, Animated type filter and Disk
  space split. "GIF" stays only where the GIF format itself is meant (Make
  GIF, "GIF from it"). Where: locales `typeGif`, `media.animatedBadge`.
- **An output format is chosen with the same pill radios as the sizes,
  with a visible line saying what it trades** (Make animation: GIF / WebP,
  "opens anywhere, 256 colors" vs "every color, smaller; X doesn't take
  it"), and a preset the format can't serve is hidden rather than disabled
  (X with WebP). The last format is remembered. Where:
  `VideoToGifDialog.tsx`, `gifPresets.ts` (`PRESETS_FOR_FORMAT`).
- **A filter over a few values that can take several is a row of checkboxes**
  (Type: Image / Animated / Video), Explorer column-filter rule: none
  checked shows everything, checking narrows, all three stay checked as
  left. A native select listing the pairs ("Image or animated") was tried
  first and the user found it unintuitive (2026-11-09). Stored as a list
  (`normalizeTypes`), so older single-value saves still load. Where:
  `TypeChecks.tsx`, `src/shared/query/mediaTypes.ts`.
- **Batch-import tiles show why a file can't be picked**: green "Already
  added" (`is-cataloged`), neutral dashed "Discarded" (`is-discarded`,
  text on surface-2 13.17:1; the grey filter is on the image only so the
  label keeps its contrast). Folder counts mean "left to import"; folders
  at 0 are hidden behind a "Show N folders with nothing left" checkbox at
  the end of the breadcrumb row and, when shown, reuse the added look and
  open but can't be selected. Where: `FolderBrowser.tsx`.
- **Bulk selection in a tile grid follows Windows Explorer, scoped to the
  current folder**: click selects only that tile, Ctrl+click flips it,
  Shift+click ranges (Ctrl+Shift adds), a drag from empty space - grid
  gaps, below the tiles, or the page margins beside the grid (anywhere in
  `.app-content` level with the scroll region) - draws a rectangle that
  replaces the selection (Ctrl+drag flips), and a click on empty space
  clears. "Replace" only ever touches the folder on screen, because the
  batch-import selection spans folders and replacing it would drop picks
  out of sight. A first version that only added (and let drags start on
  tiles) was redone at the user's request for Explorer behavior. The
  rectangle is a fixed overlay so it shows over the margins, cut to the
  grid's height; border `--accent-fg` (5.10:1), fill `--accent-soft`; a
  muted hint line in the actions row names the gestures. Where:
  `FolderBrowser/useMarqueeSelection.ts`, `useFolderSelection.ts`.
- **Video frame fallback**: when the OS can't produce a thumbnail (e.g.
  cloud-synced folders), capture a frame with a `<video>` element and cache
  it. Where: `src/renderer/src/components/MediaThumb/captureVideoFrame.ts`
  (#89).

- **Videos play in the app's own player** (`components/VideoPlayer/`), never
  native `controls`: a floating pill in the Lightbox pill's language but 0.85
  opaque (text 8.86:1 even over a white frame), fading 2 s after the last
  pointer move while playing - never while paused, hovered or focused. Seek
  and volume are react-aria `Slider`s; the fill is `--video-progress`
  (`accent-fg` drops to 1.86:1 over a bright frame). Shortcuts go to the
  player in front (`usePlayerShortcuts`: the topmost modal's, else the
  page's), since `useShortcut` stands down while any modal is open.
  `↑`/`↓` (volume) act like Space/M - nothing else focused is enough -
  while `←`/`→` need keyboard focus in the player or full screen, since
  the page uses them for previous/next. The forced-muted edit-form preview
  registers no volume keys, so its form keeps arrow scrolling.

- **Sizes ranked by category are a bar list, not a chart**: name, a thin
  bar in the category's color (scaled to the largest row), then size, share
  and file count as text - so the list is its own table view and color never
  carries a value. Totals that stand alone are stat tiles. Where:
  `pages/Storage/StorageBarList.tsx`, `StoragePage.tsx`. The bars measure
  the list's sort key (size, files or average), and that value is the bold
  one. A whole split into a few kinds (library by file type) is one
  segmented bar with 2px gaps over a legend naming each part with its
  values; its colors are a validated categorical set, never the entity
  colors (`StorageTypeSplit.tsx`). A "none of this kind" total sits above
  the ranking as a pinned row (neutral bar, italic muted label, a rule
  under it), outside the sort and the bar scale - most media have no
  artist, and scaling to it shrank every ranked bar to a dot.

- **File facts read as one muted line, not a card or badges**: the detail
  page shows where the file lives (relative to the source folder, full path
  on hover) and "PNG · 1334 × 1000 · 1,9 MB" under its badges
  (text-muted, 6.74:1), the same pieces and order as the compare view's
  labels. Badges stay for states (SFW, AI, date, source); a card would push
  the taxonomy down for four small facts. Where:
  `components/Media/MediaFileInfo.tsx`, helpers in `utils/fileSize.ts`.

- **Copying a still for a reverse image search uses the Camera icon**:
  **Copy frame** in the player (the frame on screen, full size) and **Copy
  first frame** next to Copy image for GIFs (Copy image puts a GIF on the
  clipboard as a file). Same Check-for-2-s feedback as the other copy
  buttons. Where: `VideoPlayer/videoFrame.ts`, `MediaFileActions.tsx`.

- **The compact player's More menu is grouped**: a "Speed" header over the
  rate radio group, a separator, then the actions with their icons. When the
  controls row is under 560px (a container query on `.video-controls`; the
  player shrink-wraps the video, so it can't be the container) or compact,
  the volume slider pops up above the mute button on
  hover/focus (touching it, Esc hides it) instead of disappearing.
  Where: `VideoControls.tsx`, `VideoPlayer.css`.

- **AI suggestions on a video read the frame the edit-form preview shows**
  (thumbnail-sized, captured in the renderer), or the cover while the
  preview is still at 0:00 - stated in a hint under the button, no extra
  control. Where: `utils/withVideoFrameFallback.ts` (`shownFrameBytes`).

- **A task dialog (e.g. Make GIF) reuses the ConfirmDialog shell**
  (`.confirm-dialog-backdrop` / `.confirm-dialog`), wider and capped to
  the viewport so its actions row never scrolls away; while it works, the
  inputs are locked (`<fieldset disabled>`), Escape/backdrop don't close
  it, a `<progress>` + `role="status"` line shows progress, and Cancel
  becomes Stop. Where: `pages/Media/VideoToGif/VideoToGifDialog.tsx`. Its
  clip is picked on the app's video player in range mode (the A↔B markers
  are the clip's ends, the section marked on the detail page carries over),
  with no length cap - only a note from 30 s.

## Shared components to reach for first

- **Error text reads as an error at a glance**: `.error-text` (`base.css`,
  `--color-danger`, 5.30:1 or better on every surface). `role="alert"` gives
  no color on purpose, since some alerts are a status ("restart now"), so a
  bare `<p role="alert">` reads as normal text: anti-pattern, it left about
  20 errors looking like plain copy. A failure in a `Toast` passes
  `variant="error"`, or it shows the success check.

`ConfirmDialog` (via `useConfirm`), `Toast`, `EmptyState`, `Pagination`,
`SettingsRow`, `InfoTooltip`, `TagWikiInfo`, `MediaHoverPreview`,
`MediaFileActions`, `EntityCountButton`, `EntityThumbnail`, `Autocomplete`,
`ManageSortControl`, `FilterBar`, `Lightbox`. All live in
`src/renderer/src/components/`.

## Context menu

- **Right-click is a native Windows menu, not an app popover** (2026-11-08):
  keyboard, screen readers and look come from the OS. The renderer decides
  what to offer (it knows the page) and sends translated labels; main only
  pops it up. A media element opts in with `data-media-id`. Copy image is
  never offered for videos, and a GIF is copied whole, never as a frame (the
  user's call). Comparing two unrelated pictures is two steps, like
  Explorer's "Select for compare": the pick shows in a notice bottom-left
  (away from toasts) until compared or cleared, name on its own line so a
  long name can't cut the explanation. No Compare button in the selection
  bar (the user's call). Where: `components/ContextMenu/`.

# Anti-patterns learned here

Each one cost a bug or a redo in this repo. Check the proposal against all
of them.

- **A primary action that drops unsaved input.** "Mark resolved" cleared
  the pending flag without saving the form, and 112 media lost their tags.
  A test even asserted it. Any action that leaves the view must save first
  or ask (#90).
- **A useful bulk action hidden in an exit dialog.** "Add remaining to
  Pending" only appeared after pressing Close, so the user thought it didn't
  exist (#92).
- **Accent-colored text on hover/raised surfaces.** `--accent-fg` on
  `--color-surface-hover` is 4.22:1 and fails AA. Check hover states with
  the contrast-check skill (fixed in #95).
- **`position: sticky` over translucent layers.** Content bleeds through;
  use a scroll region instead (see ManagePage.css).
- **Unguarded async buttons.** Double clicks during a bulk create produced
  hundreds of duplicate rows; disable the trigger and use a ref guard.
- **Showing a third-party API's message verbatim.** SauceNAO's
  `header.message` is HTML for its website, and the panel printed the raw
  `<strong>`/`<br />` tags. Map known errors to our own message; strip
  tags from anything passed through.
- **Trusting the OS for video thumbnails.** Windows refuses them in
  cloud-synced folders; always keep the in-app frame fallback (#89).
- **A filter value with no visible chip.** Chips are drawn from the entity
  lists, so a filter id whose entity was deleted or merged stayed applied
  but showed nothing: the gallery read "No media yet" under "Filters are
  hiding some media" with every field empty. Drop ids that no longer
  resolve (`pruneMissingEntities.ts`), and give a filtered empty result its
  own message. Where: `GalleryPage.tsx`, `Gallery.tsx`.
- **A hover card with `pointer-events: none`.** The similar-match card
  listed tags in a scrollable box the pointer could never reach - it closed
  as soon as the pointer left the name. Make hover content hoverable (see
  above). Where: `MediaHoverPreview.tsx`.
- **Reserving room for a floating overlay with a fixed padding.** The
  compare view's labels kept `padding-right: 3.5rem` for the close pill;
  once zoom controls joined it, the pill covered the right-hand label.
  Put the controls in the same row (grid/flex) instead of floating them
  over content. Where: `MediaCompare.css`.
- **Unheaded menu sections mixing a choice and an action.** The compact
  player's More menu put Loop section right under the speeds with no
  header or divider, so it read as another speed. Head the choice group
  and separate the actions. Where: `VideoControls.tsx`.
- **Hiding a control at narrow widths with no other way in.** The compact
  player dropped its volume slider, leaving mouse users only mute. Collapse
  it into a pop-up instead. Where: `VideoPlayer.css`.
- **A pop-up placed against its trigger inside a multi-row bar.** The volume
  slider popped up right over the timeline row of the compact pill, so the
  two bars read as one. Lift it clear of the whole bar and bridge the gap
  for the pointer. Where: `VideoPlayer.css` (`--volume-lift`).
- **A bare <span> inside a button loses its bold.** `base.css` resets
  every element to `font-weight: normal`, so a label wrapped in a span
  (StableLabel, btn-label-collapse) rendered regular weight next to bold
  siblings; Delete and Save looked lighter for months. Give such wrappers
  `font-weight: inherit`. Where: `StableLabel.css`, `main.css`.
