import { lazy, Suspense } from 'react'

// The 3D code is a separate download, so the page can show text before it arrives.
const SetupCheck = lazy(() => import('./experience/SetupCheck.jsx'))

export default function App() {
  return (
    <Suspense fallback={<p className="loading">Loading 3D…</p>}>
      <SetupCheck />
    </Suspense>
  )
}
