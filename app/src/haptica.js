import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/**
 * Vibración suave al tocar (háptica). En el navegador no hace nada y, si el móvil no la
 * tiene, falla en silencio: nunca debe romper una pulsación.
 *
 * - `toque`: botones, tarjetas y chips.
 * - `seleccion`: cambiar de pestaña o de segmento.
 * - `exito`: respuesta correcta, test aprobado.
 * - `error`: respuesta incorrecta.
 * - `aviso`: chocar con un límite (no se puede adelantar el vídeo).
 *
 * @param {'toque'|'seleccion'|'exito'|'error'|'aviso'} [tipo]
 */
export function vibrar(tipo = 'toque') {
  if (Platform.OS === 'web') return;
  let promesa;
  try {
    if (tipo === 'seleccion') promesa = Haptics.selectionAsync();
    else if (tipo === 'exito') promesa = Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else if (tipo === 'error') promesa = Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    else if (tipo === 'aviso') promesa = Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    else promesa = Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    return;
  }
  promesa?.catch?.(() => {});
}
