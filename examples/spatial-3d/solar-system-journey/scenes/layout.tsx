import * as THREE from 'three';

export type Placement = {radius: number; orbit: number; angle: number; parent?: string;
  /** 可选轨道倾角高度；用于把前景卫星放进土星 hero 的画面。 */ height?: number};
/** 单一稳定的展示坐标系。
 *
 * 球体半径、轨道距离和方位角均为可读性服务，不是真实比例。内行星各自保留
 * 独立观察区，主带移到所有内行星之外；外行星继续沿单调外扩的螺旋排布。
 * 卫星的角度是世界方向角，`positionOf` 把它当作相对母星的偏移方向。
 */
export const LAYOUT: Record<string, Placement> = {
  sun: {radius: 2.2, orbit: 0, angle: 0},
  mercury: {radius: 0.42, orbit: 10, angle: 0.12},
  venus: {radius: 0.78, orbit: 18, angle: 1.06},
  earth: {radius: 0.85, orbit: 27, angle: 2.15},
  moon: {radius: 0.23, orbit: 3.0, angle: 2.15, parent: 'earth'},
  mars: {radius: 0.61, orbit: 36, angle: 3.10},
  ceres: {radius: 0.3, orbit: 47, angle: 4.12},
  jupiter: {radius: 2.2, orbit: 66, angle: 5.20},
  europa: {radius: 0.27, orbit: 6.0, angle: 3.0, parent: 'jupiter'},
  saturn: {radius: 1.85, orbit: 92, angle: 6.72},
  titan: {radius: 0.36, orbit: 8.2, angle: 4.45, parent: 'saturn', height: 2.2},
  uranus: {radius: 1.05, orbit: 118, angle: 7.72},
  neptune: {radius: 1.04, orbit: 142, angle: 8.78},
  pluto: {radius: 0.32, orbit: 164, angle: 9.78},
};
export function positionOf(id: string): THREE.Vector3 {
  const item = LAYOUT[id];
  if (!item) return new THREE.Vector3();
  const p = new THREE.Vector3(Math.cos(item.angle) * item.orbit, item.height ?? 0,
    Math.sin(item.angle) * item.orbit);
  return item.parent ? p.add(positionOf(item.parent)) : p;
}
