import {useEffect} from 'react';
import {useSceneContext, type CodeSceneProps} from '../src/code-scene/context';
import market from './market-snapshots.json';
import revenue from './revenue-quarters.json';
import './silent-window.css';

const cap = market.slice(-6);
const sales = revenue.slice(-2);
const beats: [number, string][] = [
  [0, cap[0].date], [0.9, cap[0].date],
  [2.7, cap[2].date], [3.15, cap[2].date],
  [3.6, sales[1].date], [4.4, cap[3].date], [5.6, cap[3].date],
  [6.65, cap[4].date], [7.15, cap[4].date], [8.1, cap[5].date],
];
const left = 82;
const right = 770;
const revenueBase = 436;
const marketBase = 894;
const green = '#b9f382';
const silver = '#d7e8ed';
const time = (date: string) => Date.parse(date);
const startDate = time('2026-07-17');
const endDate = time(cap[5].date);
const x = (date: number) => left + (date - startDate) * (right - left) / (endDate - startDate);
const dateX = (date: string) => x(time(date));
const saleY = (value: number) => revenueBase - value / 1200 * 264;
const capY = (value: number) => marketBase - value / 6 * 260;
const monthDay = (date: string) => date.slice(5).replace('-', '.');
const dollars = (millions: number) => Math.round(millions / 100);
const mix = (from: number, to: number, ratio: number) => from + (to - from) * ratio;
const capLine = cap.map(point => `${dateX(point.date)},${capY(point.value)}`).join(' ');
const marks = [
  {point: cap[2], dx: 0, dy: -22},
  {point: cap[4], dx: -13, dy: 49},
  {point: cap[5], dx: 17, dy: 9},
];

function progress(seconds: number, start: number, end: number) {
  return Math.max(0, Math.min(1, (seconds - start) / (end - start)));
}

function cursorAt(seconds: number) {
  for (let index = 1; index < beats.length; index++) {
    const [end, to] = beats[index];
    if (seconds <= end) {
      const [start, from] = beats[index - 1];
      return mix(time(from), time(to), progress(seconds, start, end));
    }
  }
  return endDate;
}

function Grid({ticks, y}: {ticks: number[]; y: (value: number) => number}) {
  return ticks.map(value => (
    <g key={value}>
      <text className="nv-window-tick" x={left - 16} y={y(value) + 10} textAnchor="end">{value}</text>
      <path d={`M ${left} ${y(value)} H ${right}`} stroke="#bccbc5" opacity={value === 0 ? .32 : .16}/>
    </g>
  ));
}

export default function SilentWindow({width, height}: CodeSceneProps) {
  const {ready, elapsedSeconds} = useSceneContext();
  useEffect(() => {ready();}, [ready]);
  const seconds = elapsedSeconds;
  const cursor = cursorAt(seconds);
  const draw = progress(seconds, 3.6, 4.32);
  const barGrowth = 1 - (1 - draw) ** 3;
  const newestSale = draw === 1 ? sales[1] : sales[0];
  const shownMarket = cap.filter(point => time(point.date) <= cursor + .01);
  const newestCap = shownMarket.at(-1) ?? cap[0];
  const upperX = dateX(sales[1].date);
  const closing = seconds >= 8.1;
  const qoq = Math.round((sales[1].value / sales[0].value - 1) * 100);

  return (
    <main className="nv-window" style={{width, height}}>
      <div className="nv-window-inner">
        <div className="nv-window-company">英伟达 <span>NVIDIA</span></div>
        <h1>营收创新高<br/><span>{closing ? '市值回落后反弹' : '市值怎么走？'}</span></h1>
        <svg viewBox="0 0 868 1002" className="nv-window-graph" aria-label="英伟达季度营收和收盘市值">
          <defs>
            <clipPath id="nv-visible-cap"><rect x={left} y={520} width={Math.max(0, x(cursor) - left) + 1} height={385}/></clipPath>
            <linearGradient id="nv-silent-sale" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor={green}/><stop offset="1" stopColor="#749d52"/>
            </linearGradient>
          </defs>
          <path d="M 0 6 H 854 M 0 504 H 854" stroke="#c5d1c6" opacity=".30"/>
          <text className="nv-window-metric" x="0" y="75">季度营收</text>
          <text className="nv-window-detail" x="0" y="122">财季末 {monthDay(newestSale.date)}</text>
          <text className="nv-window-number" x="852" y="95" textAnchor="end" fill={green}>{dollars(newestSale.value)}<tspan className="nv-window-units" dx="10">亿美元</tspan></text>
          <text className="nv-window-metric" x="0" y="570">收盘市值</text>
          <text className="nv-window-detail" x="0" y="617">交易日 {monthDay(newestCap.date)}</text>
          <text className="nv-window-number" x="852" y="590" textAnchor="end" fill={silver}>{newestCap.value.toFixed(2)}<tspan className="nv-window-units" dx="10">万亿美元</tspan></text>
          <Grid ticks={[1200, 600, 0]} y={saleY}/>
          <Grid ticks={[6, 3, 0]} y={capY}/>
          <path d={`M ${x(cursor)} 150 V ${revenueBase} M ${x(cursor)} 643 V ${marketBase}`}
            stroke="#d1dfd8" strokeDasharray="4 8" opacity={.32}/>
          {sales.map((quarter, index) => {
            const top = mix(revenueBase, saleY(quarter.value / 100), index === 0 ? 1 : barGrowth);
            return <g key={quarter.date}>
              <rect x={dateX(quarter.date) - 18} y={top} width={36} height={revenueBase - top}
                rx={4} fill={index === 0 ? '#7c9f68' : 'url(#nv-silent-sale)'}/>
              {(index === 0 || draw === 1) && <text className="nv-window-detail" x={dateX(quarter.date)}
                y={revenueBase + 39} textAnchor="middle">{monthDay(quarter.date)}</text>}
            </g>;
          })}
          {draw === 1 && <>
            <path d={`M ${dateX(sales[0].date) + 25} ${saleY(sales[0].value / 100)} H ${upperX - 24}`}
              stroke="#a6c892" strokeDasharray="5 7" opacity={.54}/>
            <text className="nv-window-change" x={upperX - 37} y={saleY(sales[1].value / 100) + 21}
              fill={green} textAnchor="end">较上季 +{qoq}%</text>
          </>}
          <polyline points={capLine} clipPath="url(#nv-visible-cap)"
            fill="none" stroke={silver} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round"/>
          {shownMarket.map(point => (
            <circle key={point.date} cx={dateX(point.date)} cy={capY(point.value)}
              r={point === newestCap ? 7 : 4.5} fill={silver}/>
          ))}
          {marks.filter(({point}) => time(point.date) <= cursor + .01).map(({point, dx, dy}) => (
            <text key={point.date} x={dateX(point.date) + dx} y={capY(point.value) + dy} fill={silver}
              textAnchor={dx < 0 ? 'end' : dx > 0 ? 'start' : 'middle'} className="nv-window-marker">{point.value.toFixed(2)}</text>
          ))}
          {['2026-08-01', '2026-09-01', '2026-10-01', '2026-11-01'].map((date, index) => (
            <text key={date} className="nv-window-tick" x={dateX(date)} y="938" textAnchor="middle">{index + 8}月</text>
          ))}
          <text className="nv-window-detail" x="852" y="985" textAnchor="end">2026 年 · 市值为收盘快照</text>
        </svg>
      </div>
    </main>
  );
}
