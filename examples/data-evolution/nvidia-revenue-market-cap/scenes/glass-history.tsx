import {useEffect} from 'react';
import {useSceneContext, type CodeSceneProps} from '../src/code-scene/context';
import history from './listed-history.json';
import recentMarket from './market-snapshots.json';
import './glass-history.css';

type Point = {time: number; value: number};
type XY = [number, number];
const date = (text: string) => Date.parse(text);
const monthFormat = new Intl.DateTimeFormat('sv-SE', {year: 'numeric', month: '2-digit', timeZone: 'UTC'});
const makePoints = (items: (string | number)[][]): Point[] =>
  items.map(([label, value]) => ({time: date(String(label)), value: Number(value)}));
const revenue = makePoints(history.revenue);
const caps = [
  ...makePoints(history.olderMarket),
  ...recentMarket.map(({date: label, value}) => ({time: date(label), value: value * 1_000_000})),
];
const start = caps[0].time;
const end = caps.at(-1)!.time;
const year = 365.25 * 86400000;
const timeline = [
  {time: 0, value: start}, {time: .65, value: start}, {time: 2.2, value: date('2003-01-26')},
  {time: 4.3, value: date('2017-01-29')}, {time: 6.2, value: date('2021-12-31')},
  {time: 7.45, value: date('2023-01-29')}, {time: 9.25, value: date('2025-01-26')},
  {time: 11.9, value: end},
];
const revScale = [
  {time: 0, value: 2500}, {time: 2.2, value: 2600}, {time: 4.3, value: 10000},
  {time: 6.2, value: 33000}, {time: 7.45, value: 45000}, {time: 9.25, value: 162000},
  {time: 11.9, value: 400000},
];
const capScale = [
  {time: 0, value: 7500}, {time: 2.2, value: 8500}, {time: 4.3, value: 126000},
  {time: 6.2, value: 950000}, {time: 7.45, value: 1080000}, {time: 9.25, value: 3750000},
  {time: 11.9, value: 6000000},
];
const left = 54;
const right = 785;
const base = 329;
const top = 70;
const depth = {x: 37, y: -28};

function sample(points: Point[], time: number) {
  if (time <= points[0].time) return points[0].value;
  const index = points.findIndex(point => point.time >= time);
  if (index < 0) return points.at(-1)!.value;
  const first = points[index - 1];
  const next = points[index];
  const portion = (time - first.time) / (next.time - first.time);
  return first.value + (next.value - first.value) * portion;
}

function amount(value: number) {
  const large = value >= 1_000_000;
  return {
    number: large ? (value / 1_000_000).toFixed(2) : (value / 100).toFixed(value < 1_000 ? 2 : 1),
    unit: large ? '万亿美元' : '亿美元',
  };
}

function Solid({x, y, width, bright, thin}: {x: number; y: number; width: number; bright: boolean; thin?: boolean}) {
  const dx = thin ? 14 : 23;
  const dy = thin ? 10 : 17;
  return <g opacity={bright ? 1 : .68}>
    <ellipse cx={x + width * .55 + dx * .38} cy={base + 6} rx={width + dx} ry={15}
      fill="url(#history-footlight)" opacity={bright ? .8 : .27}/>
    <path d={`M ${x} ${base} H ${x+width} L ${x+width+dx} ${base+dy*.47} L ${x+dx} ${base+dy*.47} Z`}
      fill="#a9fa6a" opacity={bright ? .44 : .13}/>
    <path d={`M ${x+width} ${y} l ${dx} ${-dy} V ${base-dy} l ${-dx} ${dy} Z`}
      fill="url(#history-side)" stroke="#92bd82" strokeWidth="1.1"/>
    <path d={`M ${x} ${y} H ${x+width} V ${base} H ${x} Z`}
      fill={bright ? 'url(#history-hero)' : 'url(#history-front)'} stroke={bright ? '#dcffb4' : '#b2dca1'} strokeWidth="1.2"/>
    <path d={`M ${x} ${y} l ${dx} ${-dy} h ${width} l ${-dx} ${dy} Z`}
      fill={bright ? 'url(#history-top-light)' : '#86bb7a'} stroke={bright ? '#e1ffc5' : '#aad99f'} strokeWidth="1.25"/>
    {y < base - 30 && <path d={`M ${x+width*.20} ${y+5} V ${base-6} M ${x+width*.80} ${y+4} V ${base-4}`}
      stroke={bright ? '#eaffc4' : '#c1eeb9'} opacity={bright ? .48 : .20} strokeWidth={bright ? 2 : 1}/>}
  </g>;
}

