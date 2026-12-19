/**
 * 第四版 3D 玻璃舞台：摆正的红/蓝/金透明玻璃柱、克制的深蓝影棚与镜面台。
 *
 * 本轮按用户对第三版的反馈：柱体正面与底座前缘平行，不再绕竖轴偏转；删掉
 * 柱旁的彩色光幕与过量泛光，背景只留干净的深蓝影棚、右侧暖光和很轻的底部
 * 反射；关闭后处理泛光并直接使用浏览器多重采样，修掉柱体边缘的锯齿。
 * 刻度轴、虚线与竖轴画在背景画布中；0 刻度和五档数字由 film 场景投影。
 */
import {useLayoutEffect, useRef} from 'react';
import * as THREE from 'three';
import {Reflector} from 'three/examples/jsm/objects/Reflector.js';
import {useSceneContext} from '../src/code-scene/context';
import {
  AXIS_FRACTIONS,
  AXIS_LINE_X,
  BAR_YAW,
  CAMERA,
  PLINTH,
  PLINTH_FRONT_Z,
  STAGE,
  projectPoint,
} from './gdp-camera';
import {COUNTRIES, type Country, valueAt} from './gdp-model';

type StageInput = {yearFloat: number; axisMax: number; reveal: number};

type StageApi = {
  update: (input: StageInput) => void;
  render: () => void;
  dispose: () => void;
};

type StageProps = {
  width: number;
  height: number;
  yearFloat: number;
  axisMax: number;
  reveal: number;
  captureScale?: number;
};

const hexToRgb = (hex: string): [number, number, number] => {
  const value = hex.replace('#', '');
  return [0, 2, 4].map(index => parseInt(value.slice(index, index + 2), 16)) as [number, number, number];
};

const rgba = ([r, g, b]: [number, number, number], alpha: number) =>
  `rgba(${r}, ${g}, ${b}, ${alpha})`;

const BACKDROP_SCALE = 0.5;
const BACKDROP_WIDTH = 960;
const BACKDROP_HEIGHT = 540;
const GRID_RIGHT = 1800;

const FLOOR_REFLECT_TOP = projectPoint(
  0,
  STAGE.baselineY - PLINTH.height,
  PLINTH_FRONT_Z,
).y;

type Backdrop = {
  texture: THREE.CanvasTexture;
  dispose: () => void;
};

function addRadial(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  stops: [number, string][],
) {
  const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  ctx.fillStyle = gradient;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
}

