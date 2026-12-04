import {useEffect} from 'react';
import {useSceneContext, type CodeSceneProps} from '../src/code-scene/context';
import {GniView, maxAt, niceMax} from './gni-view';
import './gni.css';

/** 单年静帧，用于对照检查某一年的柱高、读数与版式。 */
export default function GniStill({props, width, height}: CodeSceneProps) {
  const {ready} = useSceneContext();
  useEffect(() => {ready();}, [ready]);

  const requested = Number(props.year);
  const year = Number.isFinite(requested) ? Math.round(requested) : 2025;

  return (
    <main className="gni" style={{width, height}}>
      <GniView yearFloat={year} axisMax={niceMax(maxAt(year))} headerOpacity={1}
        chartOpacity={1} width={width} height={height}/>
    </main>
  );
}
