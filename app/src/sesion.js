/**
 * Sesión del alumno: entrar, registrarse y salir. Guarda el token en el móvil para no pedirlo
 * cada vez y monta los servicios con esa sesión.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { urlDeLaApi } from './config.js';
import { montarServicios, peticion } from './servicios.js';

const CLAVE = '480:sesion';
const Contexto = createContext(null);

/** Mensajes de la API para el alumno; si no hay, uno genérico. */
function errorDeLaApi(respuesta) {
  const error = new Error(respuesta.body?.message ?? 'No se ha podido conectar con el servidor.');
  error.code = respuesta.body?.code ?? 'HTTP_ERROR';
  return error;
}

export function SesionProvider({ children }) {
  const baseUrl = urlDeLaApi();
  const [estado, setEstado] = useState({ cargando: true, sesion: null });

  useEffect(() => {
    AsyncStorage.getItem(CLAVE)
      .then((guardada) => setEstado({ cargando: false, sesion: guardada ? JSON.parse(guardada) : null }))
      .catch(() => setEstado({ cargando: false, sesion: null }));
  }, []);

  const guardar = useCallback(async (sesion) => {
    await AsyncStorage.setItem(CLAVE, JSON.stringify(sesion));
    setEstado({ cargando: false, sesion });
  }, []);

  /** @param {'/login'|'/registro'} ruta */
  const acceder = useCallback(async (ruta, datos) => {
    let respuesta;
    try {
      respuesta = await peticion(baseUrl + ruta, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      });
    } catch {
      throw errorDeLaApi({ body: { message: `No se ha podido conectar con la API en ${baseUrl}.` } });
    }
    if (respuesta.status >= 300) throw errorDeLaApi(respuesta);
    const { token, studentId, nombre } = respuesta.body;
    await guardar({ token, studentId, nombre });
  }, [baseUrl, guardar]);

  const valor = useMemo(() => {
    const { sesion } = estado;
    return {
      cargando: estado.cargando,
      baseUrl,
      sesion,
      /** Atajo: el `studentId` opaco que reciben primero todas las operaciones. */
      studentId: sesion?.studentId ?? null,
      servicios: sesion ? montarServicios(baseUrl, sesion) : null,
      entrar: (usuario, contraseña) => acceder('/login', { usuario, contraseña }),
      registrarse: (usuario, contraseña, nombre) => acceder('/registro', { usuario, contraseña, nombre }),
      async salir() {
        await AsyncStorage.removeItem(CLAVE);
        setEstado({ cargando: false, sesion: null });
      },
    };
  }, [estado, baseUrl, acceder]);

  return createElement(Contexto.Provider, { value: valor }, children);
}

/**
 * `{ servicios, studentId, sesion, entrar, registrarse, salir, baseUrl }`.
 * Si `servicios` es `null`, no hay sesión (el layout ya manda a /entrar).
 */
export function useSesion() {
  const valor = useContext(Contexto);
  if (!valor) throw new Error('useSesion necesita SesionProvider.');
  return valor;
}

/** Si una llamada responde 401, la sesión caducó: hay que volver a entrar. */
export function esSesionCaducada(error) {
  return error?.code === 'UNAUTHORIZED' || error?.status === 401;
}
