import { CoursesError } from '../cursos/index.js';
import { privacyDetails } from './privacy.js';

export { createAsyncStorageProfileStore } from './storage.js';
export { createHttpProfileStore } from './http-storage.js';

/** @typedef {ReturnType<typeof import('../cursos/index.js').createCoursesService>} CoursesService */
/** @typedef {import('./storage.js').ProfileSettings} ProfileSettings */
/** @typedef {import('./storage.js').ProfileStore} ProfileStore */
/** @typedef {import('../almacenamiento/privacy.js').ProviderWithPrivacy} ProviderWithPrivacy */
/** @typedef {{studentId: string, displayName: string, initials: string, source: 'session'|'local'|'default', joinedAt?: string}} VisibleIdentity */
/** @typedef {{studentId: string, displayName: string, joinedAt?: string|null}} SessionIdentity */
/** @typedef {{id: string, studentId: string, status: 'finalized'|'in_progress', correctAnswers: number, evaluatedAnswers: number}} Attempt */
/** @typedef {{id: string, studentId: string, title: string, issuedAt?: string|null}} Certificate */
/** @typedef {{status: 'available'|'empty'|'unavailable'|'error', items: {id: string, title: string, issuedAt?: string}[], message: string|null, code?: 'CERTIFICATES_ERROR'}} CertificateDetail */
/** @typedef {'profile'|'tutor'} DeletionScope */
/** @typedef {{scope: DeletionScope, status: 'deleted'|'empty'|'unavailable'|'error', message: string, code?: 'STORAGE_ERROR'|'TUTOR_DELETE_ERROR'}} DeletionResult */
/** @typedef {{status: 'success'|'partial'|'unavailable'|'error', results: DeletionResult[]}} DeletionOutcome */
/** @typedef {{status: 'available'|'empty'|'unavailable'|'error', correctAnswers: number|null, evaluatedAnswers: number|null, percentage: number|null, message: string|null, code?: 'ASSESSMENTS_ERROR'}} Accuracy */
/** @typedef {{id: 'certificates'|'privacy'|'notifications'|'account', title: string, subtitle?: string, available: boolean}} ProfileSection */
/** @typedef {{identity: VisibleIdentity, summary: {courses: number, completedLessons: number, accuracy: Accuracy}, sections: ProfileSection[]}} Profile */
/** @typedef {{enabled: boolean, delivery: {status: 'unavailable', message: string}}} NotificationSettings */

/**
 * @typedef {Object} ProfileDependencies
 * @property {Pick<CoursesService, 'listMyCourses'|'privacy'>} courses
 * @property {ProfileStore} profileStore
 * @property {ProviderWithPrivacy & {getIdentity: (studentId: string) => Promise<SessionIdentity|null>}} [identity]
 * @property {ProviderWithPrivacy & {listAttempts: (studentId: string) => Promise<Attempt[]>}} [assessments]
 * @property {ProviderWithPrivacy & {listIssuedCertificates: (studentId: string) => Promise<Certificate[]>}} [certificates]
 * @property {ProviderWithPrivacy & {deleteHistory?: (studentId: string) => Promise<'deleted'|'empty'>}} [tutor]
 */

const errorMessages = {
  INVALID_DISPLAY_NAME: 'Introduce un nombre visible que no esté en blanco.',
  INVALID_NOTIFICATION_PREFERENCE: 'Elige si quieres activar o desactivar los avisos.',
  INVALID_DELETE_SCOPE: 'Elige los datos que quieres borrar.',
  DISPLAY_NAME_READ_ONLY: 'El proveedor de identidad gestiona el nombre de la cuenta.',
  STORAGE_ERROR: 'No se han podido consultar o guardar los ajustes de Perfil. Inténtalo de nuevo.',
  IDENTITY_ERROR: 'No se ha podido consultar la identidad de la sesión. Inténtalo de nuevo.',
  ASSESSMENTS_ERROR: 'No se han podido consultar los resultados. Inténtalo de nuevo.',
  CERTIFICATES_ERROR: 'No se han podido consultar los certificados. Inténtalo de nuevo.',
  TUTOR_DELETE_ERROR: 'No se ha podido confirmar el borrado del historial del tutor. Inténtalo de nuevo.',
};

