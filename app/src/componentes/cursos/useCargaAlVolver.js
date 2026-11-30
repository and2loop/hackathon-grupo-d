import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';
import { useCarga } from '../useCarga.js';

/**
 * Como `useCarga`, pero además vuelve a cargar cada vez que la pantalla recupera el foco
 * (al volver de Lección o al cambiar de pestaña). La primera vez carga solo `useCarga`.
 * Mientras recarga, `datos` conserva lo último cargado, así la pantalla no parpadea.
 * @template T
 * @param {() => Promise<T>} cargar
 * @param {unknown[]} dependencias
 */
export function useCargaAlVolver(cargar, dependencias) {
  const carga = useCarga(cargar, dependencias);
  const { recargar } = carga;
  const primeraVez = useRef(true);

  useFocusEffect(useCallback(() => {
    if (primeraVez.current) {
      primeraVez.current = false;
      return;
    }
    recargar();
  }, [recargar]));

  return carga;
}
