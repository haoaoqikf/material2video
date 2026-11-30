import {useEffect} from 'react';
import {useSceneContext, type CodeSceneProps} from '../src/code-scene/context';
import longHistory from './listed-history.json';
import quarters from './revenue-quarters.json';
import market from './market-snapshots.json';
import {historyClock, visibleAt, windowCut, type VisibleObservation} from './keynote-history-motion';
import {chartTimeFraction, filmDate, filmStart, filmEnd, filmView, isFiscalYearEnd, yearVisibility,
  type DateFocus} from './keynote-history-film';
import './keynote-history.css';

type Point = {date: string; value: number};
type Window = {
  start: string|number; end: string|number; sales: Point[]; market: Point[];
  salesMax: number; marketMax: number; ticks: number[];
  salesBasis?: string; marketBasis?: string; movingWindow?: boolean; barWidth?: number; overview?: number;
  focus?: DateFocus;
};
const date = (label: string|number) => typeof label === "number" ? label : Date.parse(label);
const record = ([label,value]: (string|number)[]): Point => ({date: String(label),value: Number(value)});

// These three quarters seed the rolling total for the first three displayed financial quarters.
const history = [
  {date: '2022-05-01', value: 8288},
  {date: '2022-07-31', value: 6704},
  {date: '2022-10-30', value: 5931},
  ...quarters,
];
const rolling = quarters.map((point, index) => ({
  date: point.date,
  value: history.slice(index,index+4).reduce((sum, item) => sum + item.value, 0),
}));
rolling[rolling.length-1].value = Number(longHistory.revenue.at(-1)![1]);

const early: Window = {
  start: '1999-01-22', end: '2003-01-26',
  sales: longHistory.revenue.slice(0,5).map(record),
  market: longHistory.olderMarket.slice(0,5).map(record),
  salesMax: 2500, marketMax: 8000, ticks: [1999,2000,2001,2002,2003],
  marketBasis: '2002 年末',
};
const late: Window = {
  start: '2023-01-01', end: '2026-11-27',
  sales: rolling,
  market: market.map(point => ({date: point.date, value: point.value * 1_000_000})),
  salesMax: 400000, marketMax: 6000000, ticks: [2023,2024,2025,2026],
  salesBasis: '10 月 25 日',
};
const left = 81;
const right = 876;
const top = 43;
const floor = 284;
const format = new Intl.NumberFormat('zh-CN', {maximumFractionDigits: 2});
const axisWhole = new Intl.NumberFormat('zh-CN', {maximumFractionDigits: 0});
const monthFormat = new Intl.DateTimeFormat('sv-SE',{year: 'numeric',month: '2-digit', timeZone: 'UTC'});

function GlassBar({x,y,width,current,depth,opacity}: {
  x:number;y:number;width:number;current:boolean;depth:{x:number;y:number};opacity:number;
}) {
  const start = x-width/2;
  const end = x+width/2;
  const {x: dx,y: dy} = depth;
  return <g opacity={opacity}>
    <path d={`M ${end} ${y} l ${dx} ${dy} V ${floor+dy} l ${-dx} ${-dy} Z`}
      fill={current ? '#3e7130' : '#294331'}/>
    <path d={`M ${start} ${y} H ${end} V ${floor} H ${start} Z`}
      fill={current ? 'url(#keynote-current)' : 'url(#keynote-history)'}/>
    <path d={`M ${start} ${y} l ${dx} ${dy} h ${width} l ${-dx} ${-dy} Z`}
      fill={current ? '#b8ec8b' : '#658571'}/>
    <path d={`M ${start+.5} ${y+.5} H ${end-.5}`}
      stroke={current ? '#e0ffc3' : '#9ab8a2'} strokeOpacity={current ? .72 : .40}/>
  </g>;
}

