// Coordinates in each landmark's local XZ plane. Keep the dry edge inside
// masonry so the slope disappears behind the retaining wall.
type Rect = readonly [left: number, right: number, north: number, south: number]
function site(x: number, z: number, rotation: number, h: number, rect: Rect, margin: number, falloff: number, grade = 0.012) {
  return {
    x,
    z,
    rotation,
    h,
    rect,
    margin,
    falloff,
    grade,
    c: Math.cos(rotation),
    s: Math.sin(rotation)
  }
}
export const sites = [
  site(148, 152, 0.12, 2.3, [-8.1, 15, -13, 13], 0.12, 1.6),
  site(132, 86, 0.22, 2.35, [-7.6, 20, -19.5, 16], 0.12, 1.6, 0.003),
  site(106, 24, 0.46, 2.35, [-9, 27.8, -14.6, 19.4], 0.67, 1.25, -0.09),
  site(44, -15, Math.PI * 0.24, 2.4, [-20, 20, -20, 20], 0.4, 2, -0.15),
  site(-80, 46, Math.PI * 0.52, 2.35, [-24, 0.8, -30.8, 21], 0.6, 3),
  site(-195, -74, 0, 2.6, [-33, 17.45, -21.2, 21.2], 0.1, 1.45),
]
type Site = typeof sites[number]

export function edge(site: Site, x: number, z: number): number {
  const dx = x - site.x,
    dz = z - site.z
  const a = dx * site.c - dz * site.s,
    b = dx * site.s + dz * site.c
  const [l, r, n, s] = site.rect
  if (site === sites[3]) {
    // Three's six-sided cylinder has its first vertex on +Z.
    return Math.max(Math.abs(a), Math.abs(a) * 0.5 + Math.abs(b) * Math.sqrt(0.75)) - 20 * Math.sqrt(0.75)
  }
  const u = Math.max(l - a, a - r),
    v = Math.max(n - b, b - s)
  return u > 0 && v > 0 ? Math.sqrt(u * u + v * v) : Math.max(u, v)
}

function ramp(t: number) {
  const u = Math.min(1, Math.max(0, t))
  return u*u*(3-2*u)
}

export function gradeSite(x: number, z: number, ground: number): number {
  for (const site of sites) {
    if (Math.abs(x - site.x) > 52 || Math.abs(z - site.z) > 52) continue
    const dist = edge(site,x,z)
    if (dist > 10) continue
    const dx=x-site.x, dz=z-site.z
    const a=dx*site.c-dz*site.s, b=dx*site.s+dz*site.c
    const dry = ramp(ground/2)
    const top = site.h+site.grade
    let margin=site.margin
    let width=site.falloff+(6-site.falloff)*dry
    if (site === sites[2]) {
      // The stone walls cover only the river end of the north and south sides.
      // Drop the fill within the 0.6-wide masonry, leaving the paving supported.
      const retained = 1-ramp((a-12.2)/1.4)
      margin += (0.05-margin)*retained
      width += (0.5-width)*retained
    } else if (site === sites[3]) {
      margin -= 1.8*ramp(-ground/1.5)
    } else {
      // Blend around the end of each quay. Bare earth slopes into the channel
      // more gradually than the fill immediately behind a brick facing.
      const run = site===sites[0] ? 13 : site===sites[1] ? 14 : 21
      const side = site===sites[4] || site===sites[5] ? 1 : -1
      const front = side>0 ? site.rect[1] : site.rect[0]
      const pastEnd = site===sites[4] ? Math.abs(b-8.5)-6.65 : Math.abs(b)-run
      const exposed = Math.max(ramp(pastEnd/3),ramp((front-a)*side/4))
      const curve = Math.sin(x*0.43+z*0.18) + 0.55*Math.sin(z*0.62-x*0.31)
      width += exposed*(1-dry)*(4.6+curve)
    }
    if (dist >= margin+width) continue
    return top+(ground-top)*ramp((dist-margin)/width)
  }
  return ground
}

// Only bring the shore-side traffic inward at the four projecting jetties.
// u is arc-length progress along boatSpline. Preserve the centreline camera.

export function channelLane(u: number, offset: number): number {
  const distance = offset > 0 ? Math.min(Math.abs(u - 0.121), Math.abs(u - 0.232), Math.abs(u - 0.336)) : Math.abs(u - 0.895)
  const t = Math.max(0, Math.min(1, (distance - 0.023) / 0.035))
  return offset * (0.38 + 0.62 * t * t * (3 - 2 * t))
}
