import { Pantalla } from '../../componentes/Pantalla.js';
import { Pendiente } from '../../componentes/Estados.js';

/** Lección. Pantalla pendiente: la hace su hilo de User-interface. */
export default function Leccion() {
  return (
    <Pantalla titulo="Lección">
      <Pendiente nombre="Lección" />
    </Pantalla>
  );
}
