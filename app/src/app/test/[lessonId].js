import { Pantalla } from '../../componentes/Pantalla.js';
import { Pendiente } from '../../componentes/Estados.js';

/** Test de la lección. Pantalla pendiente: la hace su hilo de User-interface. */
export default function Test() {
  return (
    <Pantalla titulo="Test de la lección">
      <Pendiente nombre="Test de la lección" />
    </Pantalla>
  );
}
