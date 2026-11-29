// The two windows are representative excerpts. The edit from 2003 to 2023 is a cut.
export const windowCut = 4;
const time = Date.parse;
const early = [
  [0,'1999-01-22'], [.38,'1999-01-22'], [.62,'1999-01-31'],
  [1.35,'2000-01-30'], [2.1,'2001-12-31'], [3.1,'2002-12-31'],
  [3.55,'2003-01-26'],
] as const;
const late = [
  [windowCut,'2023-01-31'], [4.84,'2023-06-30'], [6.02,'2024-12-31'],
  [7.18,'2026-04-26'], [7.82,'2026-09-30'], [8.36,'2026-11-20'],
  [8.9,'2026-11-27'],
] as const;

export function historyClock(seconds: number): number {
  const route = seconds < windowCut ? early : late;
  const target = route.findIndex(([moment]) => moment >= seconds);
  if (target < 0) return time(route[route.length-1][1]);
  if (target === 0) return time(route[0][1]);
  const [a, start] = route[target-1];
  const [b, end] = route[target];
  return time(start)+(time(end)-time(start))*(seconds-a)/(b-a);
}

export type Observation = {date:string;value:number};
export type VisibleObservation = {time:number;value:number;observed:boolean};

export function visibleAt(values: Observation[], cursor: number): VisibleObservation[] {
  const index = values.findIndex(value => time(value.date) > cursor);
  const observed = (index < 0 ? values : values.slice(0,index))
    .map(value => ({time:time(value.date),value:value.value,observed:true}));
  const last = observed.at(-1);
  if (!last || index < 0 || cursor === last.time) return observed;
  const next = values[index];
  const progress = (cursor-last.time)/(time(next.date)-last.time);
  return [...observed, {time:cursor,value:last.value+(next.value-last.value)*progress,observed:false}];
}
