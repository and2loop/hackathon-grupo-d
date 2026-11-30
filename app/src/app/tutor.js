import { Pantalla } from '../componentes/Pantalla.js';
import { Pendiente } from '../componentes/Estados.js';

/** Tutor digital. Pantalla pendiente: la hace su hilo de User-interface. */
export default function Tutor() {
  return (
    <Pantalla titulo="Tutor digital">
      <Pendiente nombre="Tutor digital" />
    </Pantalla>
  );
}
