import { usesOwnTitleBar } from './titleBarSetup'
import './TitleBar.css'

/**
 * The window's drag strip on Windows: the native title bar is hidden (it
 * repeated the logo and name the sidebar already shows) and the system's
 * caption buttons sit over this strip's right end. Empty on purpose, except
 * a DEV mark so a dev window isn't mistaken for the installed app.
 */
export function TitleBar(): JSX.Element | null {
  if (!usesOwnTitleBar()) return null
  return (
    <div className="app-titlebar" aria-hidden="true">
      {import.meta.env.DEV && <span className="app-titlebar-dev">DEV</span>}
    </div>
  )
}
