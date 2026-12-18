/**
 * 15 秒正片：不切镜；开场 1 秒把柱体与读数从 0 长到 1980 实际值，之后推进到 2025。
 *
 * 第三版按用户提供的参考图重做：深蓝影棚、红/蓝/金透明玻璃柱、国旗国名、
 * 镜面舞台、顶部光晕和含 0 的五档刻度。数据、年份、读数与 1991→1992 名称切换
 * 继续由同一份数据与同一机位投影推出。
 */
import {useMemo} from 'react';
import {useSceneContext, type CodeSceneProps} from '../src/code-scene/context';
import GlassStage from './glass-stage';
import {FlagChina, FlagRussia, FlagSovietUnion, FlagUnitedStates} from './gdp-flags';
import {AXIS_TICK_FRACTIONS, PLINTH_FRONT_Z, STAGE, projectPoint} from './gdp-camera';
import {
  COUNTRIES,
  END_YEAR,
  START_YEAR,
  buildAxisTable,
  formatValue,
  maxAt,
  revealAt,
  smoothstep,
  valueAt,
  yearAt,
} from './gdp-model';
import './gdp.css';

const VALUE_GAP = 26;
const LABEL_TOP_GAP = 8;

const YearFlare = ({opacity}: {opacity: number}) => (
  <svg className="gdp-year-flare" style={{opacity}} viewBox="0 0 470 58" aria-hidden="true">
    <defs>
      <linearGradient id="gdp-year-flare-line" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#7ccaff" stopOpacity="0"/>
        <stop offset=".18" stopColor="#b6ebff" stopOpacity=".85"/>
        <stop offset=".52" stopColor="#ffffff"/>
        <stop offset=".8" stopColor="#ffd0a0"/>
        <stop offset="1" stopColor="#ff8a4c" stopOpacity="0"/>
      </linearGradient>
      <radialGradient id="gdp-year-flare-core" cx="50%" cy="50%" r="50%">
        <stop offset="0" stopColor="#ffffff" stopOpacity=".95"/>
        <stop offset=".36" stopColor="#c7efff" stopOpacity=".55"/>
        <stop offset="1" stopColor="#8fd8ff" stopOpacity="0"/>
      </radialGradient>
      <filter id="gdp-year-flare-blur" x="-20%" y="-150%" width="140%" height="400%">
        <feGaussianBlur stdDeviation="4"/>
      </filter>
    </defs>
    <path d="M14 44 C132 23 304 11 452 31" fill="none" stroke="url(#gdp-year-flare-line)"
      strokeWidth="16" opacity=".48" filter="url(#gdp-year-flare-blur)"/>
    <path d="M10 44 C130 22 306 10 454 30" fill="none" stroke="url(#gdp-year-flare-line)"
      strokeWidth="3" strokeLinecap="round"/>
    <ellipse cx="326" cy="35" rx="42" ry="4.2" fill="url(#gdp-year-flare-core)" opacity=".95"/>
  </svg>
);

export default function GdpFilm({width, height, fps, durationInFrames, captureScale}: CodeSceneProps) {
  const {globalFrame} = useSceneContext();
  const seconds = globalFrame / fps;
  const axisTable = useMemo(() => buildAxisTable(fps, durationInFrames), [fps, durationInFrames]);
  const yearFloat = yearAt(seconds);
  const axisFrame = Math.min(Math.max(Math.round(globalFrame), 0), axisTable.length - 1);
  const axisMax = Math.max(axisTable[axisFrame] ?? maxAt(yearFloat) * 1.03, maxAt(yearFloat) * 1.03);
  const reveal = revealAt(seconds);

  const chartOpacity = smoothstep(seconds / 0.3);
  const headerOpacity = smoothstep(seconds / 0.35);
  const year = Math.round(yearFloat);
  const isRussiaYear = year >= 1992;

  const bars = COUNTRIES.map(country => {
    const value = valueAt(country.code, yearFloat) * reveal;
    const topY = STAGE.baselineY + (value / axisMax) * STAGE.plotHeight;
    const top = projectPoint((country.x - 960) / 120, topY, 0);
    const base = projectPoint((country.x - 960) / 120, STAGE.baselineY, 0);
    const labelTop = projectPoint(
      (country.x - 960) / 120,
      STAGE.baselineY,
      PLINTH_FRONT_Z,
    ).y + LABEL_TOP_GAP;
    return {country, value, top, base, labelTop};
  });
  const axisTicks = AXIS_TICK_FRACTIONS.map(fraction => {
    const worldY = STAGE.baselineY + STAGE.plotHeight * fraction;
    return {
      fraction,
      value: Math.round(axisMax * fraction),
      y: projectPoint(0, worldY, 0).y,
    };
  });

  return (
    <main className="gdp-film" style={{width, height}}>
      <div className="gdp-stage" style={{opacity: chartOpacity}}>
        <GlassStage width={width} height={height} yearFloat={yearFloat} axisMax={axisMax}
          reveal={reveal} captureScale={captureScale}/>
      </div>

      <header className="gdp-heading" style={{opacity: headerOpacity}}>
        <h1>中美俄人均GDP</h1>
        <p className="gdp-unit">{START_YEAR} – {END_YEAR} · 现价美元/人</p>
      </header>

      <div className="gdp-year" style={{opacity: chartOpacity}} aria-label={`${year} 年`}>{year}</div>
      <YearFlare opacity={chartOpacity}/>

      <div className="gdp-overlay" style={{opacity: chartOpacity}}>
        {axisTicks.map(tick => (
          <div key={`tick-${tick.fraction}`}
            className={`gdp-axis-tick${tick.fraction === 0 ? ' gdp-axis-tick-zero' : ''}`}
            style={{top: tick.y - 6}}>
            {formatValue(tick.value)}
          </div>
        ))}
        {bars.map(bar => {
          const isRussia = bar.country.code === 'RUS';
          const flag = bar.country.code === 'CHN'
            ? <FlagChina/>
            : bar.country.code === 'USA'
              ? <FlagUnitedStates/>
              : isRussiaYear
                ? <FlagRussia/>
                : <FlagSovietUnion/>;
          const countryName = isRussia
            ? isRussiaYear ? '俄罗斯' : '苏联'
            : bar.country.label;
          return (
            <div key={bar.country.code}>
              <div className="gdp-value"
                style={{left: bar.top.x, top: bar.top.y - VALUE_GAP}}>
                {formatValue(bar.value)}
              </div>
              <div className="gdp-label"
                style={{left: bar.base.x, top: bar.labelTop}}
                aria-label={countryName}>
                <span className="gdp-label-row">{flag}<span>{countryName}</span></span>
              </div>
            </div>
          );
        })}
      </div>
    </main>
  );
}
