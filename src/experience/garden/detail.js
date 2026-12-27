import { Box3, Matrix4 } from 'three'

const VERSIONS = ['hi', 'lo', 'far']

/**
 * Shows each area of the garden in the version its distance needs, and loads the finer versions in the
 * background, nearest area first. Reflections always use the far version.
 */
export function createDetail({ loadModel, reflected }) {
  const areas = []
  const limits = { hi: 7, lo: 30 }
  let loading = false
  let failed = false
  /** Goes up whenever something new is shown, so a kept reflection is drawn again. */
  let changes = 0

  const setLayers = (area) => {
    for (const version of VERSIONS) {
      area.versions[version]?.traverse((o) => {
        if (!o.isMesh) return
        if (version === 'far') o.layers.set(reflected)
        else o.layers.set(0)
        if (version === area.shown) o.layers.enable(0)
        else o.layers.disable(0)
      })
    }
  }

  const put = (area, version, root) => {
    area.versions[version] = area.add(version, root)
    if (!area.box) {
      // Measured in Blender's axes, the same as the eye position
      const box = new Box3().setFromObject(area.versions[version])
      area.box = box.applyMatrix4(new Matrix4().makeRotationX(Math.PI / 2))
    }
    area.shown = null
    changes++
  }

  /** The finest loaded version that is not finer than wanted, or else the next one up. */
  const best = (area, wanted) => {
    const order = [...VERSIONS.slice(VERSIONS.indexOf(wanted)), ...VERSIONS.slice(0, VERSIONS.indexOf(wanted)).reverse()]
    return order.find((v) => area.versions[v])
  }

  const wantedAt = (area, distance, slack = 0) => {
    if (distance < limits.hi + (area.shown === 'hi' ? slack : 0)) return 'hi'
    if (distance < limits.lo + (area.shown && area.shown !== 'far' ? slack : 0)) return 'lo'
    return 'far'
  }

  const load = async (area, version) => {
    loading = true
    try {
      const file = await loadModel(`${area.name}_${version}`)
      put(area, version, file.scene)
    } catch (error) {
      // The walk goes on with the version that is already there.
      failed = true
      console.warn(error)
    } finally {
      loading = false
    }
  }

  const nextMissing = () => {
    const near = [...areas].sort((a, b) => a.distance - b.distance)
    const lo = near.find((b) => !b.versions.lo)
    if (lo) return [lo, 'lo']
    const hi = limits.hi > 0 && near.find((b) => !b.versions.hi && b.distance < limits.hi + 12)
    return hi ? [hi, 'hi'] : null
  }

  return {
    limits,
    get changes() {
      return changes
    },
    add(name, add, from) {
      const area = { name, add, versions: {}, box: null, shown: null, distance: 0 }
      for (const [version, root] of Object.entries(from)) put(area, version, root)
      areas.push(area)
    },
    update(eye) {
      for (const area of areas) {
        area.distance = area.box.distanceToPoint(eye)
        const version = best(area, wantedAt(area, area.distance, 3))
        if (version === area.shown) continue
        area.shown = version
        setLayers(area)
        changes++
      }
    },
    /** Loads one missing version at a time, so the walk stays smooth. */
    loadMore() {
      if (loading || failed) return false
      const next = nextMissing()
      if (!next) return false
      load(...next)
      return true
    },
    /** Development pictures wait until every version is there. */
    async loadAll() {
      for (const area of areas) {
        for (const version of ['lo', 'hi']) if (!area.versions[version]) await load(area, version)
      }
    },
  }
}
