/**
 * Colores y medidas de los mockups: estilo «Agrupado» (tipo iOS) con la paleta «480 original».
 * Ver docs/mockups/README.md (combinación `agrupado-p480-22331131`).
 */
export const colores = {
  /** Verde 480: botones principales y progreso. */
  primario: '#39FE90',
  /** Texto encima del verde. */
  sobrePrimario: '#10231A',
  /**
   * Verde 480 reforzado para trazos finos sobre blanco (barras y anillos de progreso). El verde 480
   * sobre blanco tiene un contraste de 1,4:1 y al sol casi no se ve; este llega a 3,3:1.
   */
  progreso: '#16A35A',
  /** Verde oscuro para texto e iconos activos sobre fondo claro (el verde 480 con un 40 % de negro). */
  primarioTexto: '#178045',
  /** Verde muy suave: fondos de chips y de la sección activa. */
  primarioSuave: '#DDFBE9',
  /** Cian de apoyo. */
  secundario: '#1CF9FC',
  sobreSecundario: '#0B2A2B',
  secundarioSuave: '#DDFDFE',
  /** Grafito de la marca: cabeceras oscuras y vídeo. */
  oscuro: '#1F2222',
  /** Grafito un poco más claro, para capas sobre el oscuro. */
  oscuroSuave: '#2C3132',
  fondo: '#F2F2F7',
  superficie: '#FFFFFF',
  /** Gris de los segmentados y de las burbujas del tutor. */
  relleno: '#E9E9EE',
  texto: '#111114',
  textoSuave: '#6C6C72',
  /** Gris de los iconos de la isla sin seleccionar. */
  textoTenue: '#8E8E93',
  linea: '#E3E3E8',
  error: '#FF3B30',
  errorSuave: '#FFE9E7',
  acierto: '#34C759',
  aciertoSuave: '#E3F8E8',
  aviso: '#FF9F0A',
};

export const medidas = {
  radio: 14,
  radioBoton: 12,
  /** Margen lateral de las pantallas (20 en el mockup). */
  hueco: 20,
  /** Hueco entre tarjetas. */
  separacion: 12,
  /** Alto mínimo de lo que se pulsa: se usa con una mano. */
  toque: 48,
};

/** Estilos de texto. El `lineHeight` explícito mantiene el mismo ritmo en Android, iOS y web. */
export const letra = {
  tituloGrande: { fontSize: 34, lineHeight: 40, fontWeight: '800', letterSpacing: -1 },
  titulo: { fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.3 },
  seccion: { fontSize: 18, lineHeight: 24, fontWeight: '700', letterSpacing: -0.2 },
  subtitulo: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  cuerpo: { fontSize: 15, lineHeight: 21 },
  pequena: { fontSize: 13, lineHeight: 18 },
};

/**
 * Sombras suaves (como `box-shadow` de CSS). Funcionan en Android, iOS y web con la arquitectura nueva.
 */
export const sombras = {
  /** Tarjetas blancas sobre el gris: casi invisible, solo despega la tarjeta. */
  tarjeta: { boxShadow: '0px 1px 2px rgba(17, 17, 20, 0.04), 0px 4px 14px rgba(17, 17, 20, 0.05)' },
  /** Elementos flotantes: la isla, los botones redondos de la cabecera. */
  flotante: { boxShadow: '0px 0px 0px 0.5px rgba(0, 0, 0, 0.12), 0px 8px 24px rgba(17, 17, 20, 0.12)' },
  /** Botón principal: un halo verde muy ligero. */
  boton: { boxShadow: '0px 6px 16px rgba(23, 128, 69, 0.22)' },
};
