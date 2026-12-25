import { Box3, Matrix4 } from 'three'

const VERSIONS = ['hi', 'lo', 'far']

/**
 * Shows each building in the version its distance needs, and loads the finer versions in the
 * background, nearest building first. Reflections always use the far version.
 */
export function createDetail({ loadModel, reflected }) {
  const buildings = []
  const limits = { hi: 7, lo: 30 }
  let loading = false
  let failed = false
  /** Goes up whenever something new is shown, so a kept reflection is drawn again. */
  let changes = 0

  const setLayers = (building) => {
    for (const version of VERSIONS) {
      building.versions[version]?.traverse((o) => {
        if (!o.isMesh) return
        if (version === 'far') o.layers.set(reflected)
        else o.layers.set(0)
        if (version === building.shown) o.layers.enable(0)
        else o.layers.disable(0)
      })
    }
  }

  const put = (building, version, root) => {
    building.versions[version] = building.add(version, root)
    if (!building.box) {
      // Measured in Blender's axes, the same as the eye position
      const box = new Box3().setFromObject(building.versions[version])
      building.box = box.applyMatrix4(new Matrix4().makeRotationX(Math.PI / 2))
    }
    building.shown = null
    changes++
  }

  /** The finest loaded version that is not finer than wanted, or else the next one up. */
  const best = (building, wanted) => {
    const order = [...VERSIONS.slice(VERSIONS.indexOf(wanted)), ...VERSIONS.slice(0, VERSIONS.indexOf(wanted)).reverse()]
    return order.find((v) => building.versions[v])
  }

  const wantedAt = (building, distance, slack = 0) => {
    if (distance < limits.hi + (building.shown === 'hi' ? slack : 0)) return 'hi'
    if (distance < limits.lo + (building.shown && building.shown !== 'far' ? slack : 0)) return 'lo'
    return 'far'
  }

  const load = async (building, version) => {
    loading = true
    try {
      const file = await loadModel(`${building.name}_${version}`)
      // A hall may have been closed while its finer version was on the way.
      if (!buildings.includes(building)) return
      put(building, version, file.scene)
    } catch (error) {
      // The walk goes on with the version that is already there.
      failed = true
      console.warn(error)
    } finally {
      loading = false
    }
  }

  const nextMissing = () => {
    const near = [...buildings].sort((a, b) => a.distance - b.distance)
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
    add(name, add, from, inside) {
      const building = { name, add, inside, versions: {}, box: null, shown: null, distance: 0 }
      for (const [version, root] of Object.entries(from)) put(building, version, root)
      buildings.push(building)
    },
    remove(name) {
      buildings.splice(buildings.findIndex((b) => b.name === name), 1)
    },
    update(eye, insideHall) {
      for (const building of buildings) {
        building.distance = building.box.distanceToPoint(eye)
        const hidden = insideHall && !building.inside
        const version = best(building, hidden ? 'far' : wantedAt(building, building.distance, 3))
        if (version === building.shown) continue
        building.shown = version
        setLayers(building)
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
      for (const building of buildings) {
        for (const version of ['lo', 'hi']) if (!building.versions[version]) await load(building, version)
      }
    },
  }
}
