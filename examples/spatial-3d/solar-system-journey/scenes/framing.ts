import * as THREE from 'three';
import type {Shot} from '../src/code-scene/cinematic/camera';
import {LAYOUT, positionOf} from './layout';

export type ScreenBody = {
  id: string;
  x: number;
  y: number;
  depth: number;
  radiusPx: number;
  diameterPx: number;
  ringSpanPx: number;
  visible: boolean;
  intersectsFrame: boolean;
  identifiable: boolean;
};

/** 独立行星；卫星跟随母星系统，不单独纳入“同框主角”计数。 */
export const INDEPENDENT_PLANETS = [
  'mercury', 'venus', 'earth', 'mars', 'ceres',
  'jupiter', 'saturn', 'uranus', 'neptune', 'pluto',
] as const;

export const FRAMING_RULE = {
  width: 1920,
  height: 1080,
  identifiableDiameterPx: 24,
  identifiableRingSpanPx: 32,
} as const;

const RING_FACTOR: Record<string, number> = {saturn: 2.27, uranus: 1.62};
const scratchCamera = new THREE.PerspectiveCamera(46, 16 / 9, 0.02, 8000);
const scratchPoint = new THREE.Vector3();

/** 目标与其登记卫星/母星属于同一个允许出现的系统。 */
export function belongsToSystem(body: string, target: string): boolean {
  if (body === target) return true;
  const a = LAYOUT[body], b = LAYOUT[target];
  if (!a || !b) return false;
  return a.parent === target || b.parent === body;
}

export function unrelatedBodies(target: string): string[] {
  return INDEPENDENT_PLANETS.filter(id => !belongsToSystem(id, target));
}

/**
 * 把天体投到相机屏幕空间。半径按球体切线角换算，不按中心到边界线性外推；
 * 光环使用外径倍数给出跨度，不把环倾角的投影缩短误当成更小环系。
 */
export function projectBodies(
  position: THREE.Vector3,
  quaternion: THREE.Quaternion,
  fov: number,
  ids: readonly string[] = INDEPENDENT_PLANETS,
  width = FRAMING_RULE.width,
  height = FRAMING_RULE.height,
): ScreenBody[] {
  scratchCamera.aspect = width / height;
  scratchCamera.fov = fov;
  scratchCamera.position.copy(position);
  scratchCamera.quaternion.copy(quaternion);
  scratchCamera.updateMatrixWorld(true);
  scratchCamera.updateProjectionMatrix();
  const halfHeightTan = Math.tan(fov * Math.PI / 360);
  return ids.flatMap(id => {
    const layout = LAYOUT[id];
    if (!layout) return [];
    const world = positionOf(id);
    const toBody = world.clone().sub(position);
    const depth = toBody.dot(new THREE.Vector3(0, 0, -1).applyQuaternion(quaternion));
    if (depth <= 0.001) return [];
    scratchPoint.copy(world).project(scratchCamera);
    const x = (scratchPoint.x + 1) * width / 2;
    const y = (1 - scratchPoint.y) * height / 2;
    const distance = Math.max(layout.radius * 1.0001, toBody.length());
    const angular = Math.asin(Math.min(1, layout.radius / distance));
    const radiusPx = Math.tan(angular) / halfHeightTan * (height / 2);
    const diameterPx = radiusPx * 2;
    const ringSpanPx = diameterPx * (RING_FACTOR[id] ?? 1);
    // 画框边缘露出的可辨截断天体也算干扰，不能因球心在画外漏掉。
    const margin = radiusPx * 0.35;
    const inFrame = x >= margin && x <= width - margin && y >= margin && y <= height - margin;
    const intersectsFrame = x + radiusPx > 0 && x - radiusPx < width
      && y + radiusPx > 0 && y - radiusPx < height;
    return [{
      id, x, y, depth, radiusPx, diameterPx, ringSpanPx, visible: inFrame, intersectsFrame,
      identifiable: intersectsFrame && (diameterPx >= FRAMING_RULE.identifiableDiameterPx
        || ringSpanPx >= FRAMING_RULE.identifiableRingSpanPx),
    }];
  });
}

export type FramingFrame = {
  frame: number;
  shotId: string;
  target: string;
  transit: boolean;
  singleSystem: boolean;
  visible: ScreenBody[];
  unrelatedIdentifiable: ScreenBody[];
  identifiablePlanetIds: string[];
  overlapsTarget: ScreenBody[];
};

/**
 * 单帧构图判定：
 * - 站点镜头：无关独立行星不得达到可辨阈值，也不得压到主体轮廓。
 * - 过场镜头：所有独立行星中达到阈值的系统最多一个。
 */
export function judgeFraming(
  frame: number,
  shot: Shot,
  position: THREE.Vector3,
  quaternion: THREE.Quaternion,
  fov: number,
): FramingFrame {
  const visible = projectBodies(position, quaternion, fov);
  const transit = shot.id.includes('-to-');
  const singleSystem = INDEPENDENT_PLANETS.includes(shot.target as typeof INDEPENDENT_PLANETS[number])
    || shot.target === 'moon';
  // 让主体与任何无关行星保持清楚的屏幕间隔；太阳也按同一几何规则处理。
  const target = LAYOUT[shot.target] ? projectBodies(position, quaternion, fov, [shot.target])[0] : undefined;
  // 完全落在前景主体圆盘内且位于其后的远天体本就被主体遮住，不按“同框可辨”计数。
  const unoccluded = visible.filter(item => !(target
    && target.depth < item.depth
    && Math.hypot(item.x - target.x, item.y - target.y) + item.radiusPx <= target.radiusPx + 1));
  const unrelated = transit ? [] : unoccluded.filter(item =>
    item.identifiable && !belongsToSystem(item.id, shot.target));
  // 非太阳站也必须避开巨大的太阳本体；太阳不计入独立行星数量，但属于站点背景干扰。
  if (!transit && shot.target !== 'sun' && singleSystem) {
    const sun = projectBodies(position, quaternion, fov, ['sun'])[0];
    if (sun?.visible && Math.max(sun.diameterPx, sun.ringSpanPx) >= 48) unrelated.push(sun);
  }
  const identifiablePlanetIds = unoccluded.filter(item => item.identifiable).map(item => item.id);
  const protectAgainst = unoccluded.filter(item => item.id !== shot.target && !belongsToSystem(item.id, shot.target));
  const overlapsTarget = target ? protectAgainst.filter(item => {
    if (!target.visible || !item.visible) return false;
    const distance = Math.hypot(item.x - target.x, item.y - target.y);
    return distance < target.radiusPx + item.radiusPx + 1;
  }) : [];
  return {frame, shotId: shot.id, target: shot.target, transit, singleSystem,
    visible: unoccluded,
    unrelatedIdentifiable: unrelated, identifiablePlanetIds, overlapsTarget};
}
