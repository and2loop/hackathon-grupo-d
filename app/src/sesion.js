/**
 * Sesión del alumno: entrar, registrarse y salir. Guarda el token en el móvil para no pedirlo
 * cada vez y monta los servicios con esa sesión.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { urlDeLaApi } from './config.js';
import { montarServicios, peticion } from './servicios.js';

const CLAVE = '480:sesion';
/**
 * Aviso para Entrar fuera del estado de React: al volver a Entrar, Expo Router monta de nuevo el
 * layout raíz (y con él este proveedor), así que un `useState` perdería el aviso.
 */
let avisoPendiente = null;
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
  /** `false` mientras la API no responde (apagada, sin red o en otra dirección). */
  const [conexion, setConexion] = useState(true);
  /** Aviso para la pantalla Entrar (por ejemplo, «tu sesión ha caducado»). */
  const [aviso, setAvisoEstado] = useState(() => avisoPendiente);
  const setAviso = useCallback((texto) => {
    avisoPendiente = texto;
    setAvisoEstado(texto);
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(CLAVE)
      // Si la sesión acaba de caducar, no se recupera aunque el borrado aún no haya terminado.
      .then((guardada) => setEstado({ cargando: false, sesion: guardada && !avisoPendiente ? JSON.parse(guardada) : null }))
      .catch(() => setEstado({ cargando: false, sesion: null }));
  }, []);

  const guardar = useCallback(async (sesion) => {
    await AsyncStorage.setItem(CLAVE, JSON.stringify(sesion));
    setAviso(null);
    setEstado({ cargando: false, sesion });
  }, [setAviso]);

  /** La API ya no acepta el token guardado: se borra y se vuelve a Entrar con un aviso. */
  const caducar = useCallback(() => {
    AsyncStorage.removeItem(CLAVE).catch(() => {});
    setAviso('Tu sesión ha caducado. Vuelve a entrar con tu usuario y tu contraseña.');
    setEstado({ cargando: false, sesion: null });
  }, [setAviso]);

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

  // Los servicios solo se montan de nuevo si cambia la sesión, no cuando cambia la conexión.
  const servicios = useMemo(
    () => (estado.sesion ? montarServicios(baseUrl, estado.sesion, { onConexion: setConexion, onSesionCaducada: caducar }) : null),
    [estado.sesion, baseUrl, caducar],
  );

  const valor = useMemo(() => {
    const { sesion } = estado;
    return {
      cargando: estado.cargando,
      baseUrl,
      sesion,
      /** Atajo: el `studentId` opaco que reciben primero todas las operaciones. */
      studentId: sesion?.studentId ?? null,
      servicios,
      /** `false` si la última llamada a la API no tuvo respuesta. */
      conexion,
      /** Aviso para Entrar (sesión caducada) o `null`. */
      aviso,
      entrar: (usuario, contraseña) => acceder('/login', { usuario, contraseña }),
      registrarse: (usuario, contraseña, nombre) => acceder('/registro', { usuario, contraseña, nombre }),
      async salir() {
        await AsyncStorage.removeItem(CLAVE);
        setAviso(null);
        setEstado({ cargando: false, sesion: null });
      },
    };
  }, [estado, baseUrl, acceder, servicios, conexion, aviso, setAviso]);

  return createElement(Contexto.Provider, { value: valor }, children);
}

/**
 * `{ servicios, studentId, sesion, entrar, registrarse, salir, baseUrl, conexion, aviso }`.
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
