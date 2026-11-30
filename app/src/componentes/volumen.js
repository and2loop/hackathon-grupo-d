import { useCallback, useEffect, useState } from 'react';

/**
 * Volumen de los vídeos, compartido por toda la app mientras está abierta: si el alumno lo baja
 * en un short, el siguiente clip (o la lección) sigue igual. No se guarda en el móvil.
 */
let actual = { volumen: 100, silencio: false };
const oyentes = new Set();

/**
 * @returns {[{volumen: number, silencio: boolean}, (cambio: {volumen?: number, silencio?: boolean}) => void]}
 */
export function useVolumen() {
  const [estado, setEstado] = useState(actual);
  useEffect(() => {
    oyentes.add(setEstado);
    setEstado(actual);
    return () => { oyentes.delete(setEstado); };
  }, []);
  const cambiar = useCallback((cambio) => {
    const volumen = cambio.volumen === undefined ? actual.volumen : Math.max(0, Math.min(100, cambio.volumen));
    // Subir el volumen desde 0 quita el silencio; bajarlo a 0 lo pone.
    const silencio = cambio.silencio ?? (cambio.volumen !== undefined ? volumen === 0 : actual.silencio);
    actual = { volumen: silencio && volumen === 0 ? actual.volumen || 50 : volumen, silencio };
    oyentes.forEach((avisar) => avisar(actual));
  }, []);
  return [estado, cambiar];
}
