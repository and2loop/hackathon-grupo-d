/**
 * Monta los servicios de `../../src` para una sesión. Es el único sitio donde la app los crea:
 * las pantallas los piden con `useSesion()` y nunca leen el catálogo JSON ni el almacenamiento
 * por su cuenta (docs/recursos.md).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { academyApiPrivacy } from '../../src/almacenamiento/privacy.js';
import { createAnalyticsService } from '../../src/analitica/index.js';
import { createHttpCertificates } from '../../src/certificados/index.js';
import { createCoursesService, createHttpProgressStore } from '../../src/cursos/index.js';
import { createHomeService } from '../../src/inicio/index.js';
import { createLessonService } from '../../src/leccion/index.js';
import { createHttpProfileStore, createProfileService } from '../../src/perfil/index.js';
import { createRepasoService } from '../../src/repaso/index.js';
import { createShortsService } from '../../src/shorts/index.js';
import { createHttpAttempts, createTestService } from '../../src/test/index.js';
import { createTutorService } from '../../src/tutor/index.js';
import { createAsyncStorageConversationStore } from '../../src/tutor/storage.js';

/** Límite de espera de cada petición: en 4G no queremos pantallas colgadas. */
const ESPERA_MS = 10000;

/**
 * Petición a la API con límite de tiempo. Devuelve `{ status, body, etag }` también en errores.
 * @param {string} url
 * @param {RequestInit} opciones
 */
export async function peticion(url, opciones) {
  const controlador = new AbortController();
  const espera = setTimeout(() => controlador.abort(), ESPERA_MS);
  try {
    const respuesta = await fetch(url, { ...opciones, signal: controlador.signal });
    const texto = await respuesta.text();
    return {
      status: respuesta.status,
      body: texto ? JSON.parse(texto) : null,
      etag: respuesta.headers.get('ETag'),
    };
  } finally {
    clearTimeout(espera);
  }
}

/**
 * @param {string} baseUrl
 * @param {{token: string, studentId: string, nombre: string}} sesion
 */
export function montarServicios(baseUrl, sesion) {
  /** Transporte autenticado que comparten los almacenes HTTP, Test, Repaso, Perfil y el tutor. */
  async function enviar(studentId, { method, path, body, headers }) {
    if (studentId !== sesion.studentId) throw new Error('La sesión ha cambiado.');
    return peticion(baseUrl + path, {
      method,
      headers: {
        ...headers,
        Authorization: `Bearer ${sesion.token}`,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  // Analítica anónima: sin token ni studentId (SPEC §6).
  const analytics = createAnalyticsService({
    storage: AsyncStorage,
    crearIdDeLote: randomUUID,
    async enviar({ method, path, body, headers }) {
      return peticion(baseUrl + path, {
        method,
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    },
  });

  const courses = createCoursesService(createHttpProgressStore(enviar));
  const lesson = createLessonService(courses, { analytics });
  const attempts = createHttpAttempts(enviar);
  const certificates = createHttpCertificates(enviar);
  const tutor = createTutorService({ store: createAsyncStorageConversationStore(AsyncStorage), send: enviar });
  const identity = {
    privacy: academyApiPrivacy,
    async getIdentity(studentId) {
      if (studentId !== sesion.studentId) return null;
      return { studentId, displayName: sesion.nombre };
    },
  };

  return {
    analytics,
    courses,
    home: createHomeService(courses),
    lesson,
    shorts: createShortsService({ courses, lesson }),
    test: createTestService({ lesson, attempts }),
    repaso: createRepasoService({ attempts }),
    tutor,
    certificates,
    profile: createProfileService({
      courses, profileStore: createHttpProfileStore(enviar), identity, assessments: attempts, tutor, certificates,
    }),
  };
}

/** @typedef {ReturnType<typeof montarServicios>} Servicios */
