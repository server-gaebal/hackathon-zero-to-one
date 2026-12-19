import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { readSupabaseConfig } from './config/supabase-config'
import { createPreviewDemoEntryRepository } from './features/demo-board/preview-demo-entry-repository'
import { createSupabaseDemoEntryRepository } from './features/demo-board/supabase-demo-entry-repository'
import { createSupabaseClient } from './lib/supabase'
import './styles.css'

const configuration = readSupabaseConfig({
  VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
  VITE_SUPABASE_PUBLISHABLE_KEY: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
})
const repository =
  configuration.mode === 'live'
    ? createSupabaseDemoEntryRepository(createSupabaseClient(configuration))
    : createPreviewDemoEntryRepository()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App
      repository={repository}
      mode={configuration.mode === 'live' ? 'live' : 'preview'}
      configurationMessage={configuration.mode === 'invalid' ? configuration.message : undefined}
    />
  </StrictMode>,
)
