import {useCallback, useMemo, useRef} from 'react';
import type {CodeSceneProps} from '../src/code-scene/context';
import type {Look, Shot} from '../src/code-scene/cinematic/camera';
import {BODIES} from './bodies';
import {smooth, useNarration} from './clock';
import {useTextures, useTextureSources} from './world';
import {SolarSystem} from './solar-system';

export function shotAt(shots: Shot[], frame: number): Shot | null {
  return shots.find(shot => frame >= shot.startFrame && frame < shot.endFrame) ?? null;
}

/** 站点文字只在主体已经可辨后进入，并在离场前退席；不盖住天体和关键现象。 */
function labelOpacity(shot: Shot | null, frame: number, start: number, end: number): number {
  if (!shot?.segment) return 0;
  return Math.min(smooth((frame - start) / 24), smooth((end - frame) / 32));
}

export default function Journey(config: CodeSceneProps) {
  const clock = useNarration(config);
  const shots = (config.props.shots ?? []) as Shot[];
  const look = (config.props.look ?? {profile: 'deep-space-documentary'}) as Look;
  const frame = Math.round(clock.elapsedSeconds * config.fps);
  const shot = useMemo(() => shotAt(shots, frame), [shots, frame]);
  const active = shot && BODIES[shot.target] ? shot.target : 'sun';
  const body = BODIES[active];
  const window = shot?.segment ? config.segmentWindows[shot.segment] : undefined;
  const opening = frame < 180;
  const tail = shots.at(-1);
  const openingTitle = opening
    ? Math.min(smooth((frame - 16) / 34), smooth((168 - frame) / 28)) : 0;
  const openingCredits = opening
    ? Math.min(smooth((frame - 24) / 30), smooth((172 - frame) / 24)) : 0;
  const tailCredits = tail && frame >= tail.startFrame
    ? smooth((frame - Math.max(tail.startFrame + 50, config.durationInFrames - 260)) / 36) : 0;
  const outer = active === 'heliopause' || active === 'oort';
  // 木星初入画时盘面仍大，待其退到右栏后再淡入整组题注。
  const labelStart = window ? window.startFrame + 12 + (active === 'jupiter' ? 30 : 0) : Infinity;
  // 水星、木星退出时主体会横移到左栏；让题注先完整淡出，避免文字压在亮盘面上。
  const labelLeadOut: Record<string, number> = {mercury: -76, venus: -64, jupiter: -37};
  const labelEnd = shot && window ? Math.min(shot.endFrame - 14,
    window.endFrame + (labelLeadOut[active] ?? 56)) : -Infinity;
  const panel = labelOpacity(shot, frame, labelStart, labelEnd);
  const tailLine = tail && frame >= tail.startFrame
    ? smooth((frame - tail.startFrame - 20) / 46) : 0;
  const sources = useTextureSources();
  const textures = useTextures(sources);
  const ready = useRef(clock.ready);
  ready.current = clock.ready;
  const onReady = useCallback(() => ready.current(), []);
  const textShadow = '0 2px 26px rgba(1,4,10,0.92), 0 0 8px rgba(1,4,10,0.55)';
  return <div style={{position: 'relative', width: config.width, height: config.height,
    overflow: 'hidden', background: '#01040a', color: '#f2eee5', fontKerning: 'normal'}}>
    <div style={{position: 'absolute', inset: 0}}>
      {textures && <SolarSystem textures={textures} shots={shots} look={look} active={active}
        seconds={clock.elapsedSeconds} fps={config.fps} windows={config.segmentWindows} onReady={onReady}/>}
    </div>
    {/* 只保护左侧文字和底部字幕实际占用的空间，不再铺一条常驻黑色页眉或整块底部压暗。 */}
    <div style={{position: 'absolute', left: 0, top: 170, width: 660, height: 620,
      opacity: Math.max(panel, openingTitle),
      background: 'radial-gradient(ellipse at 8% 48%, rgba(1,4,10,0.72), rgba(1,4,10,0.28) 46%, transparent 72%)',
      pointerEvents: 'none'}}/>
    <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 186,
      background: 'linear-gradient(180deg, transparent, rgba(1,4,10,0.44))', pointerEvents: 'none'}}/>
    {openingTitle > 0 && <div style={{position: 'absolute', left: 88, top: 350, width: 660,
      opacity: openingTitle, textShadow}}>
      <div style={{fontSize: 16, letterSpacing: '0.34em', color: '#c5b391', marginBottom: 22}}>
        A JOURNEY THROUGH THE SOLAR SYSTEM
      </div>
      <div style={{fontSize: 82, fontWeight: 300, letterSpacing: '0.06em', lineHeight: 1.16}}>
        太阳系之旅
      </div>
      <div style={{width: 58, height: 1, marginTop: 30, background: 'rgba(216,194,154,0.72)'}}/>
      <div style={{fontSize: 27, lineHeight: 1.7, marginTop: 24, color: '#d8d1c5', letterSpacing: '0.05em'}}>
        从太阳出发，向深空而去
      </div>
    </div>}
    {panel > 0 && <div style={{position: 'absolute', left: 88, top: outer ? 220 : 356, width: 560,
      opacity: panel, textShadow}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 14, marginBottom: 17}}>
        <span style={{width: 22, height: 1, background: 'rgba(211,187,147,0.75)'}}/>
        <span style={{fontSize: 38, letterSpacing: '0.16em', color: '#d4c5a4', fontWeight: 400}}>
          {body.english}
        </span>
      </div>
      <div style={{fontSize: outer ? 66 : 80, fontWeight: 300, lineHeight: 1.22, letterSpacing: '0.035em'}}>
        {body.name}
      </div>
      <div style={{fontSize: outer ? 36 : 46, lineHeight: outer ? 1.5 : 1.38, marginTop: 23,
        color: '#f0eae1', fontWeight: 400, letterSpacing: '0.01em', maxWidth: outer ? 660 : 520}}>
        {outer ? body.feature : body.feature.split('，').map((line, index, lines) =>
          <span key={line} style={{display: 'block'}}>{line}{index < lines.length - 1 ? '，' : ''}</span>)}
      </div>
      {active === 'oort' && <div style={{fontSize: 38, marginTop: 15, color: '#d0d8e3', letterSpacing: '0.045em', fontWeight: 400}}>
        推测性结构 · 艺术示意
      </div>}
    </div>}
    {tail && tailLine > 0 && <div style={{position: 'absolute', left: 88, top: 356, width: 760,
      opacity: tailLine, textShadow}}>
      <div style={{fontSize: 28, letterSpacing: '0.24em', color: '#d4c5a4', marginBottom: 24}}>
        LOOKING BACK
      </div>
      <div style={{fontSize: 58, fontWeight: 300, lineHeight: 1.46, letterSpacing: '0.035em', color: '#ece7dd'}}>
        回望太阳，<br/>只剩一个亮点
      </div>
    </div>}
    {openingCredits > 0 && <div style={{position: 'absolute', left: 88, bottom: 58,
      opacity: openingCredits * 0.94, textShadow}}>
      <div style={{fontSize: 44, color: '#dde3eb', letterSpacing: '0.035em', fontWeight: 400}}>
        大小与距离分别压缩 · 非实时位置 · 三维艺术示意
      </div>
      <div style={{fontSize: 36, color: '#c5ceda', marginTop: 8, letterSpacing: '0.015em', fontWeight: 400}}>
        NASA / JPL / USGS · Solar System Scope (CC BY 4.0)
      </div>
    </div>}
    {tailCredits > 0 && <div style={{position: 'absolute', left: 88, bottom: 56,
      opacity: tailCredits * 0.94, textShadow}}>
      <div style={{fontSize: 52, color: '#e0e6ee', letterSpacing: '0.025em', fontWeight: 400}}>
        三维艺术示意 · 大小与距离分别压缩 · 非实时位置
      </div>
      <div style={{fontSize: 44, color: '#c7d0dc', marginTop: 8, letterSpacing: '0.01em', fontWeight: 400}}>
        NASA / JPL / USGS · Solar System Scope (CC BY 4.0)
      </div>
    </div>}
  </div>;
}
