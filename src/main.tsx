import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/cormorant-garamond/latin-300.css'
import '@fontsource/cormorant-garamond/latin-400.css'
import '@fontsource/cormorant-garamond/latin-300-italic.css'
import './index.css'
import App from './App'

/**
 * Start the birthday experience. Called by the secret door (src/gate/main.ts) once the right
 * answer has been given; this module is only downloadable after that.
 */
export function mount() {
  document.title = 'Harsu — Dream Dimension'
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
