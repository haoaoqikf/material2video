/**
 * 国名旁的小型国旗：中华人民共和国、美国、苏联（1980–1991）与俄罗斯（1992–）。
 *
 * 全部用内联 SVG 矢量绘制，不引入图片或外部字体；在 1920 捕获与 393 预览中
 * 都保持色块清楚。年份显示 1992 时，苏联/俄罗斯旗与国名同步切换，不叠印。
 */
type FlagProps = {
  className?: string;
};

const starPoints = (cx: number, cy: number, outerRadius: number, rotation: number): string => {
  const points: string[] = [];
  for (let index = 0; index < 10; index += 1) {
    const radius = index % 2 === 0 ? outerRadius : outerRadius * 0.382;
    const angle = -Math.PI / 2 + rotation + (index * Math.PI) / 5;
    points.push(`${(cx + radius * Math.cos(angle)).toFixed(2)},${(cy + radius * Math.sin(angle)).toFixed(2)}`);
  }
  return points.join(' ');
};

const ChinaStars = () => {
  const bigX = 10;
  const bigY = 10;
  const smallStars: [number, number][] = [[20, 4], [24, 8], [24, 14], [20, 18]];
  return (
    <>
      <polygon points={starPoints(bigX, bigY, 6, 0)} fill="#FFDE00"/>
      {smallStars.map(([cx, cy], index) => {
        const aim = Math.atan2(bigY - cy, bigX - cx) + Math.PI / 2;
        return <polygon key={index} points={starPoints(cx, cy, 2, aim)} fill="#FFDE00"/>;
      })}
    </>
  );
};

const UsStripes = () => (
  <>
    <rect width="60" height="40" fill="#ffffff"/>
    {Array.from({length: 13}, (_, index) => (
      index % 2 === 0 ? (
        <rect key={index} x="0" y={(index * 40) / 13} width="60" height={40 / 13} fill="#B22234"/>
      ) : null
    ))}
  </>
);

const UsStars = () => {
  const circles = [];
  for (let row = 0; row < 9; row += 1) {
    const count = row % 2 === 0 ? 6 : 5;
    const y = 2.05 + row * 2.22;
    for (let col = 0; col < count; col += 1) {
      const x = row % 2 === 0 ? 2.0 + col * 4.0 : 4.0 + col * 4.0;
      circles.push(<circle key={`${row}-${col}`} cx={x} cy={y} r="0.78" fill="#ffffff"/>);
    }
  }
  return <>{circles}</>;
};

export function FlagChina({className}: FlagProps) {
  return (
    <svg className={`gdp-flag ${className ?? ''}`} viewBox="0 0 60 40" aria-hidden="true">
      <rect width="60" height="40" fill="#DE2910"/>
      <ChinaStars/>
    </svg>
  );
}

export function FlagUnitedStates({className}: FlagProps) {
  return (
    <svg className={`gdp-flag ${className ?? ''}`} viewBox="0 0 60 40" aria-hidden="true">
      <UsStripes/>
      <rect width="24" height="21.54" fill="#3C3B6E"/>
      <UsStars/>
    </svg>
  );
}

/**
 * 1955–1991 苏联国旗的公开领域旗面几何：红底，左上角金边红星与金锤镰。
 * 按 1200×600 的原比例缩放，缩到 60×40 的画框后保持国旗徽记比例不拉伸。
 */
const SOVIET_STAR = 'm 200.0005,37.5 -8.41933,25.911886 H 164.336 L 186.37777,79.426122 177.95844,105.338 200.0005,89.323465 222.04257,105.338 213.62324,79.426122 235.665,63.411886 h -27.24516 z m 0,13.499987 5.38828,16.583473 h 17.43718 l -14.107,10.249496 5.38827,16.583472 L 200.0005,84.167224 185.89378,94.416428 191.28205,77.832956 177.17504,67.58346 h 17.43718 z';
const SOVIET_HAMMER = 'm 137.43744,171.69421 18.86296,18.9937 17.78834,-17.66589 c 27.05847,29.021 55.43807,56.99501 82.28704,86.12782 4.03444,4.06233 10.59815,4.085 14.66056,0.0506 4.06232,-4.03445 4.08499,-10.59815 0.0506,-14.66056 -28.81871,-27.1901 -57.72545,-54.60143 -86.55328,-81.89095 l 23.96499,-23.80003 -33.34026,-4.61605 z';
const SOVIET_SICKLE = 'm 198.2887,110.1955 c 15.51743,8.7394 27.29872,21.28122 34.2484,34.3924 7.04394,13.28902 10.13959,27.16218 10.20325,38.25433 0.13054,22.74374 -18.43771,41.18184 -41.18183,41.18184 -12.13597,0 -23.04607,-5.24868 -30.58302,-13.60085 l -4.16863,3.51033 c -0.70999,-0.27231 -1.46387,-0.41221 -2.22429,-0.41276 -1.82948,1.9e-4 -3.56621,0.80531 -4.74859,2.20136 -2.97368,0.38896 -5.46251,2.44529 -6.40534,5.29224 -3.13486,6.28843 -8.63524,11.21997 -15.29104,13.4776 -0.0637,0.0216 -0.11992,0.05 -0.1758,0.0783 -3.07749,1.12758 -6.16259,3.1643 -8.78919,5.80245 -5.19155,5.23656 -7.72858,11.93658 -6.30024,16.63822 -0.14098,0.40857 -0.21361,0.83759 -0.21498,1.26979 1.5e-4,2.17082 1.75991,3.93058 3.93073,3.93073 0.54341,-0.002 1.08053,-0.11639 1.57745,-0.33632 4.69369,1.05881 11.06885,-1.54582 16.05444,-6.55917 2.82624,-2.85072 4.94356,-6.22349 5.98303,-9.53062 2.31696,-6.62278 7.29699,-12.01856 13.62281,-15.05312 0.15105,-0.0725 0.27303,-0.14714 0.38218,-0.22358 2.12082,-1.01408 3.67251,-2.92895 4.225,-5.2139 9.70222,11.44481 24.25255,18.75299 40.51876,19.13577 29.83352,0.70205 52.13299,-21.25802 53.16414,-52.83642 0.51894,-15.89259 -5.62993,-36.3847 -19.6412,-53.19089 -10.70835,-12.84441 -26.40987,-23.50795 -44.18699,-28.20777 z';

export function FlagSovietUnion({className}: FlagProps) {
  return (
    <svg className={`gdp-flag ${className ?? ''}`} viewBox="0 0 60 40" aria-hidden="true">
      <rect width="60" height="40" fill="#CC0000"/>
      <g transform="scale(0.0666667)">
        <path d={SOVIET_STAR} fill="#FFD700" fillRule="evenodd"/>
        <g transform="matrix(0.98931879,0,0,0.98673811,3.8297658,3.7659398)" fill="#FFD700">
          <path d={SOVIET_HAMMER}/>
          <path d={SOVIET_SICKLE}/>
        </g>
      </g>
    </svg>
  );
}

export function FlagRussia({className}: FlagProps) {
  return (
    <svg className={`gdp-flag ${className ?? ''}`} viewBox="0 0 60 40" aria-hidden="true">
      <rect width="60" height="13.34" fill="#ffffff"/>
      <rect y="13.33" width="60" height="13.34" fill="#0039A6"/>
      <rect y="26.67" width="60" height="13.33" fill="#D52B1E"/>
    </svg>
  );
}