export class ProfileError extends Error {
  /** @param {keyof typeof errorMessages} code */
  constructor(code) {
    super(errorMessages[code]);
    this.name = 'ProfileError';
    this.code = code;
  }
}

const noCertificates = 'Aún no hay certificados disponibles.';

/** @param {unknown} value @returns {value is string} */
function isNonBlank(value) {
  return typeof value === 'string' && value.trim() !== '';
}

/** @param {string} studentId */
function validateStudent(studentId) {
  if (!isNonBlank(studentId)) throw new CoursesError('INVALID_STUDENT');
}

/** @param {string} studentId @param {string} displayName @param {VisibleIdentity['source']} source @returns {VisibleIdentity} */
function visibleIdentity(studentId, displayName, source) {
  const name = displayName.trim();
  const words = name.normalize('NFC').split(/\s+/u);
  const first = Array.from(words[0])[0];
  const last = words.length > 1 ? Array.from(words[words.length - 1])[0] : '';
  return { studentId, displayName: name, initials: (first + last).toLocaleUpperCase('es'), source };
}

/** @param {string} studentId @param {string|null} name */
function localIdentity(studentId, name) {
  return name === null
    ? visibleIdentity(studentId, 'Alumno', 'default')
    : visibleIdentity(studentId, name, 'local');
}

/** @param {unknown} value @returns {value is string} */
function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** @param {ProfileSettings} settings @returns {NotificationSettings} */
function notificationsView(settings) {
  return {
    enabled: settings.notificationsEnabled,
    delivery: {
      status: 'unavailable',
      message: 'La entrega de avisos desde la app aún no está disponible.',
    },
  };
}

/** @param {Attempt[]} attempts @param {string} studentId @returns {Accuracy} */
function summarizeAttempts(attempts, studentId) {
  const seen = new Set();
  let correctAnswers = 0;
  let evaluatedAnswers = 0;
  for (const attempt of attempts) {
    if (attempt.studentId !== studentId || attempt.status !== 'finalized' || seen.has(attempt.id)) continue;

    const { id, correctAnswers: correct, evaluatedAnswers: evaluated } = attempt;
    if (!isNonBlank(id) || !Number.isSafeInteger(correct) || !Number.isSafeInteger(evaluated) ||
        correct < 0 || correct > evaluated) {
      throw new ProfileError('ASSESSMENTS_ERROR');
    }
    seen.add(id);
    correctAnswers += correct;
    evaluatedAnswers += evaluated;
  }
  if (!Number.isSafeInteger(evaluatedAnswers)) throw new ProfileError('ASSESSMENTS_ERROR');
  if (evaluatedAnswers === 0) {
    return { status: 'empty', correctAnswers, evaluatedAnswers, percentage: null, message: 'Sin respuestas.' };
  }
  return {
    status: 'available',
    correctAnswers,
    evaluatedAnswers,
    percentage: Math.round(100 * correctAnswers / evaluatedAnswers),
    message: null,
  };
}

