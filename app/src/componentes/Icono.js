import { Platform } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

/**
 * Iconos de la app, dibujados en vectorial con el mismo trazo que los mockups
 * (`docs/mockups/propuestas-diseno.html`): rejilla de 24 × 24, línea de 1,9 y puntas redondas.
 * Los trazos de `home`, `book`, `rev`, `user`, `bell`, `back`, `play`, `send`, `chat`, `film`,
 * `chev`, `code`, `chart`, `shield`, `gear`, `x` y `spark` son los del mockup; el resto siguen su estilo.
 *
 * Cada icono es una lista de piezas: una cadena es un `Path`; un objeto, un círculo o un rectángulo.
 */
const ICONOS = {
  home: ['M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'],
  book: ['M4 19V5a2 2 0 0 1 2-2h14v14H6a2 2 0 0 0-2 2 2 2 0 0 0 2 2h14'],
  rev: ['M21 12a9 9 0 0 1-13 8l-5 1 1.5-4.5A9 9 0 1 1 21 12z', 'M8.5 12l2.5 2.5 4.5-5'],
  user: [{ c: [12, 8, 4] }, 'M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6'],
  bell: ['M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z', 'M10 21h4'],
  back: ['M15 5l-7 7 7 7'],
  play: ['M7 4l13 8-13 8z'],
  pause: [{ r: [6, 4, 4, 16, 1.5] }, { r: [14, 4, 4, 16, 1.5] }],
  send: ['M4 12l16-8-6 17-3-7z'],
  chat: ['M4 5h16v11H9l-5 4z'],
  film: [{ r: [5, 3, 14, 18, 3] }, 'M10 9l5 3-5 3z'],
  chev: ['M9 5l7 7-7 7'],
  chevDown: ['M6 9l6 6 6-6'],
  code: ['M8 7l-5 5 5 5M16 7l5 5-5 5'],
  chart: ['M4 20V10M10 20V4M16 20v-7M22 20H2'],
  shield: ['M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z'],
  gear: [{ c: [12, 12, 3] }, 'M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1'],
  x: ['M6 6l12 12M18 6L6 18'],
  spark: ['M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z'],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  checkCircle: [{ c: [12, 12, 9] }, 'M8 12.5l2.8 2.8L16.5 9.5'],
  circle: [{ c: [12, 12, 8.5] }],
  clock: [{ c: [12, 12, 9] }, 'M12 7v5l3.5 2'],
  lock: [{ r: [5, 11, 14, 10, 2.5] }, 'M8 11V8a4 4 0 0 1 8 0v3'],
  trash: ['M4 7h16', 'M9 7V4.5h6V7', 'M6.5 7l1 13h9l1-13', 'M10 11v5.5M14 11v5.5'],
  plus: ['M12 5v14M5 12h14'],
  minus: ['M5 12h14'],
  refresh: ['M20 11a8 8 0 0 0-14.9-3', 'M4 4v4h4', 'M4 13a8 8 0 0 0 14.9 3', 'M20 20v-4h-4'],
  logout: ['M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3', 'M10 17l-5-5 5-5', 'M5 12h11'],
  info: [{ c: [12, 12, 9] }, 'M12 11v5', 'M12 8h.01'],
  alert: ['M12 3.5l9.5 16.5h-19z', 'M12 10v4.5', 'M12 17.2h.01'],
  help: [{ c: [12, 12, 9] }, 'M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.1-2.4 3.6', 'M12 17h.01'],
  list: ['M9 6h11M9 12h11M9 18h11', 'M4.5 6h.01M4.5 12h.01M4.5 18h.01'],
  target: [{ c: [12, 12, 9] }, { c: [12, 12, 5] }, { c: [12, 12, 1] }],
  forward: ['M5 5l9 7-9 7z', 'M18 5v14'],
  arrowUp: ['M12 19V5', 'M6 11l6-6 6 6'],
  arrowRight: ['M5 12h14', 'M13 6l6 6-6 6'],
  key: [{ c: [8, 15, 4] }, 'M11 12l9-9', 'M17 6l3 3', 'M15 8l2 2'],
  eye: ['M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z', { c: [12, 12, 3] }],
  eyeOff: ['M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z', { c: [12, 12, 3] }, 'M4 4l16 16'],
  volume: ['M4 9.5h3.5L12 5.5v13l-4.5-4H4z', 'M15.5 9a4 4 0 0 1 0 6', 'M18 6.5a7.5 7.5 0 0 1 0 11'],
  volumeLow: ['M4 9.5h3.5L12 5.5v13l-4.5-4H4z', 'M15.5 9a4 4 0 0 1 0 6'],
  volumeOff: ['M4 9.5h3.5L12 5.5v13l-4.5-4H4z', 'M16 9.5l5 5M21 9.5l-5 5'],
  expand: ['M4 9V4h5', 'M20 9V4h-5', 'M4 15v5h5', 'M20 15v5h-5'],
  shrink: ['M9 4v5H4', 'M15 4v5h5', 'M9 20v-5H4', 'M15 20v-5h5'],
  layers: ['M12 3l9 5-9 5-9-5z', 'M3 13l9 5 9-5'],
  flame: ['M12 21c-4 0-7-2.7-7-6.5 0-3.3 2.5-5.3 3.5-8 1.5 1.5 2 3 2 4.5 1.2-.8 2.5-3 2.5-6 3 2 6 5.8 6 9.5 0 3.8-3 6.5-7 6.5z'],
  trophy: ['M8 4h8v5a4 4 0 0 1-8 0z', 'M8 6H4.5v1.5A3.5 3.5 0 0 0 8 11M16 6h3.5v1.5A3.5 3.5 0 0 1 16 11', 'M12 13v4M8.5 20h7M10 17h4v3h-4z'],
  user2: [{ c: [12, 9, 3.5] }, { c: [12, 12, 9] }, 'M6.2 18.5c1.3-2.2 3.3-3.5 5.8-3.5s4.5 1.3 5.8 3.5'],
  sliders: ['M4 7h10M18 7h2M4 17h4M12 17h8', { c: [16, 7, 2] }, { c: [10, 17, 2] }],
  database: ['M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3z', 'M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6', 'M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3'],
};