function Stage({kind, cursor, x, scale, value, bright, id}: {
  kind: 'revenue' | 'cap'; cursor: number; x: (time: number) => number; scale: number; value: number; bright: boolean; id: string;
}) {
  const isRevenue = kind === 'revenue';
  const y = (number: number) => base - Math.min(1, number / scale) * (base - top);
  const previous = (isRevenue ? revenue : caps).filter(point => point.time < cursor);
  const headX = x(cursor);
  const track: XY[] = [...previous.map(point => [x(point.time), y(point.value)] as XY), [headX, y(value)]];
  const polyline = track.map(point => point.join(',')).join(' ');
  const side = track.slice().reverse().map(([px, py]) => `${px+7},${py+11}`).join(' ');
  const label = amount(scale);
  return (
    <svg viewBox="0 0 860 375" className="nv-history-stage" aria-hidden="true">
      <defs>
        <linearGradient id={id+'-floor'} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor={isRevenue ? '#2e492f' : '#294253'} stopOpacity=".62"/>
          <stop offset="1" stopColor="#14232b" stopOpacity=".85"/>
        </linearGradient>
        <linearGradient id={id+'-lip'} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#405063"/><stop offset="1" stopColor="#131d29"/>
        </linearGradient>
      </defs>
      <path d={`M ${left} ${top} H ${right} M ${left} ${(base+top)/2} H ${right}`}
        fill="none" stroke="#8fa6b6" opacity=".16"/>
      <text x={left} y={top-15} className="nv-stage-scale">{label.number} {label.unit}</text>
      <path d={`M ${left-24} ${base} H ${right+30} L ${right+30+depth.x} ${base+depth.y} H ${left-24+depth.x} Z`}
        fill={`url(#${id}-floor)`} stroke="#697f91" strokeOpacity=".68"/>
      <path d={`M ${left-24} ${base} H ${right+30} v 17 H ${left-24} Z`}
        fill={`url(#${id}-lip)`} stroke="#657b91" strokeOpacity=".55"/>
      <path d={`M ${right+30} ${base} l ${depth.x} ${depth.y} v 17 l ${-depth.x} ${-depth.y} Z`}
        fill="#1b2c39" stroke="#6d828b" strokeOpacity=".58"/>
      <path d={`M ${left} ${base} H ${right}`} stroke="#b6d0d7" strokeOpacity=".62"/>
      {isRevenue ? <>
        {previous.map(point => {
          const px = x(point.time);
          const available = headX - px;
          const nearAnother = previous.some(other => other.time > point.time && x(other.time)-px < 18);
          return available > 23 && !nearAnother
            ? <Solid key={point.time} x={px-5} y={y(point.value)} width={13} bright={false} thin/>
            : null;
        })}
        <Solid x={headX-12} y={y(value)} width={28} bright={bright}/>
      </> : <>
        <path d={`M ${track.map(([px])=>`${px},${base-5}`).join(' L ')}`}
          fill="none" stroke="#9ee5fb" opacity=".12" strokeWidth="9"/>
        {track.length > 1 && <>
          <polygon points={polyline+' '+side} fill="#84b9d5" opacity=".54"/>
          <polyline points={polyline} fill="none" stroke="#b0d8e4" strokeWidth="11" opacity=".2" strokeLinejoin="round"/>
          <polyline points={polyline} fill="none" stroke="#e0f7ff" strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round"/>
        </>}
        <circle cx={headX} cy={y(value)} r="9" fill="#d9f6ff" stroke="#ffffff" strokeWidth="2"/>
      </>}
      <path d={`M ${headX} ${y(value)+11} V ${base+21}`} stroke={isRevenue ? '#d9ffbd' : '#cfedfa'}
        strokeDasharray="4 6" opacity=".5"/>
      <text x={left-9} y={base+39} className="nv-stage-scale" textAnchor="end">0</text>
      {!isRevenue && [1999, 2004, 2010, 2016, 2020, 2023, 2026].map(year => {
        const point = year === 1999 ? start : date(`${year}-01-01`);
        return point <= cursor && <text key={year} x={x(point)} y={base+39} className="nv-stage-scale"
          textAnchor={year === 1999 ? 'start' : 'middle'}>{year}</text>;
      })}
    </svg>
  );
}

