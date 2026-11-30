import { Pantalla } from '../componentes/Pantalla.js';
import { Pendiente } from '../componentes/Estados.js';

/** Shorts. Pantalla pendiente: la hace su hilo de User-interface. */
export default function Shorts() {
  return (
    <Pantalla titulo="Shorts">
      <Pendiente nombre="Shorts" />
    </Pantalla>
  );
}
