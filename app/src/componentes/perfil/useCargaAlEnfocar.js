import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

/**
 * Como `useCarga`, pero vuelve a cargar cada vez que la pantalla recupera el foco
 * (por ejemplo, al volver a Perfil tras un test). Mientras recarga, o si la recarga falla,
 * conserva los últimos datos buenos: `{ datos, error, cargando, recargar }`.
 * Si la pantalla pierde el foco o cambia la sesión, descarta la respuesta en curso.
 * @template T
 * @param {() => Promise<T>} cargar
 * @param {unknown[]} dependencias
 */
export function useCargaAlEnfocar(cargar, dependencias) {
  const [estado, setEstado] = useState({ datos: null, error: null, cargando: true });
  const [vuelta, setVuelta] = useState(0);
  const cargarRef = useRef(cargar);
  cargarRef.current = cargar;

  useFocusEffect(
    useCallback(() => {
      let vigente = true;
      setEstado((previo) => ({ ...previo, error: null, cargando: true }));
      cargarRef.current()
        .then((datos) => vigente && setEstado({ datos, error: null, cargando: false }))
        .catch((error) => vigente && setEstado((previo) => ({ datos: previo.datos, error, cargando: false })));
      return () => { vigente = false; };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [...dependencias, vuelta]),
  );

  const recargar = useCallback(() => setVuelta((n) => n + 1), []);
  return { ...estado, recargar };
}
