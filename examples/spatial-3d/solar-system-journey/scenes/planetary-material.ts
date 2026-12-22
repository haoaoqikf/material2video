type Shader = {uniforms: Record<string, unknown>; fragmentShader: string};
type TimeUniform = {value: number};

const NOISE = `
float m2vHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float m2vNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(m2vHash(i), m2vHash(i + vec2(1.0, 0.0)), f.x),
    mix(m2vHash(i + vec2(0.0, 1.0)), m2vHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float m2vFbm(vec2 p) {
  float value = 0.0, amplitude = 0.5;
  for (int i = 0; i < 4; i++) {
    value += amplitude * m2vNoise(p);
    p = p * 2.03 + vec2(7.1, 3.7);
    amplitude *= 0.5;
  }
  return value;
}
`;

/**
 * 各天体共用的作品内表面细节。全部由 uv、固定散列和时间求值，无随机源；
 * 只改变外观采样，不参与轨迹、可见性或科学数据口径。
 */
export function extendPlanetaryShader(id: string, shader: Shader, time: TimeUniform) {
  shader.uniforms.uM2VTime = time;
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
      uniform float uM2VTime;
      ${NOISE}`)
    .replace('#include <map_fragment>', `#include <map_fragment>
      ${surfaceLayer(id)}`);
  if (id === 'sun') {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n      totalEmissiveRadiance *= 1.42;');
  }
  if (id === 'venus') {
    // 厚云多次散射的展示近似：让晨昏线从硬切光线软化为奶油金色过渡。
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight += diffuseColor.rgb * vec3(0.18, 0.15, 0.105);
      #include <opaque_fragment>`);
  }
}

function surfaceLayer(id: string): string {
  if (id === 'venus') return `
    {
      vec2 uv = vMapUv;
      float phase = uM2VTime * 0.028;
      vec2 flow = vec2(m2vFbm(uv * vec2(9.0, 5.0) + vec2(phase, 0.0)),
        m2vFbm(uv * vec2(7.0, 4.0) + vec2(3.0, -phase * 0.7))) - 0.5;
      vec2 warped = clamp(uv + flow * vec2(0.030, 0.018), vec2(0.001), vec2(0.999));
      vec3 cloud = texture2D(map, warped).rgb;
      float curl = m2vFbm(uv * vec2(18.0, 8.0) + flow * 2.0 + vec2(phase * 1.9, 0.0));
      cloud *= 0.80 + 0.38 * curl;
      cloud = mix(cloud, cloud * vec3(1.12, 1.02, 0.88), 0.42);
      diffuseColor.rgb = cloud;
    }`;
  if (id === 'jupiter') return `
    {
      vec2 uv = vMapUv;
      float phase = uM2VTime * 0.018;
      vec2 flow = vec2(m2vFbm(uv * vec2(15.0, 6.0) + vec2(phase, 0.0)),
        m2vFbm(uv * vec2(10.0, 5.0) + vec2(4.0, phase * 0.6))) - 0.5;
      vec2 warped = clamp(uv + flow * vec2(0.022, 0.010), vec2(0.001), vec2(0.999));
      vec3 bands = texture2D(map, warped).rgb;
      float turbulence = m2vFbm(uv * vec2(34.0, 12.0) + flow * 2.6 + vec2(phase * 1.4, 0.0));
      float fine = m2vNoise(uv * vec2(92.0, 34.0) + flow);
      bands *= 0.84 + 0.26 * turbulence + 0.055 * fine;
      bands = mix(bands, bands * vec3(1.07, 0.98, 0.88), 0.32);
      diffuseColor.rgb = bands;
    }`;
  if (id === 'uranus') return `
    {
      vec2 uv = vMapUv;
      float band = m2vFbm(vec2(uv.x * 8.0 + uM2VTime * 0.006, uv.y * 42.0));
      vec3 ice = texture2D(map, uv).rgb;
      ice *= 0.93 + 0.13 * band;
      ice += vec3(0.035, 0.075, 0.075) * pow(0.5 + 0.5 * sin(uv.y * 31.0 + band * 3.0), 4.0);
      diffuseColor.rgb = ice;
    }`;
  if (id === 'neptune') return `
    {
      vec2 uv = vMapUv;
      float phase = uM2VTime * 0.012;
      float band = m2vFbm(vec2(uv.x * 10.0 + phase, uv.y * 46.0));
      vec3 sea = texture2D(map, uv).rgb;
      sea *= 0.86 + 0.25 * band;
      float streak = m2vFbm(vec2(uv.x * 20.0 + phase * 2.2, uv.y * 68.0 + band * 2.0));
      float highCloud = smoothstep(0.62, 0.82, streak) * smoothstep(0.08, 0.25, abs(uv.y - 0.48));
      sea = mix(sea, vec3(0.70, 0.84, 1.0), highCloud * 0.34);
      sea += vec3(0.02, 0.05, 0.085) * pow(0.5 + 0.5 * sin(uv.y * 26.0 + band * 2.5), 3.0);
      diffuseColor.rgb = sea;
    }`;
  if (id === 'sun') return `
    {
      vec2 uv = vMapUv;
      float phase = uM2VTime * 0.045;
      vec2 flow = vec2(m2vFbm(uv * vec2(12.0, 6.0) + vec2(phase, 0.0)),
        m2vFbm(uv * vec2(9.0, 5.0) + vec2(2.0, phase * 0.7))) - 0.5;
      vec2 warped = clamp(uv + flow * vec2(0.022, 0.012), vec2(0.001), vec2(0.999));
      vec3 plasma = texture2D(map, warped).rgb;
      float cells = m2vFbm(uv * vec2(58.0, 26.0) + flow * 3.0 + vec2(phase * 1.7, 0.0));
      float sparks = pow(max(0.0, cells - 0.48), 2.0);
      plasma *= 0.92 + 0.20 * cells;
      plasma += vec3(1.0, 0.72, 0.38) * sparks * 1.1;
      diffuseColor.rgb = plasma * vec3(1.12, 0.94, 0.74);
    }`;
  if (['mercury', 'moon', 'mars', 'pluto', 'ceres'].includes(id)) return `
    {
      float coarse = m2vFbm(vMapUv * vec2(28.0, 14.0) + float(${id.length}) * 1.7);
      float grit = m2vNoise(vMapUv * vec2(150.0, 75.0));
      diffuseColor.rgb *= 0.84 + 0.30 * coarse + 0.055 * grit;
      ${id === 'mercury' ? 'diffuseColor.rgb *= 1.34;'
        : id === 'moon' ? 'diffuseColor.rgb *= 1.18;'
          : id === 'mars' ? 'diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114))), diffuseColor.rgb, 0.92) * 1.10;'
            : id === 'ceres' ? 'diffuseColor.rgb *= 1.14;' : ''}
    }`;
  if (id === 'saturn') return `
    {
      vec3 giant = texture2D(map, vMapUv).rgb;
      float weather = m2vFbm(vMapUv * vec2(16.0, 7.0) + vec2(uM2VTime * 0.012, 0.0));
      giant *= 0.94 + 0.10 * weather;
      diffuseColor.rgb = giant;
    }`;
  if (id === 'titan') return `
    diffuseColor.rgb *= 0.94 + 0.09 * m2vFbm(vMapUv * vec2(18.0, 8.0) + uM2VTime * 0.008);
  `;
  return '';
}
