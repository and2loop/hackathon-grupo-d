import { Pantalla } from '../../componentes/Pantalla.js';
import { Pendiente } from '../../componentes/Estados.js';

/** Perfil. Pantalla pendiente: la hace su hilo de User-interface. */
export default function Perfil() {
  return (
    <Pantalla titulo="Perfil">
      <Pendiente nombre="Perfil" />
    </Pantalla>
  );
}