function Plot({view, kind, series, cursor}: {
  view:Window;kind:'sales'|'market';series:VisibleObservation[];cursor?:number;
}) {
  const isSales = kind === 'sales';
  const startDate = date(view.start);
  const endDate = date(view.end);
  const span = endDate-startDate;
  const overview = view.overview ?? 0;
  const depth = {x:8-4*overview,y:-6+3*overview};
  const firstInside = view.movingWindow ? series.findIndex(point => point.time >= startDate) : 0;
  const windowed = firstInside < 0 ? series.slice(-1) : series.slice(Math.max(0,firstInside-1));
  // NVIDIA fiscal years close in January. Keep the active quarter at every zoom.
  const points = isSales && overview === 1
    ? windowed.filter((point,index) => index === windowed.length-1 || isFiscalYearEnd(point.time))
    : windowed;
  const max = isSales ? view.salesMax : view.marketMax;
  const divisor = !isSales && view.marketMax >= 1_000_000 ? 1_000_000 : 100;
  const x = (timestamp:number) => left + chartTimeFraction(timestamp,startDate,endDate,view.focus)*(right-left);
  const focusX = view.focus?.amount ? x(view.focus.start) : undefined;
  const focusOpacity = view.focus?.amount ?? 0;
  const y = (value:number) => floor - value/max*(floor-top);
  const coords = points.map(point => [x(point.time),y(point.value)]);
  const edge = coords.map(pair => pair.join(',')).join(' ');
  const back = coords.slice().reverse().map(([px,py]) => `${px+depth.x},${py+depth.y}`).join(' ');
  const last = coords.at(-1);
  const mid = (top+floor)/2;
  const barWidth = view.barWidth ?? (view.sales.length > 10 ? 29 : 36);
  const clip = `chart-window-${kind}`;
  const upperLabel = view.movingWindow && divisor === 100 ? axisWhole : format;
  const upperClass = view.movingWindow ? 'keynote-axis keynote-axis-limit' : 'keynote-axis';

  return (
    <svg className="keynote-plot" viewBox={`0 0 904 ${isSales ? 309 : 364}`} aria-hidden="true">
      <defs><clipPath id={clip}><rect x={left-18} y={top-12} width={right-left+44} height={floor-top+20}/></clipPath></defs>
      <path d={`M ${left} ${top} H ${right} M ${left} ${mid} H ${right}`}
        fill="none" stroke="#dfe7e3" opacity=".115"/>
      <path d={`M ${left} ${floor} H ${right}`} stroke="#a2afa9" opacity=".51"/>
      <text x={left-17} y={top+9} textAnchor="end" className={upperClass}>{upperLabel.format(max/divisor)}</text>
      <text x={left-17} y={floor+9} textAnchor="end" className="keynote-axis">0</text>
      {focusX !== undefined && <path d={`M ${focusX} ${top} V ${floor}`}
        stroke="#b4c1b9" opacity={focusOpacity*.32} strokeDasharray="2 5"/>}
      {cursor !== undefined && <path d={`M ${x(cursor)} ${top} V ${floor}`}
        stroke="#b4c1b9" strokeWidth="1" opacity=".22" strokeDasharray="4 6"/>}
      <g clipPath={view.movingWindow ? `url(#${clip})` : undefined}>
      {isSales ? coords.map(([px,py],index) => {
        const current = index===coords.length-1;
        // Reduce the neighboring bar's overlap while the bright column passes it.
        const annual = isFiscalYearEnd(points[index].time);
        const opacity = current || annual ? 1 : 1-overview;
        const intoCurrent = cursor !== undefined && !current && last![0]-px < barWidth+depth.x;
        const width = intoCurrent ? Math.min(barWidth, Math.max(0, 2*(last![0]-px)-barWidth-depth.x)) : barWidth;
        return width>1 && opacity>0 && <GlassBar key={points[index].observed ? points[index].time : 'active'}
          x={px} y={py} width={width} current={current} depth={depth} opacity={opacity}/>;
      }) : <>
        {last && <>
          {cursor === undefined && <path d={`M ${last[0]} ${last[1]+12} V ${floor}`} stroke="#ccd7d5"
            strokeWidth="1.4" opacity=".30" strokeDasharray="4 7"/>}
          {coords.length>1 && <>
            <polygon points={edge+' '+back} fill="#637177" opacity=".48"/>
            <polyline points={edge} stroke="#d9e3e1" fill="none" strokeWidth={4.6-1.15*overview}
              strokeLinejoin="round" strokeLinecap="round"/>
          </>}
          <circle cx={last[0]} cy={last[1]} r="6" fill="#eef4f1"/>
        </>}
      </>}
      </g>
      {!isSales && view.ticks.map((year,index) => {
        const label = view.movingWindow ? (year===1999 ? filmStart : `${year}-01-01`)
          : index===0 ? view.start : `${year}-01-01`;
        const px = x(date(label));
        const ipo = view.movingWindow && year===1999;
        if (view.movingWindow && (px < left-(ipo?27:0) || px > right)) return null;
        const opacity = ipo ? Math.min(1,1+(px-left)/27)
          : view.movingWindow && date(label)!==startDate ? Math.min(1,(px-left)/27,(right-px)/27) : 1;
        const density = view.movingWindow ? yearVisibility(year,span) : 1;
        if (density===0) return null;
        return <text key={year} x={ipo?Math.max(left,px):px} y={343} textAnchor={px<=left+16 ? 'start' : 'middle'}
          opacity={opacity*density} className="keynote-axis">{year}</text>;
      })}
      {!isSales && focusX !== undefined && <g opacity={Math.max(0,(focusOpacity-.8)*5)}>
        <path d={`M ${focusX} 360 v -5 H ${right} v 5`} stroke="#87958e" fill="none"/>
        <text x={(focusX+right)/2} y={383} textAnchor="middle" className="keynote-axis">11 月</text>
      </g>}
    </svg>
  );
}

