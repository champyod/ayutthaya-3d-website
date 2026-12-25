import * as THREE from 'three'
import { fbm, hash2 } from './noise'
import { sites, edge } from './siteFootprints'
import type { StopCameraTables } from './cameraRig'

type V = [number, number, number]
type Plant = { x:number; y:number; z:number; height:number; width:number; seed:number }
type Kind = 'grove' | 'palm' | 'reeds'
const tau = Math.PI*2

// Each plant type uses a single coloured mesh, shared by every instance.
function plantShape(kind:Kind) {
  const positions:number[] = [], colors:number[] = []
  const lobes: {start:number;end:number;cx:number;cy:number;cz:number;r:number;h:number}[]=[]
  const tint = new THREE.Color()
  function tri(a:V,b:V,c:V,color:number) {
    tint.setHex(color)
    for (const p of [a,b,c]) {
      const shade = 0.54 + Math.max(0,p[1])*0.57
      positions.push(...p)
      colors.push(tint.r*shade,tint.g*shade,tint.b*shade)
    }
  }
  function ring(i:number,n:number,r:number,h:number):V {
    const t=i*tau/n
    return [r*Math.cos(t),h,r*Math.sin(t)]
  }
  if (kind==='reeds') {
    for(let i=0;i<9;i++) {
      const a=i*2.4, h=0.42+0.58*hash2(i,4), d=0.35+0.6*(1-h)
      const x=Math.sin(a), z=Math.cos(a)
      tri([0.17*x-0.085*z,-0.17,0.17*z+0.085*x],
          [0.17*x+0.085*z,-0.17,0.17*z-0.085*x],
          [x*d+0.13,h,z*d],i%3 ? 0x8ca059 : 0xbdb46c)
    }
  } else {
    const palm=kind==='palm'
    const trunk=palm ? 0.92 : 0.53
    for(let i=0;i<5;i++){
      const p=ring(i,5,0.06,-0.08), q=ring(i+1,5,0.06,-0.08)
      const a=ring(i,5,0.035,trunk), b=ring(i+1,5,0.035,trunk)
      tri(p,a,q,0x815a37)
      tri(a,b,q,0x815a37)
    }
    if(palm) {
      for(let i=0;i<10;i++){
        // Fold each frond around its midrib, tapering to a bowed tip.
        const h=0.945+hash2(i,52)*0.115
        const col=i%2 ? 0x87a64e : 0x587f3c
        const base:V=[0,0.91,0]
        const ridge=ring(i,10,0.46,h)
        const a=ring(i-0.44,10,0.44,h-0.045), b=ring(i+0.44,10,0.44,h-0.045)
        const c=ring(i-0.22,10,0.78,h-0.085), d=ring(i+0.22,10,0.78,h-0.085)
        const tip=ring(i,10,0.9+hash2(i,6)*0.14,h-0.135-hash2(i,18)*0.12)
        tri(base,a,ridge,col)
        tri(base,ridge,b,col)
        tri(a,c,ridge,col)
        tri(ridge,d,b,col)
        tri(c,tip,ridge,col)
        tri(ridge,tip,d,col)
      }
    } else {
      // Offset clusters meet at the trunk and break up the crown silhouette.
      const lobe=new THREE.IcosahedronGeometry(1,0)
      const vertices=lobe.attributes.position
      function crown(cx:number,cy:number,cz:number,r:number,h:number,leaf:number){
        const start=positions.length/3
        for(let i=0;i<vertices.count;i++){
          const dx=vertices.getX(i), dy=vertices.getY(i), dz=vertices.getZ(i)
          const radius=r*(1+0.09*Math.sin(dx*6+dz*2+cy*4))
          const shade=0.83+dy*0.31+0.12*Math.sin(dx*13+dz*17+cx*9)
          tint.setHex(leaf)
          positions.push(cx+dx*radius,cy+dy*h,cz+dz*radius)
          colors.push(tint.r*shade,tint.g*shade,tint.b*shade)
        }
        lobes.push({start,end:positions.length/3,cx,cy,cz,r,h})
      }
      crown(-0.43,0.55,0.25,0.64,0.20,0x526f39)
      crown(0.43,0.58,-0.27,0.65,0.235,0x526e37)
      crown(0.28,0.685,0.44,0.62,0.205,0x6f8a43)
      crown(-0.37,0.74,-0.4,0.62,0.21,0x658745)
      crown(0.06,0.84,0.02,0.66,0.205,0x819b4e)
      lobe.dispose()
    }
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  // Blend radial and face normals for a soft canopy with a faceted outline.
  const normal=geo.attributes.normal
  const n=new THREE.Vector3(), face=new THREE.Vector3()
  for(const l of lobes) for(let i=l.start;i<l.end;i++){
    n.set((positions[3*i]-l.cx)/(l.r*l.r), (positions[3*i+1]-l.cy)/(l.h*l.h), (positions[3*i+2]-l.cz)/(l.r*l.r))
    face.fromBufferAttribute(normal,i)
    n.normalize().lerp(face,0.14).normalize()
    normal.setXYZ(i,n.x,n.y,n.z)
  }
  return geo
}

function plantBatch(kind:Kind, plants:Plant[], shape:THREE.BufferGeometry, material:THREE.MeshLambertMaterial) {
  const mesh = new THREE.InstancedMesh(shape,material,plants.length)
  const dummy=new THREE.Object3D(), color=new THREE.Color()
  mesh.name='floodplain-'+kind
  plants.forEach((p,i)=>{
    dummy.position.set(p.x,p.y,p.z)
    dummy.rotation.y=p.seed*tau
    dummy.scale.set(p.width,p.height,p.width*(0.82+0.32*p.seed))
    dummy.updateMatrix()
    mesh.setMatrixAt(i,dummy.matrix)
    color.setRGB(0.6+0.49*p.seed,0.68+0.31*hash2(p.x,p.z),0.64+0.34*(1-p.seed))
    mesh.setColorAt(i,color)
  })
  return mesh
}

// Protect camera approaches as well as sight lines at each stop.
function viewCorridors(tables:StopCameraTables) {
  const lines: {a:THREE.Vector3; d:THREE.Vector3; inv:number; radius:number}[]=[]
  function add(a:THREE.Vector3,b:THREE.Vector3,radius:number){
    const d=b.clone().sub(a)
    lines.push({a,d,inv:1/Math.max(0.001,d.x*d.x+d.z*d.z),radius})
  }
  tables.camPos.forEach((p,i)=>{
    if(i) add(tables.camPos[i-1],p,5)
    if(!i || !p.equals(tables.camPos[i-1])) add(p,tables.lookAt[i],6)
  })
  return (p:Plant)=>lines.some(({a,d,inv,radius})=>{
    const x=p.x-a.x,z=p.z-a.z
    const t=Math.min(1,Math.max(0,(x*d.x+z*d.z)*inv))
    return a.y+t*d.y < p.y+p.height+2 && (x-t*d.x)**2+(z-t*d.z)**2 < (radius+p.width)**2
  })
}

// A seamless 12 m tile for small soil clumps, dry blades and fine grit.
// Keep large-scale colour and contact shade on the unique landscape UVs.
function soilTile(sample:(x:number,y:number)=>number) {
  const n=256, data=new Uint8Array(n*n)
  for(let y=0;y<n;y++) for(let x=0;x<n;x++){
    let value=124+56*(hash2(x,y)-0.5)
    for(const step of [32,16,8,4]){
      const i=Math.floor(x/step), j=Math.floor(y/step), m=n/step
      const u=THREE.MathUtils.smoothstep(x%step,0,step)
      const v=THREE.MathUtils.smoothstep(y%step,0,step)
      const row=(k:number)=>THREE.MathUtils.lerp(sample(i,k),sample((i+1)%m,k),u)
      value+=58*(THREE.MathUtils.lerp(row(j),row((j+1)%m),v)-0.5)
    }
    data[y*n+x]=THREE.MathUtils.clamp(value,0,255)
  }
  for(let i=0;i<1250;i++){
    const x=Math.floor(hash2(i,51)*n), y=Math.floor(hash2(i,54)*n)
    const length=2+hash2(i,55)*4, angle=tau*hash2(i,56)
    for(let j=0;j<length;j++){
      const u=(x+Math.round(Math.cos(angle)*j)+n)%n
      const v=(y+Math.round(Math.sin(angle)*j)+n)%n
      data[v*n+u]=i%3 ? 196 : 59
    }
  }
  const tile=new THREE.DataTexture(data,n,n,THREE.RedFormat)
  tile.wrapS=tile.wrapT=THREE.RepeatWrapping
  tile.repeat.set(540/12,500/12)
  tile.generateMipmaps=true
  tile.minFilter=THREE.LinearMipmapLinearFilter
  tile.magFilter=THREE.LinearFilter
  tile.needsUpdate=true
  return tile
}

export function buildFloodplain(terrain:THREE.BufferGeometry, tables:StopCameraTables) {
  const group=new THREE.Group()
  const plants:Record<Kind,Plant[]>={grove:[],palm:[],reeds:[]}
  const obstructs=viewCorridors(tables)
  const pos=terrain.getAttribute('position'), index=terrain.getIndex()!
  // Area-weighted sampling on rendered triangles keeps the roots on the
  // actual bank, including the seams between grid resolutions.
  for(let i=0;i<index.count;i+=3){
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
    const x0=pos.getX(a),z0=pos.getZ(a)
    const bx=pos.getX(b)-x0, bz=pos.getZ(b)-z0,cx=pos.getX(c)-x0,cz=pos.getZ(c)-z0
    const area=Math.abs(bx*cz-bz*cx)*0.5
    const low=Math.min(pos.getY(a),pos.getY(b),pos.getY(c))
    if(Math.max(pos.getY(a),pos.getY(b),pos.getY(c))<0.1) continue
    const count=Math.floor(area*(low<1.65 ? 0.36 : 0.009)+hash2(i,6))
    for(let j=0;j<count;j++){
      const id=i*17+j, s=Math.sqrt(hash2(id,9)), u=s*hash2(id,11),v=s-u
      const x=x0+u*bx+v*cx,z=z0+u*bz+v*cz
      const y=(1-s)*pos.getY(a)+u*pos.getY(b)+v*pos.getY(c)
      if(y<0.12 || x < -282 || x>246 || z < -226 || z>262) continue
      const seed=hash2(id,3), patch=fbm(x*0.037,z*0.037,3)
      const grass=y<1.68
      if(!grass && low<1.65) continue
      if(patch+0.28*hash2(id,13)<(grass ? 0.54 : 0.615)) continue
      const kind:Kind=grass?'reeds':hash2(id,8)<0.105?'palm':'grove'
      const height=grass ? 0.39+seed*0.86 : (kind==='palm'?8:3.4)+hash2(id,41)*7.2
      const width=grass ? 0.65+seed*0.85 : height*(kind==='palm'?0.28:0.35+seed*0.20)
      if(sites.some(site=>edge(site,x,z)<width+(grass?1.5:6))) continue
      const plant={x,y,z,height,width,seed}
      if(!grass && obstructs(plant)) continue
      plants[kind].push(plant)
    }
  }
  const material=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})
  // A world-sized batch would submit all plants even for close-ups.
  // Independent bounding spheres let Three skip sectors outside the frame.
  const batches:THREE.InstancedMesh[]=[]
  const shapes:THREE.BufferGeometry[]=[]
  for (const kind of ['grove','palm','reeds'] as const) {
    const shape=plantShape(kind)
    shapes.push(shape)
    const cells=new Map<number,Plant[]>()
    for(const p of plants[kind]){
      const col=Math.floor((p.x+288)/135), row=Math.floor((p.z+232)/125)
      const id=kind==='palm' ? 0 : row*4+col
      const cell=cells.get(id) ?? []
      cell.push(p)
      cells.set(id,cell)
    }
    for(const cell of cells.values()) batches.push(plantBatch(kind,cell,shape,material))
  }
  group.add(...batches)

  // A single baked colour map gives tree contact shade without shadow passes.
  // Cache the integer noise lattice used by both layers and the tile.
  const lattice=new Float64Array(256*256)
  for(let k=0;k<lattice.length;k++) lattice[k]=hash2(k%256,k>>8)
  const sample=(x:number,y:number)=>lattice[y*256+x]
  function patches(x:number,y:number) {
    let sum=0
    for(let weight=0.5;weight>=0.125;weight*=0.5){
      const i=Math.floor(x),j=Math.floor(y)
      const u=THREE.MathUtils.smoothstep(x-i,0,1),v=THREE.MathUtils.smoothstep(y-j,0,1)
      const a=THREE.MathUtils.lerp(sample(i,j),sample(i+1,j),u)
      const b=THREE.MathUtils.lerp(sample(i,j+1),sample(i+1,j+1),u)
      sum+=weight*THREE.MathUtils.lerp(a,b,v)
      x*=2.02
      y*=2.02
    }
    return sum
  }
  const n=512, pixels=new Uint8Array(n*n*4)
  for(let j=0;j<n;j++) for(let i=0;i<n;i++) {
    const k=(j*n+i)*4
    const a=patches(i*0.043,j*0.043), grain=hash2(i,j)*25
    const dry=THREE.MathUtils.smoothstep(patches(i*0.115,j*0.097),0.38,0.74)
    pixels[k]=Math.min(255,128+100*a+grain+38*dry)
    pixels[k+1]=Math.min(255,170+82*a+grain-36*dry)
    pixels[k+2]=Math.min(255,148+95*a+grain-33*dry)
    pixels[k+3]=255
  }
  for(const p of [...plants.grove,...plants.palm]){
    const cx=(p.x+288)*n/540-0.5, cy=(268-p.z)*n/500-0.5
    const r=p.width*1.32
    for(let j=Math.max(0,Math.floor(cy-r));j<=Math.min(n-1,cy+r);j++)
      for(let i=Math.max(0,Math.floor(cx-r));i<=Math.min(n-1,cx+r);i++){
        const f=Math.max(0,1-((i-cx)**2+(j-cy)**2)/(r*r))
        for(let c=0;c<3;c++)pixels[4*(j*n+i)+c]*=1-0.65*f*f
      }
  }
  const map=new THREE.DataTexture(pixels,n,n)
  map.generateMipmaps=true
  map.minFilter=THREE.LinearMipmapLinearFilter
  map.magFilter=THREE.LinearFilter
  map.needsUpdate=true
  const soil=soilTile(sample)
  return {group,map,soil,dispose(){
    soil.dispose()
    for(const b of batches) b.dispose()
    for(const shape of shapes) shape.dispose()
    material.dispose()
    map.dispose()
  }}
}
