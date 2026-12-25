// Custom GLSL sky dome and Bang Kaja two-tone silt-confluence water (ported from index.html section 4).
import * as THREE from 'three'

export const SKY_VERTEX_SHADER = `
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `

export const SKY_FRAGMENT_SHADER = `
          uniform vec3 uTopColor;
          uniform vec3 uHorizonColor;
          uniform vec3 uSunDir;
          uniform vec3 uSunColor;
          varying vec3 vWorldPos;
          void main() {
            vec3 dir = normalize(vWorldPos);
            float h = clamp(dir.y * 1.15, 0.0, 1.0);
            vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.58));
            float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
            col += uSunColor * pow(sunAmt, 14.0) * 0.42;
            col += uSunColor * smoothstep(0.9982, 0.9997, sunAmt) * 1.65;
            gl_FragColor = vec4(col, 1.0);
          }
        `

export const WATER_VERTEX_SHADER = `
          uniform float uTime;
          varying vec3 vWorldPos;
          void main() {
            vec3 p = position;
            float w1 = sin(p.x * 0.24 + uTime * 1.45) * cos(p.z * 0.19 - uTime * 1.1) * 0.055;
            float w2 = sin((p.x + p.z) * 0.42 - uTime * 2.1) * 0.025;
            p.y += w1 + w2;
            vec4 wp = modelMatrix * vec4(p, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `

export const WATER_FRAGMENT_SHADER = `
          uniform float uTime;
          uniform vec3 uSunDir;
          uniform vec3 uSunColor;
          uniform vec3 uSkyHorizon;
          uniform vec3 uSkyZenith;
          varying vec3 vWorldPos;

          float waveNoise(vec2 p) {
            return sin(p.x * 1.3 + uTime * 1.8) * cos(p.y * 1.5 - uTime * 1.4)
                 + 0.5 * sin(p.x * 2.9 - p.y * 2.3 + uTime * 2.6);
          }

          void main() {
            vec2 uv = vWorldPos.xz * 0.35;
            float e = 0.18;
            float h0 = waveNoise(uv);
            float hx = waveNoise(uv + vec2(e, 0.0));
            float hz = waveNoise(uv + vec2(0.0, e));
            vec3 normal = normalize(vec3((h0 - hx) * 0.16, 1.0, (h0 - hz) * 0.16));

            float inPaSak = smoothstep(52.0, 76.0, vWorldPos.x) * (1.0 - smoothstep(-6.0, 34.0, vWorldPos.z + sin(vWorldPos.x * 0.18 + uTime * 0.5) * 5.0));
            vec3 chaoPhrayaSilt = vec3(0.36, 0.28, 0.17);
            vec3 paSakWater = vec3(0.16, 0.27, 0.22);
            vec3 baseWater = mix(chaoPhrayaSilt, paSakWater, clamp(inPaSak, 0.0, 1.0));

            float eddyDist = length(vWorldPos.xz - vec2(74.0, 14.0));
            float swirl = sin(eddyDist * 0.45 - uTime * 1.6 + atan(vWorldPos.z - 14.0, vWorldPos.x - 74.0) * 3.0);
            baseWater += vec3(0.05, 0.04, 0.02) * swirl * exp(-eddyDist * 0.035);

            vec3 viewDir = normalize(cameraPosition - vWorldPos);
            float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 3.4);
            vec3 skyRef = mix(uSkyZenith, uSkyHorizon, 0.62);
            vec3 col = mix(baseWater, skyRef * 0.88, clamp(fresnel * 0.78 + 0.12, 0.0, 0.88));

            vec3 halfVec = normalize(normalize(uSunDir) + viewDir);
            float spec = pow(max(dot(normal, halfVec), 0.0), 96.0);
            float broadGlow = pow(max(dot(normal, halfVec), 0.0), 14.0);
            col += uSunColor * (spec * 1.35 + broadGlow * 0.22);

            gl_FragColor = vec4(col, 0.94);
          }
        `

export type SkyUniforms = {
  uTopColor: THREE.IUniform<THREE.Color>
  uHorizonColor: THREE.IUniform<THREE.Color>
  uSunDir: THREE.IUniform<THREE.Vector3>
  uSunColor: THREE.IUniform<THREE.Color>
}

export type WaterUniforms = {
  uTime: THREE.IUniform<number>
  uSunDir: THREE.IUniform<THREE.Vector3>
  uSunColor: THREE.IUniform<THREE.Color>
  uSkyHorizon: THREE.IUniform<THREE.Color>
  uSkyZenith: THREE.IUniform<THREE.Color>
}

export function createSkyUniforms(): SkyUniforms {
  return {
    uTopColor: { value: new THREE.Color(0x3a5f8f) },
    uHorizonColor: { value: new THREE.Color(0xf2b980) },
    uSunDir: { value: new THREE.Vector3(0.8, 0.25, 0.4).normalize() },
    uSunColor: { value: new THREE.Color(0xffd296) },
  }
}

export function createWaterUniforms(): WaterUniforms {
  return {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.8, 0.25, 0.4).normalize() },
    uSunColor: { value: new THREE.Color(0xffd394) },
    uSkyHorizon: { value: new THREE.Color(0xeab582) },
    uSkyZenith: { value: new THREE.Color(0x3a618f) },
  }
}

export function createSkyMaterial(uniforms: SkyUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: SKY_VERTEX_SHADER,
    fragmentShader: SKY_FRAGMENT_SHADER,
  })
}

export function createWaterMaterial(uniforms: WaterUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    vertexShader: WATER_VERTEX_SHADER,
    fragmentShader: WATER_FRAGMENT_SHADER,
  })
}

export function buildWaterGeometry(): THREE.PlaneGeometry {
  const waterGeo = new THREE.PlaneGeometry(540, 500, 64, 64)
  waterGeo.rotateX(-Math.PI / 2)
  waterGeo.translate(-18, 0.0, 18)
  return waterGeo
}
