import { lazy, Suspense } from 'react'
import { site } from './content/site.js'

// The 3D code is a separate download, so the page can show text before it arrives.
const Experience = lazy(() => import('./experience/Experience.jsx'))

export default function App() {
  return (
    <Suspense fallback={<div className="veil"><p className="veil__name">{site.name}</p></div>}>
      <Experience />
    </Suspense>
  )
}
