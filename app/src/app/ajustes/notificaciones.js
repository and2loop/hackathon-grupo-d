import { useState } from 'react';
import { Cargando, ErrorConReintento } from '../../componentes/Estados.js';
import { Grupo } from '../../componentes/Lista.js';
import { FilaInterruptor, Nota } from '../../componentes/perfil/Piezas.js';
import { Subpantalla } from '../../componentes/perfil/Subpantalla.js';
import { useCarga } from '../../componentes/useCarga.js';
import { useSesion } from '../../sesion.js';

/**
 * Preferencia de avisos. Solo se guarda: la app aún no envía avisos, y la pantalla lo dice
 * para no prometer nada.
 */
export default function Notificaciones() {
  const { servicios, studentId } = useSesion();
  const { datos, error, cargando, recargar } = useCarga(
    () => servicios.profile.getNotifications(studentId),
    [studentId],
  );
  const [guardado, setGuardado] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [fallo, setFallo] = useState(null);
  /** Lo último que confirmó el servicio: lo guardado aquí o, si aún no, lo leído. */
  const ajuste = guardado ?? datos;

  if (cargando && !ajuste) return <Subpantalla titulo="Notificaciones"><Cargando /></Subpantalla>;
  if (error && !ajuste) {
    return <Subpantalla titulo="Notificaciones"><ErrorConReintento error={error} onReintentar={recargar} /></Subpantalla>;
  }

  async function cambiar(activar) {
    setGuardando(true);
    setFallo(null);
    try {
      setGuardado(await servicios.profile.setNotifications(studentId, activar));
    } catch (problema) {
      setFallo(problema.message ?? 'No se ha podido guardar. Inténtalo de nuevo.');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Subpantalla titulo="Notificaciones">
      <Grupo>
        <FilaInterruptor
          icono="bell"
          tono="secundario"
          titulo="Quiero recibir avisos"
          detalle={ajuste.enabled ? 'Activados' : 'Desactivados'}
          valor={ajuste.enabled}
          onCambio={cambiar}
          desactivado={guardando}
        />
      </Grupo>
      {fallo ? <Nota tono="error">{fallo}</Nota> : null}
      <Nota>
        La app aún no envía avisos: de momento solo guardamos lo que eliges, para cuando estén listos.
      </Nota>
    </Subpantalla>
  );
}
