import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

import { HeliaProvider } from './contexts/HeliaContext.tsx'
import { OrbitDBProvider } from './contexts/OrbitDBContext.tsx'
import { ThemeProvider } from './contexts/ThemeContext.tsx'
import { UIProvider } from './contexts/UIContext.tsx'
import { RepoProvider } from './contexts/RepoContext.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HeliaProvider>
      <OrbitDBProvider>
        <ThemeProvider defaultTheme="dark" storageKey="dagit-theme">
          <UIProvider>
            <RepoProvider>
              <App />
            </RepoProvider>
          </UIProvider>
        </ThemeProvider>
      </OrbitDBProvider>
    </HeliaProvider>
  </StrictMode>,
)
