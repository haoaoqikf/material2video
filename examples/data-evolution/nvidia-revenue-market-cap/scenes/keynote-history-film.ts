import raw from './history-film-data.json';
import type {Observation} from './keynote-history-motion';

export const filmStart = Date.parse('1999-01-22');
export const filmEnd = Date.parse('2026-11-27');
export const terminalFrame = 1680;
export const filmFrames = 1800;
const fps = 30;
const year = 365.25 * 86_400_000;
const localSpan = 4.72 * year;
const sales = raw.sales as Observation[];
const market = raw.market as Observation[];
const fiscalYearEnds = new Set(sales.filter(point => point.date.slice(5,7)==='01').map(point => Date.parse(point.date)));
const ticks = Array.from({length:28},(_,index)=>1999+index);
const headlineYears = new Set([1999,2008,2016,2023,2026]);
const intermediateYears = new Set([2002,2005,2011,2013,2019,2021]);
const finalFortnight = Date.parse('2026-11-13');
export type DateFocus = {start:number; amount:number};
const panoramas = [
  {reveal:354, wide:395, returnAt:429, local:477},
  {reveal:1164, wide:1210, returnAt:1274, local:1330},
  {reveal:1558, wide:terminalFrame, returnAt:filmFrames, local:filmFrames+1},
];

const beats = [
  [0,'1999-01-22'], [16,'1999-01-22'], [205,'2002-12-31'],
  [378,'2008-12-31'], [558,'2013-12-31'], [790,'2019-12-31'],
  [944,'2021-10-31'], [1134,'2022-12-31'], [1305,'2023-12-29'],
  [1450,'2024-12-31'], [1544,'2025-12-31'], [1602,'2026-07-31'],
  [1632,'2026-09-30'], [1665,'2026-11-20'], [terminalFrame,'2026-11-27'],
].map(([frame, day]) => ({frame: Number(frame), date: Date.parse(String(day))}));

const ranges = [
  ['2004-08-01','2005-11-30',5000,24000],
  ['2014-07-01','2016-01-31',10000,80000],
  ['2016-11-01','2017-10-31',16000,200000],
  ['2019-03-01','2020-06-30',30000,450000],
  ['2020-10-01','2021-06-30',45000,1050000],
  ['2023-01-01','2023-05-15',60000,1600000],
  ['2023-09-01','2024-03-01',140000,3800000],
  ['2024-07-01','2025-01-31',235000,5200000],
  ['2025-08-01','2026-03-31',400000,6000000],
].map(([start, end, upper, lower]) => ({
  start: Date.parse(String(start)), end: Date.parse(String(end)), upper: Number(upper), lower: Number(lower),
}));

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const mix = (a: number, b: number, progress: number) => a + (b-a)*progress;
function smooth(progress: number) {
  const phase = clamp(progress);
  return phase*phase*(3-2*phase);
}

export function filmDate(seconds: number) {
  const frame = seconds * fps;
  const index = beats.findIndex(beat => beat.frame >= frame);
  if (index < 0) return filmEnd;
  if (index === 0) return filmStart;
  const a = beats[index-1];
  const b = beats[index];
  return mix(a.date,b.date,clamp((frame-a.frame)/(b.frame-a.frame)));
}

function graphScale(cursor: number) {
  let upper = 2500;
  let lower = 8000;
  for (const range of ranges) {
    if (cursor < range.start) break;
    if (cursor >= range.end) {
      upper = range.upper;
      lower = range.lower;
      continue;
    }
    const phase = (cursor-range.start)/(range.end-range.start);
    const progress = smooth(phase);
    return {
      salesMax: mix(upper,range.upper,progress),
      marketMax: mix(lower,range.lower,progress),
    };
  }
  return {salesMax:upper,marketMax:lower};
}

export function filmView(seconds: number, cursor = filmDate(seconds)) {
  const frame = fps*seconds;
  const zoom = panoramas.find(window => window.reveal <= frame && frame < window.local);
  const overview = zoom ? Math.min(smooth((frame-zoom.reveal)/(zoom.wide-zoom.reveal)),
    1-smooth((frame-zoom.returnAt)/(zoom.local-zoom.returnAt))) : 0;
  const localStart = Math.max(filmStart,Math.min(filmEnd-localSpan,cursor-localSpan*.76));
  const panoramicEnd = Math.min(filmEnd,cursor+(cursor-filmStart)*.055);
  const start = mix(localStart,filmStart,overview);
  const end = mix(localStart+localSpan,panoramicEnd,overview);
  const displayedYears = (end-start)/year;
  const focus = {start:finalFortnight,amount:smooth((frame-1648)/(terminalFrame-1648))};
  return {
    start, end, sales, market,
    ...graphScale(cursor),
    overview,
    focus,
    barWidth: mix(mix(36,29,smooth((frame-385)/110)),Math.min(22,360/displayedYears),overview),
    ticks,
    salesBasis:'10 月 25 日',
    movingWindow:true,
  };
}

export function yearVisibility(label: number, span: number) {
  if (headlineYears.has(label)) return 1;
  const years = span/year;
  return intermediateYears.has(label) ? 1-smooth((years-11)/4) : 1-smooth((years-6)/4);
}

export function isFiscalYearEnd(time: number) {
  return fiscalYearEnds.has(time);
}

export function chartTimeFraction(time: number, start: number, end: number, focus?: DateFocus) {
  const fraction = (time-start)/(end-start);
  if (!focus?.amount) return fraction;
  // Reserve the final tenth for the last two weeks while keeping each part time-proportional.
  const boundary = (focus.start-start)/(end-start);
  const expanded = mix(boundary,.90,focus.amount);
  return fraction<boundary
    ? fraction*expanded/boundary
    : expanded+(fraction-boundary)*(1-expanded)/(1-boundary);
}
