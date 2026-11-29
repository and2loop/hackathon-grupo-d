/** @typedef {{ storage: string, recipients: string[] }} ProviderPrivacy */
/** @typedef {{ privacy?: ProviderPrivacy }} ProviderWithPrivacy */

/** @param {ProviderWithPrivacy} [provider] */
function providerLocation(provider) {
  if (!provider) return { storage: 'Sin almacenamiento activo en la demo.', recipients: [] };
  return {
    storage: provider.privacy?.storage ?? 'Almacenamiento gestionado por el proveedor.',
    recipients: [...(provider.privacy?.recipients ?? ['Proveedor integrado'])],
  };
}

/**
 * @param {{identity?: ProviderWithPrivacy, assessments?: ProviderWithPrivacy,
 * certificates?: ProviderWithPrivacy, tutor?: ProviderWithPrivacy}} providers
 * @param {boolean} canDeleteTutorHistory
 */
export function privacyDetails({ identity, assessments, certificates, tutor }, canDeleteTutorHistory) {
  const tutorDeletion = canDeleteTutorHistory
    ? 'Puedes borrar el historial que gestiona Tutor.'
    : 'El borrado del historial de Tutor no está disponible.';
  return {
    data: [
      {
        id: 'identity',
        type: 'Identidad de la sesión',
        status: identity ? 'active' : 'unavailable',
        purpose: 'Vincular el perfil al alumno y mostrar su nombre y fecha de alta si se conoce.',
        ...providerLocation(identity),
        deletion: identity
          ? 'El proveedor de identidad gestiona los datos de la cuenta del centro.'
          : 'La demo usa un identificador opaco en el dispositivo para separar los datos de cada alumno.',
      },
      {
        id: 'profile',
        type: 'Nombre visible y preferencia de avisos',
        status: 'active',
        purpose: 'Personalizar el perfil y recordar la preferencia de avisos.',
        storage: 'En el dispositivo, en AsyncStorage.',
        recipients: ['Aplicación en este dispositivo'],
        deletion: 'Puedes borrar el nombre visible local y la preferencia de avisos.',
      },
      {
        id: 'courses',
        type: 'Inscripciones y progreso',
        status: 'active',
        purpose: 'Mostrar las lecciones completadas y retomar la reproducción.',
        storage: 'En el dispositivo, en el registro de Cursos de AsyncStorage.',
        recipients: ['Aplicación en este dispositivo'],
        deletion: 'Los borrados disponibles en Perfil conservan el progreso y los marcadores.',
      },
      {
        id: 'assessments',
        type: 'Resultados de Test y Repaso',
        status: assessments ? 'active' : 'unavailable',
        purpose: 'Calcular el porcentaje de aciertos a partir de los totales de cada intento finalizado.',
        ...providerLocation(assessments),
        deletion: 'Perfil conserva los resultados en su fuente y carece de una acción para borrarlos.',
      },
      {
        id: 'tutor',
        type: 'Conversaciones con el tutor',
        status: tutor ? 'active' : 'unavailable',
        purpose: 'Resolver dudas del temario con la consulta y el contexto de estudio.',
        ...providerLocation(tutor),
        deletion: tutorDeletion,
      },
      {
        id: 'certificates',
        type: 'Certificados emitidos',
        status: certificates ? 'active' : 'unavailable',
        purpose: 'Consultar los certificados que ha emitido el centro para el alumno.',
        ...providerLocation(certificates),
        deletion: 'La entidad emisora gestiona los certificados.',
      },
    ],
    deletionScopes: [
      {
        id: 'profile',
        available: true,
        label: 'Borrar ajustes locales de Perfil',
        description: 'Borra el nombre visible local y la preferencia de avisos de este alumno en este dispositivo.',
      },
      {
        id: 'tutor',
        available: canDeleteTutorHistory,
        label: 'Borrar historial del tutor',
        description: tutorDeletion,
      },
    ],
    preserved: 'Se conservan la cuenta del centro, las inscripciones, las lecciones completadas, los marcadores, los resultados de Test y Repaso y los certificados.',
    ai: {
      tutorActive: Boolean(tutor),
      tutorDesign: 'El diseño del tutor local prevé recibir un identificador opaco, el contexto de estudio y la consulta. El nombre, el correo y la preferencia de avisos quedan fuera de ese envío.',
      segmenter: 'El segmentador recibió únicamente material docente para preparar el catálogo.',
    },
  };
}
