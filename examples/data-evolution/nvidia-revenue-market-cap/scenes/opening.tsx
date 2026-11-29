import {useEffect} from 'react';
import {useSceneContext, type CodeSceneProps} from '../src/code-scene/context';
import marketSnapshots from './market-snapshots.json';
import revenueQuarters from './revenue-quarters.json';
import './overview.css';

type Observation = {date: string; value: number};

const xStart = 89;
const xEnd = 825;
const yTop = 19;
const yBottom = 251;
const firstDate = Date.parse('2023-01-01');
const lastDate = Date.parse(marketSnapshots.at(-1)!.date);
const years = ['2023', '2024', '2025', '2026'];

function dateX(date: string) {
  return xStart + (Date.parse(date) - firstDate) / (lastDate - firstDate) * (xEnd - xStart);
}

function Plot({kind, rows}: {kind: 'revenue' | 'market'; rows: Observation[]}) {
  const isRevenue = kind === 'revenue';
  const ticks = isRevenue ? [1200, 600, 0] : [6, 3, 0];
  const y = (value: number) => yBottom - value / ticks[0] * (yBottom - yTop);
  const points = rows.map(({date, value}) => ({
    x: dateX(date),
    y: y(isRevenue ? value / 100 : value),
  }));
  const latest = points.at(-1)!;
  const high = rows.reduce((best, current) => current.value > best.value ? current : best);

  return (
    <svg className="nv-plot" viewBox={isRevenue ? '0 0 848 257' : '0 0 848 309'} aria-hidden="true">
      {isRevenue && <defs>
        <linearGradient id="nv-bar" x1="0" x2="0" y1="0" y2="1" gradientUnits="objectBoundingBox">
          <stop stopColor="#9bce70"/>
          <stop offset="1" stopColor="#57744c"/>
        </linearGradient>
        <linearGradient id="nv-last-bar" x1="0" x2="0" y1="0" y2="1" gradientUnits="objectBoundingBox">
          <stop stopColor="#c1f391"/>
          <stop offset="1" stopColor="#78b24c"/>
        </linearGradient>
      </defs>}
      {ticks.map(tick => (
        <g key={tick}>
          <text className="nv-tick" x={xStart - 16} y={y(tick) + 9} textAnchor="end">{tick}</text>
          <line x1={xStart} x2={xEnd} y1={y(tick)} y2={y(tick)} stroke="#c4cfc9" opacity={tick === 0 ? .37 : .16}/>
        </g>
      ))}
      {isRevenue ? points.map((point, index) => (
        <rect key={rows[index].date} x={point.x - 10} y={point.y} width={20} height={yBottom - point.y}
          rx={3} fill={point === latest ? 'url(#nv-last-bar)' : 'url(#nv-bar)'}/>
      )) : (
        <>
          <polyline points={points.map(point => `${point.x},${point.y}`).join(' ')}
            fill="none" stroke="#c4d9e1" strokeWidth={4} strokeLinejoin="round" strokeLinecap="round"/>
          <circle cx={dateX(high.date)} cy={y(high.value)} r={5} fill="#c4d9e1"/>
          <text className="nv-tick" x={dateX(high.date) - 8} y={y(high.value) - 15}
            textAnchor="end">{high.value.toFixed(2)}</text>
          <line x1={latest.x} x2={latest.x} y1={latest.y + 12} y2={yBottom}
            stroke="#d4e5ec" strokeWidth={1.5} strokeDasharray="4 6" opacity={.45}/>
          <circle cx={latest.x} cy={latest.y} r={8} fill="#e2eff3"/>
          {years.map(year => (
            <text key={year} className="nv-tick" x={dateX(`${year}-01-01`)} y={291}
              textAnchor={year === years[0] ? 'start' : 'middle'}>{year}</text>
          ))}
        </>
      )}
    </svg>
  );
}

export default function Opening({width, height}: CodeSceneProps) {
  const {ready} = useSceneContext();
  useEffect(() => {ready();}, [ready]);
  const revenue = revenueQuarters.at(-1)!;
  const market = marketSnapshots.at(-1)!;

  return (
    <main className="nv-overview" style={{width, height}}>
      <div className="nv-body">
        <div className="nv-company">英伟达<span>NVIDIA</span></div>
        <h1>营收新高，<br/><span>市值却回落</span></h1>
        <section className="nv-panel nv-revenue" aria-label="季度营收">
          <div className="nv-panel-head">
            <div><h2><i aria-hidden="true"/>季度营收</h2><div className="nv-meta">FY2027 Q3 · 10.25 财季末</div></div>
            <div className="nv-value">{Math.round(revenue.value / 100)}<span>亿美元</span></div>
          </div>
          <Plot kind="revenue" rows={revenueQuarters}/>
        </section>
        <section className="nv-panel nv-market" aria-label="收盘市值">
          <div className="nv-panel-head">
            <div><h2><i aria-hidden="true"/>收盘市值</h2><div className="nv-meta">{market.date.replaceAll('-', '.')}</div></div>
            <div className="nv-value">{market.value.toFixed(2)}<span>万亿美元</span></div>
          </div>
          <Plot kind="market" rows={marketSnapshots}/>
        </section>
        <div className="nv-sources">营收按财季末 · 市值按月末取样，另取 11.20 和 11.27</div>
      </div>
    </main>
  );
}
