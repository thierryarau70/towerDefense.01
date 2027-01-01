import * as THREE from 'three'
import type { World } from '../core/World'
import type { BuildingId } from '../data/types'
import { BALANCE } from '../data/balance'
import { NIGHT } from '../data/daynight'
import type { PoiKind } from '../core/WorldMap'
import { surface } from './ground'
import { SHARED } from './materials'

const WARM: Partial<Record<BuildingId, [number, string]>> = {
  castelo: [15, '#ff9d4a'], torre_fogo: [9, '#ff7a2e'], torre_magica: [8, '#8f7bff'], torre_arqueiros: [4.2, '#ffa95a'], portao: [5, '#ffa04a'], ferreiro: [5, '#ff7d35'], templo: [6, '#ffd98a'], quartel: [4.5, '#ffa95a'], torre_eletrica: [5, '#7fb8ff'],
}
/** pontos do mapa com fogueira ou tochas acesas */
const FIRE: Partial<Record<PoiKind, number>> = { acampamento: 7, fogueira: 8, forja: 6, lenha: 5, mina: 4 }
const M = new THREE.Matrix4()

/** Poças de luz no chão durante a noite: muito mais baratas que luzes reais e mostram onde as torres enxergam. */
export class LightPools {
  /** tochas fixas da beira da estrada */
  posts: { x: number; z: number }[] = []
  private mesh: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>

  constructor(scene: THREE.Scene, private cap = 90) {
    const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      uniforms: { uTime: SHARED.uTime, uNight: SHARED.uNight }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
      vertexShader: 'varying vec2 vP; varying vec3 vC; varying float vI; void main(){ vP = position.xz; vC = instanceColor; vI = float(gl_InstanceID); gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 vP; varying vec3 vC; varying float vI; uniform float uTime; uniform float uNight;
void main(){ float d = length(vP); if (d > 1.) discard; float f = .86 + .09 * sin(uTime * 9. + vI * 3.) * sin(uTime * 5.3 + vI) + .05 * sin(uTime * 17. + vI * 5.);
  gl_FragColor = vec4(vC * pow(1. - d, 1.7) * .5 * uNight * f, 1.);
  #include <colorspace_fragment>
}`,
    }), cap)
    this.mesh.setColorAt(0, new THREE.Color())
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = -5
    this.mesh.visible = false
    scene.add(this.mesh)
  }

  update(w: World, extra: { x: number; z: number; r: number } | null) {
    this.mesh.visible = SHARED.uNight.value > 0.02
    if (!this.mesh.visible) return
    let n = 0
    const c = new THREE.Color()
    const put = (x: number, z: number, r: number, color: string) => {
      if (n >= this.cap) return
      this.mesh.setMatrixAt(n, M.makeScale(r, 1, r).setPosition(x, surface(w.map, x, z) + 0.14, z))
      this.mesh.setColorAt(n++, c.set(color))
    }
    for (const q of this.posts) put(q.x, q.z, 5.5, '#ff9a42')
    if (extra) put(extra.x, extra.z, extra.r, '#ffb35c')
    for (const p of w.map.pois) if (FIRE[p.kind]) put(p.x, p.z, FIRE[p.kind]!, '#ff8c3a')
    for (const b of w.buildings) {
      if (!b.ready) continue
      if (b.type === 'braseiro') put(b.x, b.z, NIGHT.brazier(b.level), '#ff8c3a')
      else if (b.type === 'posto') put(b.x, b.z, BALANCE.fortress.outpostLight, '#ffb35c')
      else {
        const k = WARM[b.type]
        if (k) put(b.x, b.z, k[0], k[1])
      }
    }
    this.mesh.count = n
    this.mesh.instanceMatrix.needsUpdate = true
    this.mesh.instanceColor!.needsUpdate = true
  }

  dispose() {
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
    this.mesh.dispose()
  }
}
