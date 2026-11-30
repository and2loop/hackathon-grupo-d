const errores = {
  INVALID_BODY: [400, 'El cuerpo debe ser un objeto JSON válido.'],
  CERTIFICATE_NAME_REQUIRED: [400, 'Para emitir el certificado, pide a 480 Academy que compruebe tu nombre y apellidos.'],
  INVALID_ACCOUNT: [400, 'Introduce los datos de la cuenta.'],
  INVALID_PROGRESS: [400, 'El registro de progreso tiene un formato inválido.'],
  INVALID_PROFILE: [400, 'Los ajustes de Perfil tienen un formato inválido.'],
  INVALID_ATTEMPT: [400, 'El tipo, la lección, la entrada o las claves del intento no son válidos.'],
  INVALID_ATTEMPT_ANSWER: [400, 'Envía preguntas del catálogo sin repetir y una opción válida para cada una.'],
  INVALID_TUTOR_QUESTION: [400, 'La pregunta del tutor está vacía o es demasiado larga.'],
  INVALID_TUTOR_CONTEXT: [400, 'La lección, los mensajes o su orden no son válidos.'],
  INVALID_EVENTS: [400, 'Envía un lote válido de hasta 50 eventos anónimos.'],
  INVALID_DATE: [400, 'Indica una fecha válida con el formato AAAA-MM-DD.'],
  INVALID_CREDENTIALS: [401, 'El usuario o la contraseña son incorrectos.'],
  UNAUTHORIZED: [401, 'Vuelve a entrar con tu cuenta para continuar.'],
  COMPANY_ACCESS_REQUIRED: [403, 'Esta cuenta no tiene permiso para verificar certificados.'],
  PANEL_LOCAL_ONLY: [403, 'Abre el panel desde el ordenador que ejecuta la API.'],
  NOT_FOUND: [404, 'No se ha encontrado la ruta solicitada.'],
  CERTIFICATE_NOT_AVAILABLE: [404, 'Certificado no disponible'],
  COURSE_NOT_FOUND: [404, 'No se ha encontrado el curso.'],
  LESSON_NOT_FOUND: [404, 'No se ha encontrado la lección.'],
  METHOD_NOT_ALLOWED: [405, 'El método no está disponible para esta ruta.'],
  COURSE_INCOMPLETE: [409, 'Quedan lecciones por acreditar.'],
  CERTIFICATE_ALREADY_REPLACED: [409, 'El certificado ya se ha sustituido.'],
  USER_EXISTS: [409, 'Ya existe una cuenta con ese usuario.'],
  STALE_RECORD: [412, 'El registro cambió desde la última lectura.'],
  BODY_TOO_LARGE: [413, 'La solicitud supera el tamaño permitido.'],
  COMPANY_RATE_LIMIT: [429, 'Has alcanzado el límite temporal de consultas. Inténtalo más tarde.'],
  TUTOR_LIMIT: [429, 'Has llegado al límite de preguntas al tutor de hoy. Vuelve mañana.'],
  INTERNAL_ERROR: [500, 'No se ha podido completar la solicitud.'],
  MODEL_ERROR: [500, 'El modelo no ha podido responder. Inténtalo de nuevo.'],
  CERTIFICATE_SIGNING_UNAVAILABLE: [503, 'La firma de certificados no está disponible.'],
  MODEL_NOT_DEFINED: [503, 'El modelo de IA no está configurado en la API.'],
};

export class ApiError extends Error {
  /** @param {keyof typeof errores} code @param {Record<string, unknown>} [details] */
  constructor(code, details) {
    const [status, message] = errores[code];
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}
