import './assets/main.css'
import './i18n'

import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { installErrorReporting } from './logging/reportErrors'
import { setUpTitleBar } from './components/TitleBar/titleBarSetup'

installErrorReporting()
setUpTitleBar()

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
