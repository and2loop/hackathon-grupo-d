import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Boton } from '../../componentes/Boton.js';
import { Cargando, ErrorConReintento } from '../../componentes/Estados.js';
import { Pantalla } from '../../componentes/Pantalla.js';
import { CuadriculaCursos } from '../../componentes/cursos/TarjetaCurso.js';
import { useCargaAlVolver } from '../../componentes/cursos/useCargaAlVolver.js';
import { useSesion } from '../../sesion.js';
import { colores, medidas } from '../../tema.js';

/** Mis cursos, layout 2 «Cuadrícula»: una tarjeta por curso con su anillo de avance. */
export default function Cursos() {
  const router = useRouter();
  const { servicios, studentId } = useSesion();
  const { datos, error, cargando, recargar } = useCargaAlVolver(
    () => servicios.courses.listMyCourses(studentId),
    [studentId],
  );
  const [verTerminados, setVerTerminados] = useState(false);

  const abrir = (courseId) => router.push({ pathname: '/curso/[courseId]', params: { courseId } });

  if (!datos) {
    return (
      <Pantalla titulo="Mis cursos">
        {cargando ? <Cargando /> : <ErrorConReintento error={error} onReintentar={recargar} />}
      </Pantalla>
    );
  }

  const { active, completed } = datos;

  return (
    <Pantalla titulo="Mis cursos">
      {active.length > 0 ? (
        <CuadriculaCursos cursos={active} onAbrir={abrir} />
      ) : (
        <View style={estilos.vacio}>
          <Text style={estilos.vacioTexto}>
            {completed.length > 0
              ? 'No tienes cursos en marcha. Elige otro en Inicio.'
              : 'Todavía no tienes cursos. Elige uno en Inicio.'}
          </Text>
          <Boton titulo="Ir a Inicio" onPress={() => router.navigate('/')} />
        </View>
      )}

      <View style={estilos.terminados}>
        <Boton
          titulo={`${verTerminados ? 'Ocultar' : 'Ver'} cursos terminados (${completed.length})`}
          variante="secundario"
          desactivado={completed.length === 0}
          onPress={() => setVerTerminados((visible) => !visible)}
        />
      </View>
      {verTerminados && completed.length > 0 ? (
        <CuadriculaCursos cursos={completed} onAbrir={abrir} />
      ) : null}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  vacio: { backgroundColor: colores.superficie, borderRadius: medidas.radio, padding: 16, gap: 12 },
  vacioTexto: { fontSize: 15, color: colores.texto },
  terminados: { marginTop: 4 },
});
