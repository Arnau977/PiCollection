# Docs map - PiCollection

Used by the `aurum977:docs-sync` skill. Docs are part of the change, not a
follow-up: update them in the same PR.

## If the change touches... → check...

| If the change touches... | Check |
|---|---|
| A user-visible feature, setting or behavior | The matching page in `docs/guide/` (one per area, index in `docs/guide/README.md`) with its exact UI labels; `README.md` "Features" only when a headline feature appears or goes |
| Anything that sends data off the machine (new `fetch`, URL, download) | `README.md` privacy paragraph (intro + "Your data stays local"), `CLAUDE.md` "Where things live" |
| Dev commands, requirements, build, tests, migrations | `README.md` "For developers", `CLAUDE.md` "Commands" |
| Layering, IPC surface, push channels, invariants (e.g. what pending excludes) | `CLAUDE.md` "Architecture", `docs/ARCHITECTURE.md` |
| Moving or renaming a file that a doc cites | every doc citing it (the path check below finds them) |
| Updater, release workflow, versioning | `docs/auto-update.md`, `README.md` "Releases & auto-update" |
| The browser extension or its bridge contract | `docs/external-changes.md` here if edited from the extension. Edits to the extension itself are commits in its own repo (git since 2026-11-03); its `docs/external-changes.md` is history only. Its `CLAUDE.md` maps its own files |
| Verification, design or docs tooling (`.claude/`) | `CLAUDE.md` (Commands, UI/UX), the `pr-flow` and `cut-release` skills |

## Path check

```bash
for f in README.md CLAUDE.md docs/*.md; do
  grep -oE '(src|resources|\.github)/[A-Za-z0-9_./-]+' "$f" | sed 's/[.,)]*$//' | sort -u |
    while read -r p; do [ -e "$p" ] || echo "$f: missing $p"; done
done
```

The worked examples in `docs/ARCHITECTURE.md` (`0004_media_rating.ts`,
`location.*`) are hypothetical on purpose; ignore those. The plans and specs
in `docs/superpowers/` are historical records: don't rewrite their paths.

## Rules

- Everything public stays in English (see `CLAUDE.md`).
- A scripted edit (`sed`/`perl`) can silently match nothing in this CRLF
  checkout: confirm it with `git diff --stat` before saying a doc was
  updated.
- Mention the doc updates in the PR summary, one line each.
