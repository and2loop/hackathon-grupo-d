/** @typedef {import('../almacenamiento/privacy.js').ProviderWithPrivacy} ProviderWithPrivacy */

/** @param {ProviderWithPrivacy} [provider] */
function providerLocation(provider) {
  if (!provider) return { storage: 'Sin almacenamiento activo en la demo.', recipients: [] };
  return {
    storage: provider.privacy?.storage ?? 'Almacenamiento gestionado por el proveedor.',
    recipients: [...(provider.privacy?.recipients ?? ['Proveedor integrado'])],
  };
}

/**
 * @param {{courses: ProviderWithPrivacy, profileStore: ProviderWithPrivacy, identity?: ProviderWithPrivacy, assessments?: ProviderWithPrivacy,
 * certificates?: ProviderWithPrivacy, tutor?: ProviderWithPrivacy}} providers
 * @param {boolean} canDeleteTutorHistory
 */
export function privacyDetails({ courses, profileStore, identity, assessments, certificates, tutor }, canDeleteTutorHistory) {
  const profileLocation = providerLocation(profileStore);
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
        ...profileLocation,
        deletion: 'Puedes borrar el nombre visible local y la preferencia de avisos.',
      },
      {
        id: 'courses',
        type: 'Inscripciones y progreso',
        status: 'active',
        purpose: 'Mostrar las lecciones completadas y retomar la reproducción.',
        ...providerLocation(courses),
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
        deletion: '480 Academy gestiona la conservación. Si hay un error en tus datos, solicita la corrección a 480 Academy.',
      },
    ],
    deletionScopes: [
      {
        id: 'profile',
        available: true,
        label: 'Borrar ajustes de Perfil',
        description: `Borra el nombre visible local y la preferencia de avisos de este alumno. ${profileLocation.storage}`,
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
      tutorDesign: 'El tutor digital usa la consulta y el contexto de estudio. El nombre, el usuario y el identificador del alumno quedan fuera del envío al modelo.',
      segmenter: 'El segmentador recibió únicamente material docente para preparar el catálogo.',
    },
  };
}
