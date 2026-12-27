import { lazy, Suspense } from 'react'

// The 3D code is a separate download, so the picture in index.html shows at once.
const Experience = lazy(() => import('./experience/Experience.jsx'))

export default function App() {
  return (
    <Suspense fallback={null}>
      <Experience />
    </Suspense>
  )
}
