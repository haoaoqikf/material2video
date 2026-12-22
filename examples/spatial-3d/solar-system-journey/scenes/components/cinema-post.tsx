import * as THREE from 'three';
import {Bloom, EffectComposer, ToneMapping, Vignette} from '@react-three/postprocessing';
import {ToneMappingMode} from 'postprocessing';
import {useLook} from '../../src/code-scene/cinematic/camera';

/**
 * 本作品自己的成像栈：线性 HalfFloat 合成，先做克制的 HDR 辉光，
 * 再由 AgX 曲线压进显示空间，最后加轻暗角。共享 PostFX 不受本片调色影响。
 */
export function CinemaPost() {
  const {look, shot} = useLook();
  const bloom = shot?.post?.bloom ?? look.bloom ?? 0.14;
  const vignette = shot?.post?.vignette ?? look.vignette ?? 0.15;
  return (
    <EffectComposer multisampling={4} enableNormalPass={false} frameBufferType={THREE.HalfFloatType}>
      <Bloom intensity={bloom} luminanceThreshold={0.92} luminanceSmoothing={0.24} mipmapBlur/>
      <ToneMapping mode={ToneMappingMode.AGX} whitePoint={4.0}/>
      <Vignette offset={0.34} darkness={Math.min(0.34, vignette)} eskil={false}/>
    </EffectComposer>
  );
}
