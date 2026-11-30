import { Pantalla } from '../../componentes/Pantalla.js';
import { Pendiente } from '../../componentes/Estados.js';

/** Inicio. Pantalla pendiente: la hace su hilo de User-interface. */
export default function Inicio() {
  return (
    <Pantalla titulo="Inicio">
      <Pendiente nombre="Inicio" />
    </Pantalla>
  );
}
