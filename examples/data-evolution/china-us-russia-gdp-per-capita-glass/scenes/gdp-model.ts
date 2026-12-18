/**
 * 中美俄人均 GDP 的数据、时间轴与版式常量。
 *
 * 一根柱子对应一个国家：1980–1991 的俄罗斯位置显示苏联历史估算，
 * 1992 年起接世界银行俄罗斯现价美元值。柱高、读数与年份共用同一份数据。
 */
import source from './gdp-data.json';

export type CountryCode = 'CHN' | 'USA' | 'RUS';

export type Country = {
  code: CountryCode;
  label: string;
  /** 柱体在 1920 × 1080 中的水平位置，沿用参考片三柱布局。 */
  x: number;
  /** 玻璃本体色、深处染色与背景光晕色。 */
  body: string;
  deep: string;
  accent: string;
  emissive: string;
  attenuationDistance: number;
  glowStrength: number;
  emissiveIntensity: number;
  /** 1 = 完全透射；小于 1 时保留少量白色漫射，形成稍带乳白的透明玻璃。 */
  transmission: number;
};

export const COUNTRIES: Country[] = [
  {code: 'CHN', label: '中国', x: 450, body: '#ff5346', deep: '#b31310', accent: '#ff5647',
    emissive: '#ff3b2e', attenuationDistance: 0.9, glowStrength: 1.0, emissiveIntensity: 0.22,
    transmission: 0.68},
  {code: 'USA', label: '美国', x: 960, body: '#0f6ff2', deep: '#063fb4', accent: '#3ba8ff',
    emissive: '#288cff', attenuationDistance: 1.0, glowStrength: 1.15, emissiveIntensity: 0.2,
    transmission: 0.68},
  {code: 'RUS', label: '俄罗斯', x: 1470, body: '#ffb236', deep: '#d2760b', accent: '#ffbf4d',
    emissive: '#ffae32', attenuationDistance: 0.95, glowStrength: 1.0, emissiveIntensity: 0.22,
    transmission: 0.68},
];

export const START_YEAR = source.startYear;
export const END_YEAR = source.endYear;
export const SERIES = source.series as Record<CountryCode, number[]>;

const thousand = new Intl.NumberFormat('en-US', {maximumFractionDigits: 0});

export const formatValue = (value: number): string => thousand.format(Math.round(value));

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
export const smoothstep = (value: number) => {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
};

export function valueAt(code: CountryCode, yearFloat: number): number {
  const series = SERIES[code];
  const clamped = Math.min(Math.max(yearFloat, START_YEAR), END_YEAR);
  const low = Math.floor(clamped);
  const high = Math.min(low + 1, END_YEAR);
  const t = clamped - low;
  const a = series[low - START_YEAR];
  const b = series[high - START_YEAR];
  return a + (b - a) * t;
}

export function maxAt(yearFloat: number): number {
  return Math.max(...COUNTRIES.map(country => valueAt(country.code, yearFloat)));
}

/** 开场 1 秒把可见值从 0 拉到 1980 实际值；随后 1–14 秒推进 45 年，最后 1 秒定格。 */
export const INTRO_SECONDS = 1.0;
const KEYS: [number, number][] = [[1.0, START_YEAR], [14.0, END_YEAR], [15.0, END_YEAR]];

/** 开场生长进度：0–1 秒从 0 到 1，之后保持 1；柱高与读数共用。 */
export function revealAt(seconds: number): number {
  return smoothstep(Math.min(1, Math.max(0, seconds / INTRO_SECONDS)));
}

export function yearAt(seconds: number): number {
  if (seconds <= KEYS[0][0]) return KEYS[0][1];
  for (let i = 1; i < KEYS.length; i += 1) {
    const [t1, y1] = KEYS[i];
    const [t0, y0] = KEYS[i - 1];
    if (seconds <= t1) return y0 + ((seconds - t0) / (t1 - t0)) * (y1 - y0);
  }
  return KEYS[KEYS.length - 1][1];
}

/**
 * 纵轴只升不降：按当年最高值 × 1.03 的目标，每帧以 0.2 的比例上抬。
 * 苏联/俄罗斯 1990 年代的回落发生在轴保持不动的窗口里，回落才看得见。
 */
export function buildAxisTable(fps: number, durationInFrames: number): number[] {
  const table: number[] = [];
  let current = maxAt(START_YEAR) * 1.03;
  for (let frame = 0; frame < durationInFrames; frame += 1) {
    const target = Math.max(current, maxAt(yearAt(frame / fps)) * 1.03);
    current += (target - current) * 0.2;
    table.push(current);
  }
  return table;
}

/** 参考片的刻度取整：万元档按 1,000，万元以下按 500。 */
export function axisTickLabel(value: number): string {
  const unit = value >= 10_000 ? 1_000 : 500;
  return thousand.format(Math.round(value / unit) * unit);
}

export const TIMELINE = KEYS;
