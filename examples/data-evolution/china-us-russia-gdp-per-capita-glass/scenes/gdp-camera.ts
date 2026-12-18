/**
 * 固定 3D 机位与版式标尺。
 *
 * 相机只看俯角、不做水平偏航；柱体正面与底座前缘平行（不绕竖轴偏转），
 * 体积来自挤出厚度、圆角与俯角下自然露出的顶面。三柱中心仍是参考片的
 * 450 / 960 / 1470，柱顶读数、轴刻度与柱名用同一机位投影。
 */
import * as THREE from 'three';

export const VIEW_WIDTH = 1920;
export const VIEW_HEIGHT = 1080;
export const PIXELS_PER_UNIT = 120;
export const AXIS_X = 960;
export const AXIS_Y = 540;

export const AXIS_FRACTIONS = [0.25, 0.5, 0.75, 1] as const;
export const AXIS_TICK_FRACTIONS = [0, 0.25, 0.5, 0.75, 1] as const;

/** 纵轴数字列右缘到竖轴线的位置；横向虚线从竖轴开始。 */
export const AXIS_LINE_X = 278;

export const PLOT = {
  left: 120,
  right: 1800,
  top: 300,
  bottom: 845,
} as const;

export const CAMERA_AZIMUTH = 0;
export const CAMERA_ELEVATION = THREE.MathUtils.degToRad(8.5);
export const CAMERA_DISTANCE = 20;
/** 第四版按要求把柱体摆正：正面与底座前缘平行，不再绕竖轴偏转。 */
export const BAR_YAW = 0;

const pixelsPerVerticalUnit = PIXELS_PER_UNIT * Math.cos(CAMERA_ELEVATION);

export const STAGE = {
  barWidth: 320 / PIXELS_PER_UNIT,
  barDepth: 1.1,
  barRadius: 0.17,
  /** 世界 y 使 z = 0 平面上的柱体底/顶落在 880 / 290 像素。 */
  baselineY: (AXIS_Y - PLOT.bottom) / pixelsPerVerticalUnit,
  plotTopY: (AXIS_Y - PLOT.top) / pixelsPerVerticalUnit,
  plotHeight: (PLOT.bottom - PLOT.top) / pixelsPerVerticalUnit,
  plotLeftX: (PLOT.left - AXIS_X) / PIXELS_PER_UNIT,
  plotRightX: (PLOT.right - AXIS_X) / PIXELS_PER_UNIT,
} as const;

/**
 * 舞台玻璃台面：顶层倒影面在 baseline，前缘向观众延伸；
 * 前脸承载国旗和国名。台面下方是带彩色反射光的暗地面。
 */
export const PLINTH = {
  width: 12.4,
  depth: 2.6,
  height: 0.62,
  radius: 0.24,
  bevel: 0.055,
  centerZ: 0.55,
} as const;

export const PLINTH_FRONT_Z = PLINTH.centerZ + PLINTH.depth / 2;

export const CAMERA_FOV_DEGREES = THREE.MathUtils.radToDeg(2 * Math.atan(4.5 / CAMERA_DISTANCE));

export function createCamera(): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV_DEGREES, 16 / 9, 0.1, 100);
  camera.position.set(
    CAMERA_DISTANCE * Math.cos(CAMERA_ELEVATION) * Math.sin(CAMERA_AZIMUTH),
    CAMERA_DISTANCE * Math.sin(CAMERA_ELEVATION),
    CAMERA_DISTANCE * Math.cos(CAMERA_ELEVATION) * Math.cos(CAMERA_AZIMUTH),
  );
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  return camera;
}

export const CAMERA = createCamera();

export type ScreenPoint = {x: number; y: number};

/** 世界坐标 → 1920 × 1080 屏幕坐标；标签与读数用同一机位投影。 */
export function projectPoint(x: number, y: number, z: number): ScreenPoint {
  const point = new THREE.Vector3(x, y, z).project(CAMERA);
  return {
    x: (point.x * 0.5 + 0.5) * VIEW_WIDTH,
    y: (1 - (point.y * 0.5 + 0.5)) * VIEW_HEIGHT,
  };
}
