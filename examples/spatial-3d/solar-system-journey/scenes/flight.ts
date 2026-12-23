import * as THREE from 'three';
import type {Shot} from '../src/code-scene/cinematic/camera';

type Window = {startFrame: number; endFrame: number};
type Targets = Record<string, THREE.Vector3>;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
/** 旋转采用近乎匀速的缓动：峰值仅略高于均值，避免平滑刚起步后的甩镜。 */
const rotate = (x: number) => {
  const t = clamp(x);
  return t - 0.06 * Math.sin(2 * Math.PI * t) / (2 * Math.PI);
};

/** 本作品的位置平滑；固定抽头、绝对帧求值，保证任意 seek 可复现。 */
export const POSITION_FILTER_FRAMES = 24;
/** 焦段和滚转的跨镜头混合半径；使用密采样高斯核，避免离散抽头在边界形成台阶。 */
export const LENS_FILTER_FRAMES = 36;
const FILTER = Array.from({length: 9}, (_, i) => ({offset: (i - 4) / 4,
  weight: Math.exp(-(((i - 4) / 2) ** 2) / 2)}));
const WEIGHT = FILTER.reduce((sum, item) => sum + item.weight, 0);
const LENS_SIGMA = 12;
const LENS_FILTER = Array.from({length: 37}, (_, i) => {
  const sample = (i - 18) * 2;
  return {sample, weight: Math.exp(-(sample * sample) / (2 * LENS_SIGMA * LENS_SIGMA))};
});
const LENS_WEIGHT = LENS_FILTER.reduce((sum, item) => sum + item.weight, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);
/** 内行星第一段把转向整体前移十帧，保持角速度不变并让水星在金星讲述前退出画框。 */
const TURN_START_OFFSET: Record<string, number> = {'mercury>venus': -114};
const TURN_END_OFFSET: Record<string, number> = {'mercury>venus': -16, 'venus>earth': -40};

/**
 * 生成器诊断、原生样片和最终相机共用的无状态求值器。
 *
 * - 位置由镜头控制点形成连续曲线，并跨时间抽头平滑。
 * - 镜头焦段和滚转来自每镜真实有效参数，不再只作用于开场。
 * - 站点之间先以四元数平滑转向下一个焦点，再叠加本帧滚转。
 */
export function createFlight(shots: Shot[], windows: Record<string, Window>, targets: Targets) {
  const curves = shots.map(shot => new THREE.CatmullRomCurve3(
    (shot.camera?.path ?? [[0, 0, 10], [0, 0, 10]]).map(point => new THREE.Vector3(...point)),
    false, 'catmullrom', 0.5));
  const stations = shots.filter(shot => shot.segment && windows[shot.segment]);
  const transitions = stations.slice(1).map((next, i) => ({
    // 在上一站收束前开始转向，抵达下一站讲述前完成，不把大幅转向塞进过场中段。
    start: Math.max(stations[i].startFrame + 60, stations[i].tier === 'hero'
      ? stations[i].endFrame - 90
      : windows[stations[i].segment!].endFrame
        + (TURN_START_OFFSET[`${stations[i].target}>${next.target}`] ?? -96)),
    end: windows[next.segment!].startFrame
      + (TURN_END_OFFSET[`${stations[i].target}>${next.target}`] ?? 30),
    from: stations[i].focus?.target ?? stations[i].target,
    to: next.focus?.target ?? next.target,
  }));
  const indexAt = (frame: number) => {
    let lo = 0, hi = shots.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (frame >= shots[mid].endFrame) lo = mid + 1; else hi = mid;
    }
    return lo;
  };
  const shotAt = (frame: number) => shots[indexAt(frame)];
  const rawPosition = (frame: number) => {
    const i = indexAt(frame), shot = shots[i];
    return curves[i].getPoint(clamp((frame - shot.startFrame) / (shot.endFrame - shot.startFrame)));
  };
  const up = new THREE.Vector3(0, 1, 0);
  const origin = new THREE.Vector3();
  const orient = (position: THREE.Vector3, target: string) => new THREE.Quaternion()
    .setFromRotationMatrix(new THREE.Matrix4().lookAt(position, targets[target] ?? origin, up));
  const filteredPosition = (frame: number) => {
    const position = new THREE.Vector3();
    for (const tap of FILTER) position.addScaledVector(
      rawPosition(frame + tap.offset * POSITION_FILTER_FRAMES), tap.weight / WEIGHT);
    return position;
  };
  const rawLens = (frame: number) => {
    const camera = shotAt(frame).camera;
    const fov = camera?.fov;
    return {
      fov: Number.isFinite(fov) ? Math.max(20, Math.min(85, Number(fov))) : 44,
      roll: Number.isFinite(camera?.roll) ? Number(camera?.roll) : 0,
    };
  };
  const filteredLens = (frame: number) => {
    let fov = 0, roll = 0;
    for (const tap of LENS_FILTER) {
      const value = rawLens(frame + tap.sample);
      fov += value.fov * tap.weight / LENS_WEIGHT;
      roll += value.roll * tap.weight / LENS_WEIGHT;
    }
    return {fov, roll};
  };
  const turns = transitions.map(transition => ({...transition,
    fromPose: orient(filteredPosition(transition.start), transition.from),
    toPose: orient(filteredPosition(transition.end), transition.to)}));
  return (frame: number) => {
    const position = filteredPosition(frame);
    let focus = stations[0]?.focus?.target ?? shotAt(frame).focus?.target ?? shotAt(frame).target;
    let quaternion: THREE.Quaternion | null = null;
    for (const transition of turns) {
      if (frame < transition.start) break;
      focus = transition.to;
      if (frame < transition.end) {
        // 混合相机朝向而非两颗天体的世界坐标，避免焦点穿过相机造成甩头。
        quaternion = transition.fromPose.clone().slerp(transition.toPose,
          rotate((frame - transition.start) / (transition.end - transition.start)));
        break;
      }
    }
    const lens = filteredLens(frame);
    const base = quaternion ?? orient(position, focus);
    if (Math.abs(lens.roll) > 1e-8) {
      base.multiply(new THREE.Quaternion().setFromAxisAngle(Z_AXIS, -lens.roll));
    }
    return {position, quaternion: base, fov: lens.fov, roll: lens.roll};
  };
}
