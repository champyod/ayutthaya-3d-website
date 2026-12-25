import * as THREE from 'three'
import { edge, sites } from './siteFootprints'

// Subdivide shoreline cells. Unrefined neighbours share all edge indices
// via a centre fan, avoiding T-junctions and a second overlapping surface.

export function terrainGrid() {
  const n = 120,
    k = 12,
    stride = n * k + 1
  const vertices: number[] = [],
    indices: number[] = [],
    uv: number[] = []
  const ids = new Map<number, number>()
  const refined = new Map<number, number>()
  const key = (i: number, j: number) => j * (n + 2) + i
  function point(i: number, j: number) {
    const id = j * stride + i,
      cached = ids.get(id)
    if (cached !== undefined) return cached
    const u = i / (n * k),
      v = j / (n * k),
      idx = vertices.length / 3
    vertices.push(540 * u - 288, 0, 500 * v - 232)
    uv.push(u, 1 - v)
    ids.set(id, idx)
    return idx
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = 540 * (i + 0.5) / n - 288,
      z = 500 * (j + 0.5) / n - 232
    // The thin Phanan Choeng terrace needs 6 divisions, other banks need 4.
    if (Math.abs(edge(sites[2], x, z)) < 5.2) refined.set(key(i,j), 2)
    else if (sites.some(s => Math.abs(edge(s, x, z)) < 5.2)) refined.set(key(i,j), 3)
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i * k,
      z = j * k,
      fine = refined.has(key(i, j))
    const sides = [key(i - 1, j), key(i, j + 1), key(i + 1, j), key(i, j - 1)]
    if (!fine && sides.some(s => refined.has(s))) {
      const centre = point(x + k / 2, z + k / 2)
      let prev = point(x, z)
      for (let side = 0; side < 4; side++) {
        const step = refined.get(sides[side]) ?? k
        for (let t = step; t <= k; t += step) {
          const next = point(x + [0, t, k, k - t][side], z + [t, k, k - t, 0][side])
          indices.push(centre, prev, next)
          prev = next
        }
      }
    } else {
      const step = refined.get(key(i,j)) ?? k
      for (let a = x; a < x + k; a += step) for (let b = z; b < z + k; b += step) {
        const p = point(a, b),
          q = point(a, b + step),
          r = point(a + step, b),
          s = point(a + step, b + step)
        indices.push(p, q, r, q, s, r)
      }
    }
  }
  // Cut the two sides of each retaining wall into the same indexed mesh.
  // A shared edge always receives the same vertex, including at the end of a cut.
  const temple = sites[2]
  function wallCut(axis: 'x' | 'z', level: number) {
    const cuts = new Map<number, number>()
    const count = indices.length
    const stride = vertices.length / 3
    function distance(id: number) {
      const dx = vertices[3 * id] - temple.x, dz = vertices[3 * id + 2] - temple.z
      return (axis === 'x' ? dx * temple.c - dz * temple.s : dx * temple.s + dz * temple.c) - level
    }
    for (let i = 0; i < count; i += 3) {
      const a = indices[i], b = indices[i+1], c = indices[i+2]
      if (Math.abs(vertices[3*a]-temple.x)>45 || Math.abs(vertices[3*a+2]-temple.z)>45) continue
      for (const [u,v] of [[a,b],[b,c],[c,a]]) {
        const key = Math.min(u,v)*stride + Math.max(u,v)
        if (cuts.has(key)) continue
        const du = distance(u), dv = distance(v)
        if (du*dv >= 0 || Math.min(Math.abs(du), Math.abs(dv)) < 0.00005) continue
        const t = du/(du-dv)
        const x = vertices[3*u] + t*(vertices[3*v]-vertices[3*u])
        const z = vertices[3*u+2] + t*(vertices[3*v+2]-vertices[3*u+2])
        const along = axis === 'x' ? (x-temple.x)*temple.s+(z-temple.z)*temple.c
                                  : (x-temple.x)*temple.c-(z-temple.z)*temple.s
        if (axis === 'x' ? along < -16 || along > 21 : along < -11 || along > 15) continue
        cuts.set(key,vertices.length/3)
        vertices.push(x,0,z)
        uv.push((x+288)/540,1-(z+232)/500)
      }
    }
    // Splitting one edge at a time also handles cuts that end mid-cell.
    for (let i=0; i<indices.length; i+=3) {
      for (let j=0; j<3; j++) {
        const u=indices[i+j], v=indices[i+(j+1)%3], w=indices[i+(j+2)%3]
        const mid=cuts.get(Math.min(u,v)*stride+Math.max(u,v))
        if (mid === undefined) continue
        indices[i]=u
        indices[i+1]=mid
        indices[i+2]=w
        indices.push(mid,v,w)
        i-=3
        break
      }
    }
  }
  for (const x of [-9.05,-9.55]) wallCut('x',x)
  for (const z of [-14.65,-15.15,19.45,19.95]) wallCut('z',z)

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  return geo
}