/** 镜面台下方地面上的彩色反射。 */
function makeFloorGlowTexture(country: Country): THREE.CanvasTexture {
  const width = 256;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法创建地面反光画布');
  const rgb = hexToRgb(country.accent);
  const vertical = ctx.createLinearGradient(0, 0, 0, height);
  vertical.addColorStop(0, rgba(rgb, 0.46));
  vertical.addColorStop(0.2, rgba(rgb, 0.34));
  vertical.addColorStop(0.62, rgba(rgb, 0.13));
  vertical.addColorStop(1, rgba(rgb, 0));
  ctx.fillStyle = vertical;
  ctx.fillRect(0, 0, width, height);

  ctx.globalCompositeOperation = 'destination-in';
  const horizontal = ctx.createLinearGradient(0, 0, width, 0);
  horizontal.addColorStop(0, 'rgba(0, 0, 0, 0)');
  horizontal.addColorStop(0.24, 'rgba(0, 0, 0, .4)');
  horizontal.addColorStop(0.5, 'rgba(0, 0, 0, 1)');
  horizontal.addColorStop(0.76, 'rgba(0, 0, 0, .4)');
  horizontal.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = horizontal;
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'source-over';

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

/** 柱体正面的一层加色玻璃高光：左侧柔光区、弯曲亮边与竖向反光。 */
function makeFrontGlowTexture(country: Country): THREE.CanvasTexture {
  const width = 512;
  const height = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法创建玻璃正面高光画布');
  const base = hexToRgb(country.accent);
  const light: [number, number, number] = [
    Math.round(base[0] + (255 - base[0]) * 0.68),
    Math.round(base[1] + (255 - base[1]) * 0.68),
    Math.round(base[2] + (255 - base[2]) * 0.68),
  ];

  ctx.save();
  ctx.filter = 'blur(36px)';
  const field = ctx.createLinearGradient(0, 0, width, height);
  field.addColorStop(0, rgba(light, 0.16));
  field.addColorStop(0.46, rgba(light, 0.08));
  field.addColorStop(1, rgba(light, 0.015));
  ctx.fillStyle = field;
  ctx.beginPath();
  ctx.moveTo(-80, -60);
  ctx.lineTo(378, -60);
  ctx.bezierCurveTo(276, 300, 196, 660, -80, 1060);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.filter = 'blur(24px)';
  ctx.strokeStyle = rgba(light, 0.16);
  ctx.lineWidth = 42;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(378, -30);
  ctx.bezierCurveTo(268, 300, 190, 660, -40, 1050);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.filter = 'blur(11px)';
  ctx.strokeStyle = 'rgba(255, 255, 255, .15)';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(378, -30);
  ctx.bezierCurveTo(268, 300, 190, 660, -40, 1050);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.filter = 'blur(24px)';
  const leftSheen = ctx.createLinearGradient(0, 0, 180, 0);
  leftSheen.addColorStop(0, rgba(light, 0));
  leftSheen.addColorStop(0.36, rgba(light, 0.09));
  leftSheen.addColorStop(1, rgba(light, 0));
  ctx.fillStyle = leftSheen;
  ctx.fillRect(-20, 0, 220, height);
  ctx.restore();

  // 边缘渐隐，避免高光平面在柱面边缘留下硬边。
  ctx.globalCompositeOperation = 'destination-in';
  const fadeX = ctx.createLinearGradient(0, 0, width, 0);
  fadeX.addColorStop(0, 'rgba(0, 0, 0, 0)');
  fadeX.addColorStop(0.045, 'rgba(0, 0, 0, 1)');
  fadeX.addColorStop(0.955, 'rgba(0, 0, 0, 1)');
  fadeX.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = fadeX;
  ctx.fillRect(0, 0, width, height);
  const fadeY = ctx.createLinearGradient(0, 0, 0, height);
  fadeY.addColorStop(0, 'rgba(0, 0, 0, 0)');
  fadeY.addColorStop(0.04, 'rgba(0, 0, 0, 1)');
  fadeY.addColorStop(0.96, 'rgba(0, 0, 0, 1)');
  fadeY.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = fadeY;
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'source-over';

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

/** 顶面的柔和高光：给饱和的彩色顶盖加一层短绒般的玻璃反光与弧线。 */
function makeTopSheenTexture(country: Country): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法创建玻璃顶面高光画布');
  const base = hexToRgb(country.accent);
  const light: [number, number, number] = [
    Math.round(base[0] + (255 - base[0]) * 0.72),
    Math.round(base[1] + (255 - base[1]) * 0.72),
    Math.round(base[2] + (255 - base[2]) * 0.72),
  ];

  ctx.save();
  ctx.filter = 'blur(36px)';
  const glow = ctx.createRadialGradient(170, 126, 18, 170, 126, 270);
  glow.addColorStop(0, 'rgba(255, 255, 255, .4)');
  glow.addColorStop(0.42, rgba(light, 0.2));
  glow.addColorStop(1, rgba(light, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  ctx.save();
  ctx.filter = 'blur(17px)';
  ctx.strokeStyle = 'rgba(255, 255, 255, .31)';
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-40, 214);
  ctx.bezierCurveTo(160, 70, 340, 78, 560, 178);
  ctx.stroke();
  ctx.restore();

  ctx.globalCompositeOperation = 'destination-in';
  const fadeX = ctx.createLinearGradient(0, 0, width, 0);
  fadeX.addColorStop(0, 'rgba(0, 0, 0, 0)');
  fadeX.addColorStop(0.07, 'rgba(0, 0, 0, 1)');
  fadeX.addColorStop(0.93, 'rgba(0, 0, 0, 1)');
  fadeX.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = fadeX;
  ctx.fillRect(0, 0, width, height);
  const fadeY = ctx.createLinearGradient(0, 0, 0, height);
  fadeY.addColorStop(0, 'rgba(0, 0, 0, 0)');
  fadeY.addColorStop(0.08, 'rgba(0, 0, 0, 1)');
  fadeY.addColorStop(0.92, 'rgba(0, 0, 0, 1)');
  fadeY.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = fadeY;
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'source-over';

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

function createBackdrop(): Backdrop {
  const canvas = document.createElement('canvas');
  canvas.width = BACKDROP_WIDTH;
  canvas.height = BACKDROP_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法创建背景画布');
  ctx.scale(BACKDROP_SCALE, BACKDROP_SCALE);
  const baselineScreenY = projectPoint(0, STAGE.baselineY, 0).y;

  const base = ctx.createLinearGradient(0, 0, 0, 1080);
  base.addColorStop(0, '#051225');
  base.addColorStop(0.36, '#0a203a');
  base.addColorStop(0.7, '#07172e');
  base.addColorStop(1, '#02060e');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 1920, 1080);

  // 影棚只留远处的大面积弱光：中央偏蓝、右侧暖、左上微弱冷光。
  // 不再在柱旁叠加彩色光幕或局部光池。
  ctx.globalCompositeOperation = 'screen';
  addRadial(ctx, 960, 560, 780, [
    [0, 'rgba(22, 80, 196, .28)'],
    [0.36, 'rgba(12, 45, 128, .16)'],
    [0.68, 'rgba(6, 22, 64, .05)'],
    [1, 'rgba(4, 14, 36, 0)'],
  ]);
  addRadial(ctx, 235, 95, 610, [
    [0, 'rgba(50, 126, 226, .08)'],
    [0.48, 'rgba(22, 64, 150, .04)'],
    [1, 'rgba(10, 24, 64, 0)'],
  ]);
  addRadial(ctx, 1545, 575, 480, [
    [0, 'rgba(255, 145, 76, .16)'],
    [0.45, 'rgba(255, 115, 58, .06)'],
    [1, 'rgba(255, 100, 50, 0)'],
  ]);
  addRadial(ctx, 1595, 665, 300, [
    [0, 'rgba(255, 160, 92, .08)'],
    [1, 'rgba(255, 110, 60, 0)'],
  ]);
  addRadial(ctx, 1600, 85, 420, [
    [0, 'rgba(255, 163, 93, .06)'],
    [1, 'rgba(255, 130, 70, 0)'],
  ]);
  addRadial(ctx, 360, 620, 530, [
    [0, 'rgba(24, 116, 224, .06)'],
    [1, 'rgba(20, 80, 180, 0)'],
  ]);
  addRadial(ctx, 960, 1115, 560, [
    [0, 'rgba(18, 66, 156, .16)'],
    [0.65, 'rgba(8, 30, 80, .05)'],
    [1, 'rgba(4, 14, 40, 0)'],
  ]);
  ctx.save();
  ctx.translate(960, baselineScreenY + 15);
  ctx.scale(1.9, 0.26);
  addRadial(ctx, 0, 0, 430, [
    [0, 'rgba(70, 148, 255, .14)'],
    [0.45, 'rgba(34, 84, 190, .05)'],
    [1, 'rgba(18, 48, 120, 0)'],
  ]);
  ctx.restore();
  ctx.globalCompositeOperation = 'source-over';

  // 四角压暗，让中心光晕、玻璃和文字区域更有层次。
  const vignette = ctx.createRadialGradient(960, 560, 360, 960, 560, 1190);
  vignette.addColorStop(0, 'rgba(0, 4, 12, 0)');
  vignette.addColorStop(0.62, 'rgba(0, 4, 12, .12)');
  vignette.addColorStop(1, 'rgba(0, 3, 10, .56)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, 1920, 1080);

  // 很淡的悬浮尘粒只做影棚深度，不承担信息。
  ctx.globalCompositeOperation = 'lighter';
  for (let index = 0; index < 36; index += 1) {
    const x = (index * 397 + 71) % 1920;
    const y = (index * 233 + 29) % 690;
    const radius = 0.6 + ((index * 7) % 5) * 0.24;
    const alpha = 0.035 + ((index * 11) % 7) * 0.012;
    ctx.fillStyle = index % 9 === 0 ? `rgba(255, 204, 150, ${alpha})` : `rgba(175, 215, 255, ${alpha})`;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';

  // 台下的彩色地面反射只作为很轻的余光，不再叠柱旁光幕。
  const floorTextures = COUNTRIES.map(country => makeFloorGlowTexture(country));
  const floorHeight = Math.max(0, 1080 - FLOOR_REFLECT_TOP + 60);
  const floorWidth = 288;
  ctx.globalCompositeOperation = 'lighter';
  COUNTRIES.forEach((country, index) => {
    const x = projectPoint((country.x - 960) / 120, STAGE.baselineY, 0).x;
    ctx.globalAlpha = Math.min(0.7, 0.42 * country.glowStrength);
    ctx.drawImage(
      floorTextures[index].image,
      x - floorWidth / 2,
      FLOOR_REFLECT_TOP - 24,
      floorWidth,
      floorHeight,
    );
  });
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  // 背景里的纵轴、五档短刻度与四档水平虚线；玻璃柱会真正遮挡和折射它们。
  const tickY = (fraction: number) =>
    projectPoint(0, STAGE.baselineY + STAGE.plotHeight * fraction, 0).y;
  const topTickY = tickY(1);
  const baselineTickY = tickY(0);

  ctx.save();
  ctx.strokeStyle = 'rgba(169, 194, 238, .27)';
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.moveTo(AXIS_LINE_X, topTickY);
  ctx.lineTo(AXIS_LINE_X, baselineTickY);
  ctx.stroke();

  ctx.lineWidth = 1.25;
  ctx.strokeStyle = 'rgba(170, 195, 238, .34)';
  for (const fraction of [0, ...AXIS_FRACTIONS]) {
    const y = tickY(fraction);
    ctx.beginPath();
    ctx.moveTo(AXIS_LINE_X - 14, y);
    ctx.lineTo(AXIS_LINE_X + 2, y);
    ctx.stroke();
  }

  ctx.setLineDash([3.5, 5]);
  ctx.lineWidth = 1.05;
  ctx.strokeStyle = 'rgba(137, 171, 230, .18)';
  for (const fraction of AXIS_FRACTIONS) {
    const y = tickY(fraction);
    ctx.beginPath();
    ctx.moveTo(AXIS_LINE_X + 2, y);
    ctx.lineTo(GRID_RIGHT, y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;

  return {
    texture,
    dispose() {
      texture.dispose();
      for (const textureItem of floorTextures) textureItem.dispose();
    },
  };
}

function lightPanel(
  envScene: THREE.Scene,
  position: [number, number, number],
  size: [number, number],
  rgb: [number, number, number],
) {
  const material = new THREE.MeshBasicMaterial({
    color: new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2]),
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), material);
  mesh.position.set(...position);
  mesh.lookAt(0, 0, 0);
  envScene.add(mesh);
}

function makeEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0b2550);

  // 影棚的大软箱和条形灯：顶部和左前给出大面积柔光，右侧偏暖，
  // 背后留冷蓝面；柱体边缘因此有明亮而克制的轮廓。
  lightPanel(envScene, [0, 7.6, 4.0], [12, 8], [0.62, 0.78, 1.08]);
  lightPanel(envScene, [-6.2, 2.6, 9.0], [3.4, 10], [1.5, 1.9, 2.6]);
  lightPanel(envScene, [6.5, 1.9, 8.6], [2.2, 10], [2.8, 2.0, 1.25]);
  lightPanel(envScene, [0, 2.0, -10.2], [14, 7], [0.58, 0.88, 1.6]);
  lightPanel(envScene, [-8.8, 1.1, 0.0], [2.4, 9], [0.34, 0.6, 1.18]);
  lightPanel(envScene, [8.8, 0.4, -2.0], [2.5, 8], [1.8, 0.94, 0.4]);
  lightPanel(envScene, [0, 9.2, -1.4], [10, 0.8], [1.25, 1.55, 2.05]);
  lightPanel(envScene, [-2.0, 3.2, 11.0], [6, 2.5], [0.58, 0.78, 1.08]);
  lightPanel(envScene, [3.2, 3.8, 10.4], [2.0, 4.2], [0.95, 0.78, 0.58]);
  lightPanel(envScene, [-5.6, 3.2, 10.2], [0.55, 8], [2.9, 3.2, 3.6]);
  lightPanel(envScene, [5.0, 2.8, 9.8], [0.35, 7], [2.1, 2.1, 2.25]);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileCubemapShader();
  const target = pmrem.fromScene(envScene, 0.022, 0.1, 100);
  pmrem.dispose();
  envScene.traverse(object => {
    if (object instanceof THREE.Mesh) {
      object.geometry.dispose();
      (object.material as THREE.Material).dispose();
    }
  });
  return target.texture;
}

/** 圆角矩形平面轮廓，沿竖向挤出，顶/底边做小倒角。 */
function makeRoundedBlock(
  width: number,
  depth: number,
  height: number,
  radius: number,
  bevel: number,
): THREE.ExtrudeGeometry {
  const safeHeight = Math.max(height, 0.012);
  const innerWidth = Math.max(width - 2 * bevel, 0.01);
  const innerDepth = Math.max(depth - 2 * bevel, 0.01);
  const innerHeight = Math.max(safeHeight - 2 * bevel, 0.001);
  const r = Math.min(radius, innerWidth * 0.48, innerDepth * 0.48);
  const x0 = -innerWidth / 2;
  const x1 = innerWidth / 2;
  const y0 = -innerDepth / 2;
  const y1 = innerDepth / 2;
  const shape = new THREE.Shape();
  shape.moveTo(x1 - r, y0);
  shape.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false);
  shape.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false);
  shape.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false);
  shape.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false);
  shape.closePath();

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: innerHeight,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 8,
    curveSegments: 48,
    steps: 1,
  });
  geometry.translate(0, 0, bevel);
  geometry.rotateX(-Math.PI / 2);
  geometry.computeVertexNormals();
  return geometry;
}