/** Iconos que se pintan rellenos (con el mismo color del trazo). */
const RELLENOS = new Set(['play', 'pause', 'forward']);

/** Nombres válidos, para documentar y para las pruebas. */
export const NOMBRES_DE_ICONO = Object.keys(ICONOS);

/**
 * Icono vectorial.
 * @param {{nombre: keyof typeof ICONOS, tamano?: number, color?: string, grosor?: number, relleno?: boolean, estilo?: any}} props
 */
export function Icono({ nombre, tamano = 22, color = '#111114', grosor = 1.9, relleno, estilo }) {
  const piezas = ICONOS[nombre] ?? ICONOS.circle;
  const lleno = relleno ?? RELLENOS.has(nombre);
  const comun = {
    stroke: color,
    strokeWidth: grosor,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    fill: lleno ? color : 'none',
  };
  const oculto = Platform.OS === 'web'
    ? { 'aria-hidden': true }
    : { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' };
  return (
    <Svg width={tamano} height={tamano} viewBox="0 0 24 24" style={estilo} {...oculto}>
      {piezas.map((pieza, i) => {
        if (typeof pieza === 'string') return <Path key={i} d={pieza} {...comun} />;
        if (pieza.c) return <Circle key={i} cx={pieza.c[0]} cy={pieza.c[1]} r={pieza.c[2]} {...comun} fill={lleno ? color : 'none'} />;
        const [x, y, width, height, rx] = pieza.r;
        return <Rect key={i} x={x} y={y} width={width} height={height} rx={rx} {...comun} />;
      })}
    </Svg>
  );
}
