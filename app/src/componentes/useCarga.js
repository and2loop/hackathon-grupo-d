import { useCallback, useEffect, useState } from 'react';

/**
 * Carga datos de un servicio y gestiona el estado: `{ datos, error, cargando, recargar }`.
 * `cargar` se vuelve a llamar cuando cambian `dependencias`.
 * @template T
 * @param {() => Promise<T>} cargar
 * @param {unknown[]} dependencias
 */
export function useCarga(cargar, dependencias) {
  const [estado, setEstado] = useState({ datos: null, error: null, cargando: true });
  const [vuelta, setVuelta] = useState(0);

  useEffect(() => {
    let vigente = true;
    setEstado((previo) => ({ ...previo, error: null, cargando: true }));
    cargar()
      .then((datos) => vigente && setEstado({ datos, error: null, cargando: false }))
      .catch((error) => vigente && setEstado({ datos: null, error, cargando: false }));
    return () => { vigente = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...dependencias, vuelta]);

  const recargar = useCallback(() => setVuelta((n) => n + 1), []);
  return { ...estado, recargar };
}