function Metric({view, kind, cursor, explain}: {view:Window;kind:'sales'|'market';cursor?:number;explain?:boolean}) {
  const sales = kind==='sales';
  const values = sales ? view.sales : view.market;
  const series = visibleAt(values,cursor ?? date(view.end));
  const observation = series.at(-1);
  const value = observation?.value ?? 0;
  const inTrillions = !sales && view.marketMax>=1_000_000;
  const units = inTrillions ? '万亿美元' : '亿美元';
  const scaled = value / (inTrillions ? 1_000_000 : 100);
  const number = sales && value>=100000 ? format.format(Math.round(scaled)) : format.format(scaled);
  const basis = cursor === undefined || cursor >= date(values.at(-1)!.date)
    ? (sales ? view.salesBasis : view.marketBasis)
    : (sales && explain && observation && !observation.observed ? '动画过渡' : undefined);

  return <section className="keynote-metric" aria-label={sales ? '近四季营收' : '收盘市值'}>
    <div className="keynote-metric-head">
      <h2>{sales ? '近四季营收' : '收盘市值'}{basis && <span> · {basis}</span>}</h2>
      <div className="keynote-amount">
        {observation && !observation.observed && <small className="keynote-approx">≈</small>}
        {observation ? number : '—'}{observation && <span>{units}</span>}
      </div>
    </div>
    <Plot view={view} kind={kind} series={series} cursor={cursor}/>
  </section>;
}

export default function KeynoteHistory({width,height,props}:CodeSceneProps) {
  const {ready,elapsedSeconds} = useSceneContext();
  useEffect(() => {ready();}, [ready]);
  const fullHistory = props.fullHistory === true;
  const motion = fullHistory || props.animated === true;
  const cursor = fullHistory ? filmDate(elapsedSeconds) : motion ? historyClock(elapsedSeconds) : undefined;
  const view = fullHistory ? filmView(elapsedSeconds,cursor) : elapsedSeconds < (motion ? windowCut : 1) ? early : late;
  const month = monthFormat.format(cursor ?? date(view.end)).replace('-','.');
  const stamp = cursor === filmStart ? '1999.01.22'
    : cursor === filmEnd || view === late && cursor === undefined ? '2026.11.27' : month;
  return <main className="keynote-history" style={{width,height}}>
    <svg width="0" height="0" className="keynote-geometry" aria-hidden="true">
      <defs>
        <linearGradient id="keynote-current" x1="0" x2="1">
          <stop stopColor="#9add63"/><stop offset=".17" stopColor="#a8e579"/>
          <stop offset=".50" stopColor="#76b653"/><stop offset="1" stopColor="#5d9a47"/>
        </linearGradient>
        <linearGradient id="keynote-history" x1="0" x2="1">
          <stop stopColor="#587c61"/><stop offset=".17" stopColor="#688f70"/>
          <stop offset=".56" stopColor="#456b51"/><stop offset="1" stopColor="#375642"/>
        </linearGradient>
      </defs>
    </svg>
    <div className="keynote-sheet">
      <header className="keynote-title">
        <h1>英伟达</h1>
        <time>{stamp}</time>
      </header>
      <Metric view={view} kind="sales" cursor={cursor} explain={motion && elapsedSeconds<1.85}/>
      <Metric view={view} kind="market" cursor={cursor}/>
    </div>
  </main>;
}
