/**
 * Rutas de la app y cómo se llega a cada una. Es el contrato entre pantallas: si una pantalla
 * abre otra, usa estas funciones en vez de escribir la ruta a mano.
 *
 * | Ruta | Fichero | Parámetros |
 * | --- | --- | --- |
 * | `/entrar` | src/app/entrar.js | — |
 * | `/` (pestaña Inicio) | src/app/(tabs)/index.js | — |
 * | `/cursos` | src/app/(tabs)/cursos.js | — |
 * | `/repaso` | src/app/(tabs)/repaso.js | `pestana?`: `'tests'` o `'tutor'` |
 * | `/perfil` | src/app/(tabs)/perfil.js | — |
 * | `/certificados` | src/app/certificados/index.js | — |
 * | `/certificados/[id]` | src/app/certificados/[id].js | `id`: identificador del certificado |
 * | `/leccion/[lessonId]` | src/app/leccion/[lessonId].js | `positionSeconds?` (empezar en ese segundo), `segmentTitle?` (aviso «Repasando: …») |
 * | `/test/[lessonId]` | src/app/test/[lessonId].js | `entry`: `'before_video'` o `'after_video'` |
 * | `/shorts` | src/app/shorts.js | `lessonId?` (sin él, el feed de todo el curso) |
 * | `/tutor` | src/app/tutor.js | `lessonId?`, `segmentId?` (contexto de la pregunta) |
 *
 * Los parámetros llegan como texto en `useLocalSearchParams()`: convierte los números con `Number()`.
 */

/** @param {import('expo-router').Router} router */
export function irALeccion(router, { lessonId, positionSeconds, segmentTitle }) {
  router.push({
    pathname: '/leccion/[lessonId]',
    params: {
      lessonId,
      ...(positionSeconds === undefined ? {} : { positionSeconds: String(positionSeconds) }),
      ...(segmentTitle ? { segmentTitle } : {}),
    },
  });
}

/** @param {import('expo-router').Router} router @param {{lessonId: string, entry: 'before_video'|'after_video'}} destino */
export function irATest(router, { lessonId, entry }) {
  router.push({ pathname: '/test/[lessonId]', params: { lessonId, entry } });
}

/** @param {import('expo-router').Router} router */
export function irAShorts(router, { lessonId } = {}) {
  router.push({ pathname: '/shorts', params: lessonId ? { lessonId } : {} });
}

/** @param {import('expo-router').Router} router */
export function irATutor(router, { lessonId, segmentId } = {}) {
  router.push({
    pathname: '/tutor',
    params: { ...(lessonId ? { lessonId } : {}), ...(segmentId ? { segmentId } : {}) },
  });
}

/**
 * Los servicios devuelven destinos de vídeo (`{ lessonId, mode: 'video', positionSeconds, segmentTitle? }`).
 * Esto los abre en Lección.
 * @param {import('expo-router').Router} router
 */
export function abrirDestino(router, destino) {
  irALeccion(router, {
    lessonId: destino.lessonId,
    positionSeconds: destino.positionSeconds,
    segmentTitle: destino.segmentTitle,
  });
}
