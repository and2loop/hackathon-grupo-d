/**
 * Colores y medidas de los mockups: estilo «Agrupado» (tipo iOS) con la paleta «480 original».
 * Ver docs/mockups/README.md (combinación `agrupado-p480-22331131`).
 */
export const colores = {
  /** Verde 480: botones principales y progreso. */
  primario: '#39FE90',
  /** Texto encima del verde. */
  sobrePrimario: '#10231A',
  /** Cian de apoyo. */
  secundario: '#1CF9FC',
  sobreSecundario: '#0B2A2B',
  /** Grafito de la marca: cabeceras oscuras y vídeo. */
  oscuro: '#1F2222',
  fondo: '#F2F2F7',
  superficie: '#FFFFFF',
  texto: '#111114',
  textoSuave: '#6C6C72',
  linea: '#E3E3E8',
  error: '#FF3B30',
  acierto: '#34C759',
};

export const medidas = {
  radio: 14,
  radioBoton: 12,
  hueco: 16,
  /** Alto mínimo de lo que se pulsa: se usa con una mano. */
  toque: 48,
};

export const letra = {
  tituloGrande: { fontSize: 34, fontWeight: '800', letterSpacing: -1 },
  titulo: { fontSize: 22, fontWeight: '700' },
  subtitulo: { fontSize: 17, fontWeight: '600' },
  cuerpo: { fontSize: 15 },
  pequena: { fontSize: 13 },
};
