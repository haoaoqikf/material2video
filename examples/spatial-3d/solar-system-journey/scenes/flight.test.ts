import {describe, expect, it} from 'vitest';
import {createFlight} from './flight';
import {judgeFraming} from './framing';
import {LAYOUT, positionOf} from './layout';
import {trialConfig} from './trial-config';
import type {CodeSceneProps} from '../src/code-scene/context';
import type {Shot} from '../src/code-scene/cinematic/camera';

const config = trialConfig({props: {}, fps: 60, durationInFrames: 2, width: 1920, height: 1080,
  segmentWindows: {}, subtitleSafeArea: {x: 100, y: 900, width: 1720, height: 100}} satisfies CodeSceneProps);
const shots = config.props.shots as Shot[];
const makeFlight = () => createFlight(shots, config.segmentWindows,
  Object.fromEntries(Object.keys(LAYOUT).map(id => [id, positionOf(id)])));

describe('continuous journey camera', () => {
  it('returns the same pose after seeking in arbitrary order', () => {
    const flight = makeFlight();
    const indices = [0, ...Object.values(config.segmentWindows).map(window => window.startFrame),
      config.durationInFrames - 1];
    const original = indices.map(frame => flight(frame));
    for (let index = indices.length - 1; index >= 0; index--) {
      const pose = flight(indices[index]);
      expect(pose.position.distanceTo(original[index].position)).toBeLessThan(1e-9);
      expect(pose.quaternion.toArray()).toEqual(original[index].quaternion.toArray());
      expect(pose.fov).toBe(original[index].fov);
    }
  });

  it('keeps position and orientation continuous across joined shot boundaries', () => {
    const flight = makeFlight();
    for (const shot of shots.slice(1)) {
      const before = flight(shot.startFrame - 0.0001);
      const after = flight(shot.startFrame + 0.0001);
      expect(after.position.distanceTo(before.position)).toBeLessThan(0.001);
      expect(after.quaternion.angleTo(before.quaternion)).toBeLessThan(0.001);
      expect([...after.position.toArray(), ...after.quaternion.toArray(), after.fov].every(Number.isFinite)).toBe(true);
    }
  });

  it('keeps clear space between Ceres and Jupiter throughout the Ceres narration', () => {
    const flight = makeFlight();
    const {startFrame, endFrame} = config.segmentWindows['ceres-line'];
    const ceres = positionOf('ceres');
    const jupiter = positionOf('jupiter');
    for (let frame = startFrame; frame < endFrame; frame++) {
      const {position} = flight(frame);
      const foreground = ceres.clone().sub(position);
      const background = jupiter.clone().sub(position);
      const gap = foreground.angleTo(background)
        - Math.asin(LAYOUT.ceres.radius / foreground.length())
        - Math.asin(LAYOUT.jupiter.radius / background.length());
      // 手机宽度也要看见间隙；原镜头中两个球面的视角曾重叠。
      expect(gap).toBeGreaterThan(2 * Math.PI / 180);
    }
  });

  it('applies the per-station lens and roll instead of holding one display focal length', () => {
    const flight = makeFlight();
    expect(flight(600).fov).toBeCloseTo(47, 1);
    expect(flight(600).roll).toBeCloseTo(-0.006, 3);
    expect(flight(3000).fov).toBeCloseTo(50, 1);
    expect(flight(1450).fov).toBeCloseTo(45, 1);
  });

  it('keeps each station narration free of unrelated recognizable planets and sun', () => {
    const flight = makeFlight();
    for (const [segment, window] of Object.entries(config.segmentWindows)) {
      if (segment === 'sun-line') continue; // 太阳本身就是开场主体
      for (let frame = window.startFrame; frame < window.endFrame; frame++) {
        const shot = shots.find(item => frame >= item.startFrame && frame < item.endFrame)!;
        const pose = flight(frame);
        const framing = judgeFraming(frame, shot, pose.position, pose.quaternion, pose.fov);
        const unrelated = framing.singleSystem
          ? framing.unrelatedIdentifiable
          : framing.unrelatedIdentifiable.filter(item => item.diameterPx > 72);
        expect(unrelated.map(item => `${segment}:${frame}:${item.id}`)).toEqual([]);
      }
    }
  });

  it('limits transit shots to one main-sized independent planet at a time', () => {
    const flight = makeFlight();
    for (const shot of shots.filter(item => item.id.includes('-to-'))) {
      for (let frame = shot.startFrame; frame < shot.endFrame; frame++) {
        const pose = flight(frame);
        const framing = judgeFraming(frame, shot, pose.position, pose.quaternion, pose.fov);
        const mainSized = framing.visible.filter(item => item.identifiable
          && Math.max(item.diameterPx, item.ringSpanPx) >= 64);
        expect(mainSized.length,
          `${shot.id}@${frame}: ${mainSized.map(item => item.id).join(', ')}`).toBeLessThanOrEqual(1);
      }
    }
  });
});
