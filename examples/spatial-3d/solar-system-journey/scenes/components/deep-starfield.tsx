import {useMemo, useRef} from 'react';
import * as THREE from 'three';
import {useFrame, useThree} from '@react-three/fiber';
import {hashSeed, seededRandom} from '../../src/code-scene/cinematic/camera';

type Star = {position: [number, number, number]; size: number; alpha: number; color: [number, number, number]};

/** 固定在相机周围的远景星场：星点来自固定种子，不产生随飞行的明显视差。 */
export function DeepStarfield({seed = 'solar-system-look-v2', radius = 2400}: {seed?: string; radius?: number}) {
  const group = useRef<THREE.Group>(null);
  const camera = useThree(state => state.camera);
  const dpr = useThree(state => state.viewport.dpr);
  useFrame(() => {
    if (group.current) group.current.position.copy(camera.position);
  });
  const {geometry, material} = useMemo(() => {
    const random = seededRandom(hashSeed(seed));
    const stars: Star[] = [];
    const palette: Array<[number, number, number]> = [
      [0.68, 0.80, 1.0], [0.78, 0.87, 1.0], [0.95, 0.97, 1.0],
      [1.0, 0.94, 0.84], [1.0, 0.84, 0.66],
    ];
    const direction = () => {
      const theta = random() * Math.PI * 2;
      const z = random() * 2 - 1;
      const r = Math.sqrt(Math.max(0, 1 - z * z));
      return [Math.cos(theta) * r, z, Math.sin(theta) * r];
    };
    // 主星场：少量较亮星点与大量细弱远星，避免等大等亮粒子雨。
    for (let index = 0; index < 2400; index += 1) {
      const unit = direction();
      const distance = radius * (0.92 + random() * 0.16);
      const heavy = random();
      stars.push({
        position: [unit[0] * distance, unit[1] * distance, unit[2] * distance],
        size: 0.95 + heavy ** 5 * 2.8,
        alpha: 0.34 + heavy ** 2.2 * 0.64,
        color: palette[Math.floor(random() * palette.length)],
      });
    }
    // 一条极淡的银河带：把部分暗星压向一个倾斜的大圆平面。
    const normal = new THREE.Vector3(0.38, 0.82, 0.42).normalize();
    for (let index = 0; index < 1450; index += 1) {
      const unit = new THREE.Vector3(...direction());
      unit.addScaledVector(normal, -unit.dot(normal) * (0.91 + random() * 0.07)).normalize();
      const distance = radius * (0.95 + random() * 0.10);
      stars.push({
        position: [unit.x * distance, unit.y * distance, unit.z * distance],
        size: 0.62 + random() ** 3 * 0.9,
        alpha: 0.13 + random() * 0.26,
        color: random() > 0.25 ? [0.72, 0.82, 1.0] : [0.92, 0.86, 0.78],
      });
    }
    const positions = new Float32Array(stars.length * 3);
    const sizes = new Float32Array(stars.length);
    const alphas = new Float32Array(stars.length);
    const colors = new Float32Array(stars.length * 3);
    stars.forEach((star, index) => {
      positions.set(star.position, index * 3);
      sizes[index] = star.size;
      alphas[index] = star.alpha;
      colors.set(star.color, index * 3);
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    const material = new THREE.ShaderMaterial({
      uniforms: {uPixelRatio: {value: dpr}},
      vertexShader: `
        attribute float aSize;
        attribute float aAlpha;
        attribute vec3 aColor;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = aColor;
          vAlpha = aAlpha;
          gl_PointSize = aSize * uPixelRatio;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
          float core = smoothstep(1.0, 0.0, d);
          float halo = pow(core, 3.0);
          float alpha = (core * 0.42 + halo * 0.84) * vAlpha;
          gl_FragColor = vec4(vColor * (0.68 + 0.55 * halo) * (0.72 + vAlpha * 0.28), alpha);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    return {geometry, material};
  }, [seed, radius, dpr]);
  return <group ref={group}>
    <points geometry={geometry} material={material} frustumCulled={false} renderOrder={-10}/>
  </group>;
}
