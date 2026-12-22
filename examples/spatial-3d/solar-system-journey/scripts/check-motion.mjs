/** 对运行时相机逐帧量测；技术测量不自动生成审美通过结论。 */
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
const root = path.resolve(import.meta.dirname, '..');
const require = createRequire(path.join(root, 'package.json'));
const {build} = require('esbuild');
const output = path.join(root, 'outputs/motion-runtime.cjs');
await build({stdin: {contents: `
import {createFlight} from ${JSON.stringify(path.join(root, 'scenes/flight.ts'))};
import {judgeFraming} from ${JSON.stringify(path.join(root, 'scenes/framing.ts'))};
import {LAYOUT, positionOf} from ${JSON.stringify(path.join(root, 'scenes/layout.tsx'))};
module.exports = {createFlight, judgeFraming, LAYOUT, positionOf};`, resolveDir: root}, bundle: true,
  platform: 'node', format: 'cjs', outfile: output, nodePaths: [path.join(root, 'node_modules')]});
const {createFlight, judgeFraming, LAYOUT, positionOf} = require(output);
const board = JSON.parse(fs.readFileSync(path.join(root, 'storyboard.json'), 'utf8'));
const scene = board.scenes[0], fps = board.fps;
const proposal = JSON.parse(fs.readFileSync(path.join(root, 'outputs/path-proposal.json'), 'utf8'));
const targets = Object.fromEntries(Object.keys(LAYOUT).map(id => [id, positionOf(id)]));
// 优先使用实际准备的旁白窗口；没有准备产物时才退回路径预算窗口。
const signature = items => JSON.stringify((items ?? []).map(item => [item.id, item.text]));
const preparedPath = path.join(root, 'outputs/prepared.json');
let windows = null, windowSource = null;
if (fs.existsSync(preparedPath)) {
  const prepared = JSON.parse(fs.readFileSync(preparedPath, 'utf8'));
  const compiled = prepared.props?.compiledScenes?.[0];
  if (prepared.durationInFrames === scene.durationFrames && compiled?.segmentWindows) {
    if (signature(compiled.narrationSegments) !== signature(scene.narrationSegments)) {
      throw new Error('prepared 与当前 storyboard 旁白不一致；请重新 prepare');
    }
    const offset = compiled.startFrame ?? 0;
    windows = Object.fromEntries(Object.entries(compiled.segmentWindows).map(([id, window]) =>
      [id, {startFrame: window.startFrame + offset, endFrame: window.endFrame + offset}]));
    windowSource = 'prepared';
  }
}
if (!windows) {
  windows = proposal.report.windows;
  windowSource = 'path-proposal';
  if (signature(proposal.storyboard?.scenes?.[0]?.narrationSegments)
      !== signature(scene.narrationSegments)) {
    throw new Error('path-proposal 与当前 storyboard 旁白不一致；请重新运行 generate-paths.mjs --merge');
  }
}
// 障碍与外层结构半径由生成器输出，避免诊断、生成器和测试各自维护一份几何。
const obstacles = proposal.report.obstacles;
const structureRadius = proposal.report.structureRadius;
if (!Array.isArray(obstacles) || !obstacles.length || !structureRadius) {
  throw new Error('path-proposal 缺少 obstacles/structureRadius；请重新运行 generate-paths.mjs');
}
const shots = scene.content.props.shots;
const shotAt = frame => shots.find(shot => frame >= shot.startFrame && frame < shot.endFrame);
const sample = createFlight(shots, windows, targets);
let previous = sample(0), velocity = null;
const report = {scope: 'technical-motion-measurements', observation: 'not-evaluated',
  frames: scene.durationFrames, windowSource, maxAngularSpeed: 0, maxAcceleration: 0, maxFovStep: 0,
  minClearance: Infinity, angularPeaks: [], shotScales: {}, trajectory: [],
  framing: {rule: {identifiableDiameterPx: 24, identifiableRingSpanPx: 32},
    mainBodyPx: 64,
    stationViolations: [], transitViolations: [], overlapViolations: [], samples: []},
  problems: []};
for (const shot of shots) report.shotScales[shot.id] = {target: shot.target,
  startFrame: shot.startFrame, endFrame: shot.endFrame,
  minScale: Infinity, maxScale: 0, maxScaleStep: 0, previousScale: null};