/** Crea el servicio de Perfil con la misma instancia de Cursos que usan Inicio y Lección. @param {ProfileDependencies} dependencies */
export function createProfileService({ courses, profileStore, identity, assessments, certificates, tutor }) {
  const canDeleteTutorHistory = typeof tutor?.deleteHistory === 'function';

  /** @template T @param {() => Promise<T>} operation @returns {Promise<T>} */
  async function useProfileStore(operation) {
    try {
      return await operation();
    } catch {
      throw new ProfileError('STORAGE_ERROR');
    }
  }

  /** @param {string} studentId */
  async function readIdentity(studentId) {
    if (!identity) {
      const settings = await useProfileStore(() => profileStore.read(studentId));
      return localIdentity(studentId, settings.localDisplayName);
    }
    try {
      const account = await identity.getIdentity(studentId);
      if (account?.studentId !== studentId || !isNonBlank(account.displayName)) throw new ProfileError('IDENTITY_ERROR');
      const view = visibleIdentity(studentId, account.displayName, 'session');
      if (isDate(account.joinedAt)) view.joinedAt = account.joinedAt;
      return view;
    } catch {
      throw new ProfileError('IDENTITY_ERROR');
    }
  }

  /** @param {string} studentId @returns {Promise<Accuracy>} */
  async function readAccuracy(studentId) {
    const unknown = { correctAnswers: null, evaluatedAnswers: null, percentage: null };
    if (!assessments) return { ...unknown, status: 'unavailable', message: 'Resultados aún no disponibles.' };
    try {
      const attempts = await assessments.listAttempts(studentId);
      if (!Array.isArray(attempts)) throw new ProfileError('ASSESSMENTS_ERROR');
      return summarizeAttempts(attempts, studentId);
    } catch {
      return { ...unknown, status: 'error', code: 'ASSESSMENTS_ERROR', message: errorMessages.ASSESSMENTS_ERROR };
    }
  }

  /** @param {string} studentId @param {string|null} name */
  async function saveDisplayName(studentId, name) {
    if (identity) throw new ProfileError('DISPLAY_NAME_READ_ONLY');
    const settings = await useProfileStore(() => profileStore.update(studentId, (current) =>
      name === current.localDisplayName ? current : { ...current, localDisplayName: name }));
    return localIdentity(studentId, settings.localDisplayName);
  }

  /** @param {string} studentId @param {DeletionScope} scope @returns {Promise<DeletionResult>} */
  async function deleteScope(studentId, scope) {
    if (scope === 'profile') {
      try {
        const removed = await useProfileStore(() => profileStore.remove(studentId));
        return removed
          ? { scope, status: 'deleted', message: 'Se han borrado los ajustes de Perfil.' }
          : { scope, status: 'empty', message: 'No había ajustes locales de Perfil que borrar.' };
      } catch {
        return { scope, status: 'error', code: 'STORAGE_ERROR',
          message: 'No se ha podido confirmar el borrado de los ajustes de Perfil. Inténtalo de nuevo.' };
      }
    }
    if (typeof tutor?.deleteHistory !== 'function') {
      return { scope, status: 'unavailable', message: 'El borrado del historial de Tutor no está disponible.' };
    }
    try {
      const status = await tutor.deleteHistory(studentId);
      if (status === 'deleted') return { scope, status, message: 'Se ha borrado el historial del tutor.' };
      if (status === 'empty') return { scope, status, message: 'No había historial del tutor que borrar.' };
      throw new ProfileError('TUTOR_DELETE_ERROR');
    } catch {
      return { scope, status: 'error', code: 'TUTOR_DELETE_ERROR', message: errorMessages.TUTOR_DELETE_ERROR };
    }
  }

  return {
    /** @param {string} studentId @returns {Promise<Profile>} */
    async getProfile(studentId) {
      validateStudent(studentId);
      const [visible, { active, completed }, accuracy] = await Promise.all([
        readIdentity(studentId),
        courses.listMyCourses(studentId),
        readAccuracy(studentId),
      ]);
      const enrollments = new Map();
      for (const enrollment of [...active, ...completed]) enrollments.set(enrollment.courseId, enrollment);
      let completedLessons = 0;
      for (const enrollment of enrollments.values()) completedLessons += enrollment.completedLessons;

      return {
        identity: visible,
        summary: { courses: enrollments.size, completedLessons, accuracy },
        sections: [
          { id: 'certificates', title: 'Certificados', available: Boolean(certificates) },
          { id: 'privacy', title: 'Mis datos y privacidad', subtitle: 'Qué recibe el tutor y cómo borrarlo', available: true },
          { id: 'notifications', title: 'Notificaciones', available: true },
          { id: 'account', title: 'Ajustes de la cuenta', available: true },
        ],
      };
    },

    /** @param {string} studentId @returns {Promise<CertificateDetail>} */
    async getCertificates(studentId) {
      validateStudent(studentId);
      if (!certificates) return { status: 'unavailable', items: [], message: noCertificates };
      try {
        const issued = await certificates.listIssuedCertificates(studentId);
        const items = issued.filter((certificate) => certificate.studentId === studentId).map((certificate) => {
          const { id, title, issuedAt } = certificate;
          if (!isNonBlank(id) || !isNonBlank(title)) throw new ProfileError('CERTIFICATES_ERROR');
          return isDate(issuedAt) ? { id, title, issuedAt } : { id, title };
        });
        return items.length > 0
          ? { status: 'available', items, message: null }
          : { status: 'empty', items, message: noCertificates };
      } catch (error) {
        if (error?.code === 'CERTIFICATES_UNAVAILABLE') return { status: 'unavailable', items: [], message: error.message };
        return { status: 'error', items: [], code: 'CERTIFICATES_ERROR', message: errorMessages.CERTIFICATES_ERROR };
      }
    },

    /** @param {string} studentId */
    async getPrivacy(studentId) {
      validateStudent(studentId);
      return privacyDetails({ courses, profileStore, identity, assessments, certificates, tutor }, canDeleteTutorHistory);
    },

    /**
     * @param {string} studentId
     * @param {DeletionScope[]} scopes Alcances confirmados por el alumno.
     * @returns {Promise<DeletionOutcome>}
     */
    async deletePrivacyData(studentId, scopes) {
      validateStudent(studentId);
      const requested = Array.isArray(scopes) ? [...new Set(scopes)] : [];
      if (requested.length === 0 || requested.some((scope) => scope !== 'profile' && scope !== 'tutor')) {
        throw new ProfileError('INVALID_DELETE_SCOPE');
      }
      const results = await Promise.all(requested.map((scope) => deleteScope(studentId, scope)));
      const succeeded = results.filter(({ status }) => status === 'deleted' || status === 'empty').length;
      if (succeeded === results.length) return { status: 'success', results };
      if (succeeded > 0) return { status: 'partial', results };
      return { status: results.some(({ status }) => status === 'error') ? 'error' : 'unavailable', results };
    },

    /** @param {string} studentId */
    async getNotifications(studentId) {
      validateStudent(studentId);
      return notificationsView(await useProfileStore(() => profileStore.read(studentId)));
    },

    /** @param {string} studentId @param {boolean} enabled */
    async setNotifications(studentId, enabled) {
      validateStudent(studentId);
      if (typeof enabled !== 'boolean') throw new ProfileError('INVALID_NOTIFICATION_PREFERENCE');
      const settings = await useProfileStore(() => profileStore.update(studentId, (current) =>
        enabled === current.notificationsEnabled ? current : { ...current, notificationsEnabled: enabled }));
      return notificationsView(settings);
    },

    /** @param {string} studentId */
    async getAccountSettings(studentId) {
      validateStudent(studentId);
      return {
        identity: await readIdentity(studentId),
        canEditDisplayName: !identity,
        accountMessage: identity
          ? 'El proveedor de identidad gestiona el acceso, las credenciales y la cuenta del centro.'
          : 'La gestión de la cuenta del centro aún no está disponible.',
      };
    },

    /** @param {string} studentId @param {string} name */
    async setDisplayName(studentId, name) {
      validateStudent(studentId);
      if (!isNonBlank(name)) throw new ProfileError('INVALID_DISPLAY_NAME');
      return saveDisplayName(studentId, name.trim());
    },

    /** @param {string} studentId */
    async resetDisplayName(studentId) {
      validateStudent(studentId);
      return saveDisplayName(studentId, null);
    },
  };
}
