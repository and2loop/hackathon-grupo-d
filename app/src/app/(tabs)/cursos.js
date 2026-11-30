import { Pantalla } from '../../componentes/Pantalla.js';
import { Pendiente } from '../../componentes/Estados.js';

/** Cursos. Pantalla pendiente: la hace su hilo de User-interface. */
export default function Cursos() {
  return (
    <Pantalla titulo="Cursos">
      <Pendiente nombre="Cursos" />
    </Pantalla>
  );
}