export default function GlassHistory({width, height, durationInFrames, fps}: CodeSceneProps) {
  const {ready, elapsedSeconds} = useSceneContext();
  useEffect(() => {ready();}, [ready]);
  const visualTime = elapsedSeconds * 13 * fps / durationInFrames;
  const clock = sample(timeline,visualTime);
  const span = Math.max(year*5, Math.min(end-start, clock-start+year*2.1));
  const x = (time: number) => left + (time-start) / span * (right-left);
  const sales = sample(revenue, clock);
  const market = sample(caps, clock);
  const saleScale = Math.max(sample(revScale,visualTime), sales*1.10);
  const pastHigh = Math.max(...caps.filter(point=>point.time <= clock).map(point=>point.value));
  const stockScale = Math.max(sample(capScale,visualTime), Math.max(market,pastHigh)*1.08);
  const stamp = monthFormat.format(clock).replace('-', '.');
  const salesLabel = amount(sales);
  const capLabel = amount(market);
  const closed = clock >= end;
  const hasReport = clock >= revenue[0].time;
  const lastReport = clock >= revenue.at(-1)!.time;

  return (
    <main className="nv-history" style={{width,height}}>
      <svg aria-hidden="true" width="0" height="0" className="nv-history-defs">
        <defs>
          <linearGradient id="history-front" x1="0" x2="1">
            <stop stopColor="#304f33"/><stop offset=".39" stopColor="#80ad69" stopOpacity=".74"/>
            <stop offset=".62" stopColor="#548657" stopOpacity=".77"/><stop offset="1" stopColor="#c2e6a0"/>
          </linearGradient>
          <linearGradient id="history-hero" x1="0" x2="1">
            <stop stopColor="#86c447"/><stop offset=".28" stopColor="#d3ff97"/><stop offset=".42" stopColor="#75b744"/>
            <stop offset=".74" stopColor="#467837"/><stop offset=".93" stopColor="#b4ef74"/><stop offset="1" stopColor="#d9ffad"/>
          </linearGradient>
          <linearGradient id="history-side" x1="0" x2="1" y1="0" y2=".25">
            <stop stopColor="#79975b"/><stop offset=".35" stopColor="#243d2c"/><stop offset="1" stopColor="#668764"/>
          </linearGradient>
          <linearGradient id="history-top-light" x1="0" x2="1" y1="0" y2="1">
            <stop stopColor="#d5ff9c"/><stop offset=".57" stopColor="#a5ef77"/><stop offset="1" stopColor="#edffd5"/>
          </linearGradient>
          <radialGradient id="history-footlight">
            <stop stopColor="#b8f775" stopOpacity=".72"/>
            <stop offset=".55" stopColor="#8fd860" stopOpacity=".31"/>
            <stop offset="1" stopColor="#7abb5c" stopOpacity="0"/>
          </radialGradient>
        </defs>
      </svg>
      <div className="nv-history-body">
        <header>
          <div className="nv-history-company">英伟达 <span>NVIDIA</span></div>
          <h1>上市以来</h1>
          <div className="nv-history-time"><time>{clock === start ? '1999.01.22' : stamp}</time>
            <span>{clock === start ? '纳斯达克上市' : closed ? '11.27 收盘' : '1999—2026'}</span></div>
        </header>
        <section className="nv-history-panel" aria-label="近四季营收">
          <div className="nv-history-head">
            <div><h2>近四季营收</h2><p>{!hasReport ? '首份财年锚点 · 01.31' : lastReport ? '10.25 财季末' : '财季之间 · 动画过渡'}</p></div>
            <div className="nv-history-value nv-history-value-green">{hasReport ? salesLabel.number : '—'}<span>{salesLabel.unit}</span></div>
          </div>
          <Stage kind="revenue" cursor={clock} x={x} scale={saleScale} value={hasReport ? sales : 0} bright={hasReport} id="nv-upper"/>
        </section>
        <section className="nv-history-panel" aria-label="收盘市值">
          <div className="nv-history-head">
            <div><h2>收盘市值</h2><p>{clock === start || closed ? '收盘快照' : '快照之间 · 动画过渡'}</p></div>
            <div className="nv-history-value">{capLabel.number}<span>{capLabel.unit}</span></div>
          </div>
          <Stage kind="cap" cursor={clock} x={x} scale={stockScale} value={market} bright={true} id="nv-lower"/>
        </section>
        <div className="nv-history-foot">两图共用日期轴 · 各自刻度随历史量级拉远</div>
      </div>
    </main>
  );
}
