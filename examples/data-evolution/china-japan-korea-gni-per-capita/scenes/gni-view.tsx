/**
 * 中日韩人均国民收入的共用视图：静帧样张与 15 秒正片共用一套排版。
 *
 * 颜色分工：中国是唯一的强调色，日韩用同一族灰的两档深浅。
 * 三根柱的位置全程固定，变化只由柱高、读数与年份承担。
 */
import type {ReactElement} from 'react';
import source from './gni-data.json';

const COUNTRIES = [
  {code: 'CHN', label: '中国', color: '#0A84FF', shade: 1},
  {code: 'JPN', label: '日本', color: '#C9C9CF', shade: 0.8},
  {code: 'KOR', label: '韩国', color: '#9C9CA4', shade: 0.8},
] as const;

type Code = (typeof COUNTRIES)[number]['code'];

const PLOT = {left: 120, right: 1800, top: 290, bottom: 880};
const BAR = {width: 320, gap: 150, radius: 16};
const STEPS = [600, 800, 1000, 1500, 2000, 2500, 3000, 4000, 5000, 6000, 8000,
  10000, 12000, 15000, 20000, 25000, 30000, 40000, 50000, 60000, 80000, 100000];

const thousands = new Intl.NumberFormat('en-US', {maximumFractionDigits: 0});

export function niceMax(value: number): number {
  const target = value * 1.02;
  return STEPS.find(step => step >= target) ?? Math.ceil(target / 10000) * 10000;
}

export function valueAt(code: Code, yearFloat: number): number {
  const series = (source.series as Record<Code, (number | null)[]>)[code];
  const clamped = Math.min(Math.max(yearFloat, source.startYear), source.endYear);
  const low = Math.floor(clamped);
  const high = Math.min(low + 1, source.endYear);
  const t = clamped - low;
  const a = series[low - source.startYear] ?? 0;
  const b = series[high - source.startYear] ?? a;
  return a + (b - a) * t;
}

export function maxAt(yearFloat: number): number {
  return Math.max(...COUNTRIES.map(country => valueAt(country.code, yearFloat)));
}

function barPath(x: number, y: number, width: number, height: number, radius: number): string {
  const r = Math.max(0, Math.min(radius, height, width / 2));
  return `M ${x} ${y + height} L ${x} ${y + r} Q ${x} ${y} ${x + r} ${y}`
    + ` L ${x + width - r} ${y} Q ${x + width} ${y} ${x + width} ${y + r}`
    + ` L ${x + width} ${y + height} Z`;
}

export type GniViewProps = {
  yearFloat: number;
  axisMax: number;
  headerOpacity: number;
  chartOpacity: number;
  width: number;
  height: number;
};

export function GniView({yearFloat, axisMax, headerOpacity, chartOpacity, width, height}: GniViewProps): ReactElement {
  const series = COUNTRIES.map(country => ({
    ...country,
    value: valueAt(country.code, yearFloat),
  }));
  const plotHeight = PLOT.bottom - PLOT.top;
  const y = (value: number) => PLOT.bottom - (Math.min(value, axisMax) / axisMax) * plotHeight;
  const ticks = [0.25, 0.5, 0.75, 1].map(fraction => axisMax * fraction);
  const barsWidth = COUNTRIES.length * BAR.width + (COUNTRIES.length - 1) * BAR.gap;
  const startX = PLOT.left + (PLOT.right - PLOT.left - barsWidth) / 2;
  // 年份取最近整年：读数与年份同步，误差不超过半年。
  const year = Math.round(yearFloat);

  return (
    <>
      <header className="gni-heading" style={{opacity: headerOpacity}}>
        <h1>中日韩人均国民收入</h1>
        <p>{source.startYear}–{source.endYear} · 现价美元/人</p>
      </header>

      <div className="gni-year" style={{opacity: chartOpacity}} aria-label={`${year} 年`}>{year}</div>

      <svg className="gni-chart" viewBox={`0 0 ${width} ${height}`} role="img"
        style={{opacity: chartOpacity}} aria-label={`${year} 年中日韩人均国民总收入`}>
        <defs>
          {COUNTRIES.map(country => (
            <linearGradient key={country.code} id={`gni-bar-${country.code}`}
              x1="0" y1={PLOT.top} x2="0" y2={PLOT.bottom} gradientUnits="userSpaceOnUse">
              <stop stopColor={country.color} stopOpacity="1"/>
              <stop offset="1" stopColor={country.color} stopOpacity={country.shade}/>
            </linearGradient>
          ))}
        </defs>

        {ticks.map((value, position) => (
          <g key={position}>
            {position < ticks.length - 1 && (
              <path className="gni-grid" d={`M ${PLOT.left} ${y(value)} H ${PLOT.right}`}/>
            )}
            <text className="gni-tick" x={PLOT.left} y={y(value) - 12}>
              {thousands.format(Math.round(value / (value >= 10000 ? 1000 : 500)) * (value >= 10000 ? 1000 : 500))}
            </text>
          </g>
        ))}
        <path className="gni-grid gni-base" d={`M ${PLOT.left} ${PLOT.bottom} H ${PLOT.right}`}/>

        {series.map((item, position) => {
          const barX = startX + position * (BAR.width + BAR.gap);
          const barTop = y(item.value);
          const barHeight = Math.max(PLOT.bottom - barTop, 3);
          const text = thousands.format(Math.round(item.value));
          const plate = text.length * 37 + 26;
          const valueBaseline = PLOT.bottom - barHeight - 34;
          return (
            <g key={item.code}>
              <path d={barPath(barX, PLOT.bottom - barHeight, BAR.width, barHeight, BAR.radius)}
                fill={`url(#gni-bar-${item.code})`}/>
              <rect x={barX + BAR.width / 2 - plate / 2} y={valueBaseline - 56}
                width={plate} height={70} fill="#000"/>
              <text className="gni-value" x={barX + BAR.width / 2} y={valueBaseline}
                textAnchor="middle">{text}</text>
              <text className="gni-label" x={barX + BAR.width / 2} y={PLOT.bottom + 78}
                textAnchor="middle">{item.label}</text>
            </g>
          );
        })}
      </svg>
    </>
  );
}
