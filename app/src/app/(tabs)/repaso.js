import { Pantalla } from '../../componentes/Pantalla.js';
import { Pendiente } from '../../componentes/Estados.js';

/** Repaso. Pantalla pendiente: la hace su hilo de User-interface. */
export default function Repaso() {
  return (
    <Pantalla titulo="Repaso">
      <Pendiente nombre="Repaso" />
    </Pantalla>
  );
}
