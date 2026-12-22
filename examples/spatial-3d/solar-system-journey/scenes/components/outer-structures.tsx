import {useMemo, useRef} from 'react';
import * as THREE from 'three';
import {useFrame} from '@react-three/fiber';
import {useSceneContext} from '../../src/code-scene/context';
import {hashSeed, seededRandom} from '../../src/code-scene/cinematic/camera';

function softDot() {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (x + 0.5) / size * 2 - 1;
      const dy = (y + 0.5) / size * 2 - 1;
      const glow = Math.max(0, 1 - Math.hypot(dx, dy));
      const index = (y * size + x) * 4;
      data[index] = 255; data[index + 1] = 255; data[index + 2] = 255;
      data[index + 3] = Math.round(255 * glow * glow);
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.needsUpdate = true;
  return texture;
}

/** 稀疏冰质天体带：固定种子位置、逐点尺寸/亮度差异，只做极慢整体转动。 */
export function DistantField({count, innerRadius, outerRadius, thickness, seed, size, opacity = 0.8,
  warm = 0, colorA = '#9fb8db', colorB = '#d8dfec', spin = 0.001, shape = 'disk',
  maxPointSize = 8}: {
  count: number; innerRadius: number; outerRadius: number; thickness: number; seed: string;
  size: number; opacity?: number; warm?: number; colorA?: string; colorB?: string; spin?: number;
  shape?: 'disk' | 'shell'; maxPointSize?: number;
}) {
  const group = useRef<THREE.Group>(null);
  const {elapsedSeconds} = useSceneContext();
  const dot = useMemo(softDot, []);
  const geometry = useMemo(() => {
    const random = seededRandom(hashSeed(seed));
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const a = new THREE.Color(colorA), b = new THREE.Color(colorB), hot = new THREE.Color('#e8cda5');
    for (let i = 0; i < count; i += 1) {
      const theta = random() * Math.PI * 2;
      if (shape === 'shell') {
        const phi = Math.acos(2 * random() - 1);
        const radius = innerRadius + Math.cbrt(random()) * (outerRadius - innerRadius);
        positions[i * 3] = Math.sin(phi) * Math.cos(theta) * radius;
        positions[i * 3 + 1] = Math.cos(phi) * radius;
        positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * radius;
      } else {
        const radius = Math.sqrt(innerRadius * innerRadius
          + random() * (outerRadius * outerRadius - innerRadius * innerRadius));
        positions[i * 3] = Math.cos(theta) * radius;
        positions[i * 3 + 1] = (random() - 0.5) * thickness;
        positions[i * 3 + 2] = Math.sin(theta) * radius;
      }
      const c = a.clone().lerp(b, random()).lerp(hot, Math.max(0, warm) * (0.4 + 0.6 * random()));
      colors.set([c.r, c.g, c.b], i * 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geometry;
  }, [count, innerRadius, outerRadius, thickness, seed, colorA, colorB, warm, shape]);
  useFrame(() => {
    if (group.current) group.current.rotation.y = elapsedSeconds * spin;
  });
  return <group ref={group}>
    <points geometry={geometry}>
      <pointsMaterial map={dot} vertexColors size={size} sizeAttenuation transparent
        opacity={opacity} depthWrite={false} alphaTest={0.01}
        onBeforeCompile={shader => {
          shader.uniforms.m2vMaxPoint = {value: maxPointSize};
          shader.vertexShader = 'uniform float m2vMaxPoint;\n' + shader.vertexShader.replace(
            '#include <logdepthbuf_vertex>',
            'gl_PointSize = min(gl_PointSize, m2vMaxPoint);\n#include <logdepthbuf_vertex>');
        }}/>
    </points>
  </group>;
}

const VEIL_VERTEX = `
varying vec3 vNormal;
varying vec3 vWorld;
varying vec3 vCenter;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vCenter = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const VEIL_FRAGMENT = `
uniform vec3 uColor;
uniform float uRadius;
uniform float uOpacity;
uniform float uLive;
varying vec3 vNormal;
varying vec3 vWorld;
varying vec3 vCenter;
float hash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
    f.z);
}
void main() {
  vec3 viewDir = normalize(cameraPosition - vWorld);
  vec3 outward = normalize(vWorld - vCenter);
  float facing = clamp(dot(outward, viewDir), 0.0, 1.0);
  // 只有背向观察者的掠射边缘留下极薄密度变化；不把边界画成发光球壳。
  float limb = pow(1.0 - facing, 1.7);
  float waviness = 0.78 + 0.22 * noise(outward * 7.0);
  float side = 0.55 + 0.45 * smoothstep(-0.7, 0.7, dot(normalize(vNormal), normalize(vec3(-0.6, 0.25, 0.4))));
  float alpha = limb * waviness * side * uOpacity * uLive;
  if (alpha < 0.002) discard;
  gl_FragColor = vec4(uColor * (0.62 + 0.38 * limb), alpha);
}`;

/** 日球层顶：近似边界的极淡密度膜，只在外部回望时渐显，不是硬轮廓球。 */
export function HeliopauseVeil({radius, opacity, live}: {radius: number; opacity: number; live: number}) {
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms: {
      uColor: {value: new THREE.Color('#5d8fc9')},
      uRadius: {value: radius},
      uOpacity: {value: opacity},
      uLive: {value: live},
    },
    vertexShader: VEIL_VERTEX,
    fragmentShader: VEIL_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  }), [radius, opacity]);
  useFrame(() => {
    material.uniforms.uLive.value = live;
  });
  return <mesh material={material}>
    <sphereGeometry args={[radius, 96, 64]}/>
  </mesh>;
}
