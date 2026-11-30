/** @typedef {{ storage: string, recipients: string[] }} ProviderPrivacy */
/** @typedef {{ privacy?: ProviderPrivacy }} ProviderWithPrivacy */

export const asyncStoragePrivacy = {
  storage: 'En el dispositivo, en AsyncStorage.',
  recipients: ['Aplicación en este dispositivo'],
};

export const academyApiPrivacy = {
  storage: 'En SQLite de la API de 480 Academy.',
  recipients: ['API de 480 Academy'],
};
