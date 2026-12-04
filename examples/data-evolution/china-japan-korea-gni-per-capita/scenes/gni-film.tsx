/**
 * 15 秒正片：第 0 帧三根柱就站在 1980 年的实际高度上，1 秒后开始推进，
 * 14 秒到 2025 停住。左上角标题块淡入后常驻，全片都在。
 *
 * 纵轴只升不降：日本 2012 年见顶后柱高必须跟着回落，否则最高柱会被轴顶住不动。
 */
import {useEffect, useMemo} from 'react';
import {useSceneContext, type CodeSceneProps} from '../src/code-scene/context';
import {GniView, maxAt} from './gni-view';
import './gni.css';

const HOLD_UNTIL = 1.0;
const KEYS: [number, number][] = [[HOLD_UNTIL, 1980], [14.0, 2025], [15.0, 2025]];

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const smoothstep = (value: number) => {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
};

function yearAt(seconds: number): number {
  if (seconds <= KEYS[0][0]) return KEYS[0][1];
  for (let i = 1; i < KEYS.length; i += 1) {
    const [t1, y1] = KEYS[i];
    const [t0, y0] = KEYS[i - 1];
    if (seconds <= t1) return y0 + ((seconds - t0) / (t1 - t0)) * (y1 - y0);
  }
  return KEYS[KEYS.length - 1][1];
}

export default function GniFilm({width, height, fps, durationInFrames}: CodeSceneProps) {
  const {ready, globalFrame} = useSceneContext();
  useEffect(() => {ready();}, [ready]);

  const axisTable = useMemo(() => {
    const table: number[] = [];
    // 首帧即 1980 实际值，轴从 1980 的最高值起步，柱子不会被截断。
    let current = maxAt(1980) * 1.03;
    for (let frame = 0; frame <= durationInFrames; frame += 1) {
      const target = maxAt(yearAt(frame / fps)) * 1.03;
      if (target > current) current += (target - current) * 0.2;
      table.push(current);
    }
    return table;
  }, [fps, durationInFrames]);

  const seconds = globalFrame / fps;
  const frame = Math.min(Math.round(globalFrame), axisTable.length - 1);
  const yearFloat = seconds < HOLD_UNTIL ? 1980 : yearAt(seconds);
  const axisMax = Math.max(axisTable[frame], maxAt(yearFloat) * 1.03);
  const chartOpacity = smoothstep(seconds / 0.3);
  // 标题块只淡入，之后常驻；用户要求它不再中途消失。
  const headerOpacity = smoothstep(seconds / 0.35);

  return (
    <main className="gni" style={{width, height}}>
      <GniView yearFloat={yearFloat} axisMax={axisMax} headerOpacity={headerOpacity}
        chartOpacity={chartOpacity} width={width} height={height}/>
    </main>
  );
}
