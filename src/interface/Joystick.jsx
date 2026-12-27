import { useRef } from 'react'

const REACH = 44

/** Thumb control for touch screens: push it to walk, sideways to step aside. */
export function Joystick({ control }) {
  const knob = useRef(null)
  const held = useRef(null)

  const set = (x, y) => {
    const d = Math.hypot(x, y)
    const k = d > REACH ? REACH / d : 1
    knob.current.style.transform = `translate(${x * k}px, ${y * k}px)`
    // A small dead zone keeps a resting thumb from drifting.
    const strength = Math.max(0, Math.min(1, d / REACH) - 0.14) / 0.86
    const stick = control.walker?.input.stick
    if (stick) Object.assign(stick, d ? { x: (x / d) * strength, y: (-y / d) * strength } : { x: 0, y: 0 })
  }
  const release = () => {
    held.current = null
    set(0, 0)
  }

  return (
    <div
      className="stick"
      aria-hidden="true"
      onPointerDown={(e) => {
        const box = e.currentTarget.getBoundingClientRect()
        e.currentTarget.setPointerCapture(e.pointerId)
        held.current = { id: e.pointerId, x: box.left + box.width / 2, y: box.top + box.height / 2 }
        set(e.clientX - held.current.x, e.clientY - held.current.y)
      }}
      onPointerMove={(e) => {
        if (held.current?.id === e.pointerId) set(e.clientX - held.current.x, e.clientY - held.current.y)
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      <span ref={knob} />
    </div>
  )
}
