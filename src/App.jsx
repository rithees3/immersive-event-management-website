import { lazy, Suspense } from 'react'

// The 3D code is a separate download, so the page can show text before it arrives.
const Experience = lazy(() => import('./experience/Experience.jsx'))

export default function App() {
  return (
    <Suspense fallback={<p className="loading">Preparing the estate</p>}>
      <Experience />
    </Suspense>
  )
}