function makeBarGeometry(height: number): THREE.ExtrudeGeometry {
  return makeRoundedBlock(
    STAGE.barWidth,
    STAGE.barDepth,
    height,
    STAGE.barRadius,
    Math.min(0.07, Math.max(height, 0.012) * 0.26),
  );
}

function makePlinthGeometry(): THREE.ExtrudeGeometry {
  return makeRoundedBlock(
    PLINTH.width,
    PLINTH.depth,
    PLINTH.height,
    PLINTH.radius,
    PLINTH.bevel,
  );
}

/** 台面顶缘的冷白/浅蓝高光描边，最后以加色平面叠在镜面上方。 */
function makePlinthRimTexture(): THREE.CanvasTexture {
  const width = 1024;
  const height = Math.round((width * PLINTH.depth) / PLINTH.width);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法创建台面高光画布');
  const inset = 5;
  const radius = Math.max(4, (PLINTH.radius / PLINTH.width) * width);
  const rounded = () => {
    const x = inset;
    const y = inset;
    const w = width - inset * 2;
    const h = height - inset * 2;
    const r = Math.min(radius, h * 0.45);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  const edge = ctx.createLinearGradient(0, 0, width, 0);
  edge.addColorStop(0, 'rgba(84, 190, 255, .52)');
  edge.addColorStop(0.24, 'rgba(174, 234, 255, .9)');
  edge.addColorStop(0.55, 'rgba(232, 250, 255, .96)');
  edge.addColorStop(0.82, 'rgba(255, 215, 176, .82)');
  edge.addColorStop(1, 'rgba(255, 166, 98, .46)');

  ctx.save();
  ctx.lineWidth = 4.2;
  ctx.strokeStyle = edge;
  ctx.shadowColor = 'rgba(112, 207, 255, .5)';
  ctx.shadowBlur = 6;
  rounded();
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.lineWidth = 1.15;
  ctx.strokeStyle = 'rgba(236, 251, 255, .62)';
  ctx.shadowColor = 'rgba(146, 226, 255, .55)';
  ctx.shadowBlur = 3;
  rounded();
  ctx.stroke();
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

/**
 * 台面镜子的自定义着色器：圆角遮罩、轻微模糊、冷蓝染色。
 * 仍沿用 Reflector 的虚拟相机投影（textureMatrix / tDiffuse），只替换采样与着色。
 */
const MIRROR_SHADER = {
  name: 'GdpPlinthMirrorShader',
  uniforms: {
    color: {value: null},
    tDiffuse: {value: null},
    textureMatrix: {value: null},
    uHalfSize: {value: new THREE.Vector2(PLINTH.width / 2, PLINTH.depth / 2)},
    uRadius: {value: PLINTH.radius},
    uTint: {value: new THREE.Color().setRGB(0.86, 1.0, 1.12)},
    uBlue: {value: new THREE.Color().setRGB(0.02, 0.095, 0.21)},
    uBlur: {value: 0.0016},
  },
  vertexShader: /* glsl */`
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec2 vLocal;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vLocal = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      #include <logdepthbuf_vertex>
    }
  `,
  fragmentShader: /* glsl */`
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform vec2 uHalfSize;
    uniform float uRadius;
    uniform vec3 uTint;
    uniform vec3 uBlue;
    uniform float uBlur;
    varying vec4 vUv;
    varying vec2 vLocal;
    #include <logdepthbuf_pars_fragment>

    float roundedBoxSDF(vec2 p, vec2 b, float r) {
      vec2 q = abs(p) - b + r;
      return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
    }

    void main() {
      #include <logdepthbuf_fragment>
      vec2 local = (vLocal * 2.0 - 1.0) * uHalfSize;
      if (roundedBoxSDF(local, uHalfSize, uRadius) > 0.0) discard;

      vec2 uv = vUv.xy / vUv.w;
      vec2 px = vec2(uBlur, uBlur);
      vec3 refl = texture2D(tDiffuse, uv).rgb * 0.28;
      refl += texture2D(tDiffuse, uv + vec2(px.x, 0.0)).rgb * 0.14;
      refl += texture2D(tDiffuse, uv - vec2(px.x, 0.0)).rgb * 0.14;
      refl += texture2D(tDiffuse, uv + vec2(0.0, px.y)).rgb * 0.14;
      refl += texture2D(tDiffuse, uv - vec2(0.0, px.y)).rgb * 0.14;
      refl += texture2D(tDiffuse, uv + px).rgb * 0.04;
      refl += texture2D(tDiffuse, uv - px).rgb * 0.04;
      refl += texture2D(tDiffuse, uv + vec2(px.x, -px.y)).rgb * 0.04;
      refl += texture2D(tDiffuse, uv + vec2(-px.x, px.y)).rgb * 0.04;

      vec3 col = refl * uTint;
      col = mix(col, uBlue, 0.2);
      gl_FragColor = vec4(col, 1.0);

      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
};

function createStage(canvas: HTMLCanvasElement, width: number, height: number, dpr: number): StageApi {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(dpr);
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  renderer.setClearColor(0x040c1a, 1);

  const scene = new THREE.Scene();
  const backdrop = createBackdrop();
  scene.background = backdrop.texture;
  scene.environment = makeEnvironment(renderer);

  const key = new THREE.DirectionalLight(0xfff7ee, 0.78);
  key.position.set(-5, 9, 9);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x9ec7ff, 0.55);
  fill.position.set(6, 3, 9);
  scene.add(fill);
  const warmRim = new THREE.DirectionalLight(0xffc08a, 0.9);
  warmRim.position.set(7, 5, -7);
  scene.add(warmRim);
  const coolRim = new THREE.DirectionalLight(0x6dc0ff, 0.7);
  coolRim.position.set(-6, 3, -7);
  scene.add(coolRim);
  scene.add(new THREE.AmbientLight(0x2c4e82, 0.18));

  const plinthMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#12417a'),
    roughness: 0.065,
    metalness: 0.34,
    clearcoat: 1,
    clearcoatRoughness: 0.025,
    envMapIntensity: 1.8,
    specularIntensity: 1,
    emissive: new THREE.Color('#04182f'),
    emissiveIntensity: 0.32,
  });
  const plinthGeometry = makePlinthGeometry();
  const plinth = new THREE.Mesh(plinthGeometry, plinthMaterial);
  plinth.position.set(0, STAGE.baselineY - PLINTH.height, PLINTH.centerZ);
  scene.add(plinth);

  // 台面镜子：真实倒影 + 圆角、模糊、冷蓝染色。
  const mirrorGeometry = new THREE.PlaneGeometry(PLINTH.width, PLINTH.depth);
  const mirror = new Reflector(mirrorGeometry, {
    color: 0x9ab9ef,
    textureWidth: Math.max(512, Math.round(width * dpr * 0.5)),
    textureHeight: Math.max(256, Math.round(height * dpr * 0.5)),
    clipBias: 0.003,
    multisample: 4,
    shader: MIRROR_SHADER,
  });
  const mirrorMaterial = mirror.material as THREE.ShaderMaterial;
  mirrorMaterial.uniforms.uHalfSize.value.set(PLINTH.width / 2, PLINTH.depth / 2);
  mirrorMaterial.uniforms.uRadius.value = PLINTH.radius;
  mirrorMaterial.uniforms.uTint.value.setRGB(0.86, 1.0, 1.12);
  mirrorMaterial.uniforms.uBlue.value.setRGB(0.02, 0.095, 0.21);
  mirrorMaterial.uniforms.uBlur.value = 0.0016;
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.set(0, STAGE.baselineY + 0.004, PLINTH.centerZ);
  scene.add(mirror);

  const rimTexture = makePlinthRimTexture();
  const rimMaterial = new THREE.MeshBasicMaterial({
    map: rimTexture,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const rimMesh = new THREE.Mesh(new THREE.PlaneGeometry(PLINTH.width, PLINTH.depth), rimMaterial);
  rimMesh.rotation.x = -Math.PI / 2;
  rimMesh.position.set(0, STAGE.baselineY + 0.008, PLINTH.centerZ);
  rimMesh.renderOrder = 3;
  scene.add(rimMesh);

  const frontGlowGeometry = new THREE.PlaneGeometry(1, 1);
  const topGlowGeometry = new THREE.PlaneGeometry(1, 1);
  const bars = COUNTRIES.map((country: Country) => {
    const sideSpecular = new THREE.Color(country.accent).lerp(new THREE.Color('#ffffff'), 0.36);
    const capSpecular = new THREE.Color(country.accent).lerp(new THREE.Color('#ffffff'), 0.05);
    const capColor = new THREE.Color(country.body).lerp(new THREE.Color(country.deep), 0.45);
    const sideMaterial = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(country.body),
      attenuationColor: new THREE.Color(country.deep),
      attenuationDistance: country.attenuationDistance,
      transmission: country.transmission,
      thickness: 1.35,
      roughness: 0.03,
      metalness: 0,
      ior: 1.5,
      dispersion: 0.52,
      clearcoat: 0.72,
      clearcoatRoughness: 0.022,
      specularIntensity: 1,
      specularColor: sideSpecular,
      envMapIntensity: 1.32,
      emissive: new THREE.Color(country.emissive),
      emissiveIntensity: country.emissiveIntensity,
      transparent: false,
      side: THREE.FrontSide,
    });
    // ExtrudeGeometry 的 group 0 是前后端盖（旋转后为顶/底面），group 1 是侧壁与倒角。
    // 顶面单独用更饱和、反射更低的透光材质，避免顶部被软箱反光洗成白色。
    const capMaterial = new THREE.MeshPhysicalMaterial({
      color: capColor,
      attenuationColor: new THREE.Color(country.deep),
      attenuationDistance: 0.45,
      transmission: 0.06,
      thickness: 0.85,
      roughness: 0.06,
      metalness: 0,
      ior: 1.48,
      dispersion: 0.2,
      clearcoat: 0.22,
      clearcoatRoughness: 0.04,
      specularIntensity: 0.38,
      specularColor: capSpecular,
      envMapIntensity: 0.55,
      emissive: new THREE.Color(country.emissive),
      emissiveIntensity: country.emissiveIntensity + 0.14,
      transparent: false,
      side: THREE.FrontSide,
    });
    const mesh = new THREE.Mesh(makeBarGeometry(0.1), [capMaterial, sideMaterial]);
    mesh.position.set((country.x - 960) / 120, STAGE.baselineY, 0);
    mesh.rotation.y = BAR_YAW;
    mesh.renderOrder = 1;
    const frontTexture = makeFrontGlowTexture(country);
    const frontMaterial = new THREE.MeshBasicMaterial({
      map: frontTexture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.68,
    });
    const frontGlow = new THREE.Mesh(frontGlowGeometry, frontMaterial);
    frontGlow.renderOrder = 2;
    mesh.add(frontGlow);
    const topTexture = makeTopSheenTexture(country);
    const topMaterial = new THREE.MeshBasicMaterial({
      map: topTexture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.4,
    });
    const topGlow = new THREE.Mesh(topGlowGeometry, topMaterial);
    topGlow.rotation.x = -Math.PI / 2;
    topGlow.renderOrder = 2;
    mesh.add(topGlow);
    scene.add(mesh);
    return {
      country,
      materials: [capMaterial, sideMaterial, frontMaterial, topMaterial],
      textures: [frontTexture, topTexture],
      frontGlow,
      topGlow,
      mesh,
      height: -1,
    };
  });

  const api: StageApi = {
    update({yearFloat, axisMax, reveal}) {
      for (const bar of bars) {
        const height = ((valueAt(bar.country.code, yearFloat) * reveal) / axisMax) * STAGE.plotHeight;
        if (Math.abs(height - bar.height) > 0.0002) {
          bar.height = height;
          bar.mesh.geometry.dispose();
          bar.mesh.geometry = makeBarGeometry(height);
        }
        bar.frontGlow.scale.set(
          STAGE.barWidth - STAGE.barRadius * 2 + 0.02,
          Math.max(bar.height - 0.16, 0.015),
          1,
        );
        bar.frontGlow.position.set(0, bar.height / 2, STAGE.barDepth / 2 + 0.012);
        bar.topGlow.scale.set(STAGE.barWidth - 0.28, STAGE.barDepth - 0.2, 1);
        bar.topGlow.position.set(0, bar.height + 0.012, 0);
      }
    },
    render() {
      renderer.render(scene, CAMERA);
    },
    dispose() {
      for (const bar of bars) {
        bar.mesh.geometry.dispose();
        for (const material of bar.materials) material.dispose();
        for (const texture of bar.textures) texture.dispose();
      }
      frontGlowGeometry.dispose();
      topGlowGeometry.dispose();
      mirror.dispose();
      mirrorGeometry.dispose();
      rimMesh.geometry.dispose();
      rimMaterial.dispose();
      rimTexture.dispose();
      plinthGeometry.dispose();
      plinthMaterial.dispose();
      backdrop.dispose();
      if (scene.environment) scene.environment.dispose();
      renderer.dispose();
    },
  };
  return api;
}

export default function GlassStage({width, height, yearFloat, axisMax, reveal, captureScale}: StageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<StageApi | null>(null);
  const {ready} = useSceneContext();

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const stage = createStage(canvas, width, height, captureScale ?? 1);
    stageRef.current = stage;
    stage.update({yearFloat, axisMax, reveal});
    stage.render();
    ready();
    return () => {
      stage.dispose();
      stageRef.current = null;
    };
    // 录制期间画幅与像素密度固定；初始化只执行一次。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, height, captureScale, ready]);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    stage.update({yearFloat, axisMax, reveal});
    stage.render();
  }, [yearFloat, axisMax, reveal]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block'}}
    />
  );
}
