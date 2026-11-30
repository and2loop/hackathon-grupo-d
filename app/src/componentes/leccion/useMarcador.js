import { useCallback, useRef, useState } from 'react';

/**
 * Guarda el marcador de una lección con `lesson.savePosition`, en el orden en que llegan los puntos
 * (una cola de promesas: así un guardado viejo nunca pisa a uno nuevo, también al retroceder).
 *
 * Devuelve:
 * - `guardar(segundos)`: encola el punto y espera a que se guarde (no lanza: el fallo queda en `fallo`);
 * - `fallo`: `{ error, segundos }` si el último guardado falló, para ofrecer «Reintentar»;
 * - `reintentar()`: vuelve a enviar el punto que falló.
 *
 * Descartar las notificaciones tardías del reproductor es cosa de la pantalla (ver Lección).
 *
 * @param {import('../../servicios.js').Servicios|null} servicios
 * @param {string|null} studentId
 * @param {{courseId: string, lessonId: string}} ids
 * @param {number} duracion segundos del vídeo, para no enviar un punto fuera de rango
 */
export function useMarcador(servicios, studentId, ids, duracion) {
  const cola = useRef(Promise.resolve());
  const [fallo, setFallo] = useState(null);
  const { courseId, lessonId } = ids;

  const guardar = useCallback((segundos) => {
    if (!servicios || typeof segundos !== 'number' || !Number.isFinite(segundos)) {
      return cola.current;
    }
    const punto = Math.min(Math.max(segundos, 0), duracion);
    cola.current = cola.current.then(async () => {
      try {
        await servicios.lesson.savePosition(studentId, { courseId, lessonId, mode: 'video', positionSeconds: punto });
        setFallo(null);
      } catch (error) {
        setFallo({ error, segundos: punto });
      }
    });
    return cola.current;
  }, [servicios, studentId, courseId, lessonId, duracion]);

  const reintentar = useCallback(() => {
    if (fallo) return guardar(fallo.segundos);
    return cola.current;
  }, [fallo, guardar]);

  return { guardar, fallo, reintentar };
}