for (let frame = 1; frame < scene.durationFrames; frame++) {
  const pose = sample(frame);
  const step = pose.position.clone().sub(previous.position).multiplyScalar(fps);
  const angularSpeed = pose.quaternion.angleTo(previous.quaternion) * 180 / Math.PI * fps;
  if (angularSpeed > report.maxAngularSpeed) report.maxAngularSpeed = angularSpeed;
  if (angularSpeed > 30) report.angularPeaks.push({frame, seconds: frame / fps, angularSpeed});
  if (velocity) report.maxAcceleration = Math.max(report.maxAcceleration,
    step.clone().sub(velocity).length() * fps);
  const fovStep = Math.abs(pose.fov - previous.fov) * fps;
  report.maxFovStep = Math.max(report.maxFovStep, fovStep);
  for (const obstacle of obstacles) {
    const clearance = Math.hypot(pose.position.x - obstacle.center[0],
      pose.position.y - obstacle.center[1], pose.position.z - obstacle.center[2]) - obstacle.radius;
    report.minClearance = Math.min(report.minClearance, clearance);
  }
  // 主体屏幕尺度 = 目标直径占画面高度的比例；只在覆盖该主体的镜头内统计。
  const shot = shotAt(frame);
  const subjectRadius = shot && (LAYOUT[shot.target]?.radius ?? structureRadius[shot.target]);
  if (shot && subjectRadius) {
    const entry = report.shotScales[shot.id];
    const distance = Math.max(1e-6, pose.position.distanceTo(targets[shot.target] ?? targets.sun));
    const scale = subjectRadius / (distance * Math.tan(pose.fov * Math.PI / 360));
    entry.minScale = Math.min(entry.minScale, scale);
    entry.maxScale = Math.max(entry.maxScale, scale);
    if (entry.previousScale !== null)
      entry.maxScaleStep = Math.max(entry.maxScaleStep, Math.abs(scale - entry.previousScale) * fps);
    entry.previousScale = scale;
  }
  if (![...pose.position.toArray(), ...pose.quaternion.toArray(), pose.fov].every(Number.isFinite))
    report.problems.push(`non-finite at ${frame}`);
  if (frame % 15 === 0) report.trajectory.push({frame, position: pose.position.toArray(),
    quaternion: pose.quaternion.toArray(), speed: step.length(), angularSpeed, fov: pose.fov});
  if (shot) {
    const judged = judgeFraming(frame, shot, pose.position, pose.quaternion, pose.fov);
    const coreStationFrame = Boolean(shot.segment
      && frame >= windows[shot.segment].startFrame);
    const visibleSizes = judged.visible.filter(item => item.identifiable);
    // 过场允许上一颗作为很小的退行光点留在边角，但同一时刻只能有一颗占主导尺寸的行星。
    const mainInTransit = visibleSizes.filter(item =>
      Math.max(item.diameterPx, item.ringSpanPx) >= 64);
    const violation = judged.transit
      ? mainInTransit.length > 1
      : judged.singleSystem && coreStationFrame
        ? judged.unrelatedIdentifiable.length > 0
        : !judged.singleSystem && judged.unrelatedIdentifiable.some(item => item.diameterPx > 72);
    const overlap = !judged.transit && judged.singleSystem && coreStationFrame
      && judged.overlapsTarget.length > 0;
    if (violation) {
      const bucket = judged.transit ? report.framing.transitViolations : report.framing.stationViolations;
      bucket.push({frame, seconds: Number((frame / fps).toFixed(2)), shot: shot.id,
        identifiable: judged.transit ? judged.identifiablePlanetIds : judged.unrelatedIdentifiable.map(item => item.id)});
    }
    if (overlap) report.framing.overlapViolations.push({frame, seconds: Number((frame / fps).toFixed(2)),
      shot: shot.id, overlapping: judged.overlapsTarget.map(item => item.id)});
    if ((violation || overlap) && report.framing.samples.length < 24) {
      report.framing.samples.push({frame, shot: shot.id, ids: judged.identifiablePlanetIds,
        unrelated: judged.unrelatedIdentifiable.map(item => ({id: item.id, diameterPx: Number(item.diameterPx.toFixed(1))})),
        overlap: judged.overlapsTarget.map(item => item.id)});
    }
  }
  previous = pose; velocity = step;
}
for (const entry of Object.values(report.shotScales)) delete entry.previousScale;
if (report.minClearance < 0.4) report.problems.push('filtered camera crosses clearance');
if (report.maxAngularSpeed > 35) report.problems.push(`maxAngularSpeed ${report.maxAngularSpeed.toFixed(2)} > 35`);
if (report.maxFovStep > 35) report.problems.push(`maxFovStep ${report.maxFovStep.toFixed(2)} > 35`);
if (report.framing.stationViolations.length) report.problems.push(
  `station framing violations: ${report.framing.stationViolations.length}`);
if (report.framing.transitViolations.length) report.problems.push(
  `transit framing violations: ${report.framing.transitViolations.length}`);
if (report.framing.overlapViolations.length) report.problems.push(
  `target overlap violations: ${report.framing.overlapViolations.length}`);
fs.writeFileSync(path.join(root, 'outputs/motion-report.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({...report, shotScales: `${Object.keys(report.shotScales).length} shots`,
  framing: {stationViolations: report.framing.stationViolations.length,
    transitViolations: report.framing.transitViolations.length,
    overlapViolations: report.framing.overlapViolations.length,
    samples: report.framing.samples.slice(0, 8)},
  angularPeaks: report.angularPeaks.sort((a,b) => b.angularSpeed-a.angularSpeed).slice(0,8),
  trajectory: `${report.trajectory.length} samples`}, null, 2));
if (report.problems.length) process.exitCode = 1;
