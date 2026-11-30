import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Boton } from '../../componentes/Boton.js';
import { Cargando, ErrorConReintento } from '../../componentes/Estados.js';
import { Baldosa } from '../../componentes/Lista.js';
import { Pantalla } from '../../componentes/Pantalla.js';
import { Tarjeta } from '../../componentes/Piezas.js';
import { CuadriculaCursos } from '../../componentes/cursos/TarjetaCurso.js';
import { useCargaAlVolver } from '../../componentes/cursos/useCargaAlVolver.js';
import { animarLayout } from '../../componentes/movimiento.js';
import { useSesion } from '../../sesion.js';
import { colores } from '../../tema.js';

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
      <Pantalla titulo="Mis cursos" onRefrescar={recargar} cargando={cargando}>
        {cargando ? <Cargando forma="cursos" /> : <ErrorConReintento error={error} onReintentar={recargar} />}
      </Pantalla>
    );
  }

  const { active, completed } = datos;

  return (
    <Pantalla titulo="Mis cursos" onRefrescar={recargar} cargando={cargando}>
      {active.length > 0 ? (
        <CuadriculaCursos cursos={active} onAbrir={abrir} />
      ) : (
        <Tarjeta estilo={estilos.vacio}>
          <View style={estilos.vacioFila}>
            <Baldosa icono="book" tono="suave" tamano={44} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={estilos.vacioTitulo}>Sin cursos en marcha</Text>
              <Text style={estilos.vacioTexto}>
                {completed.length > 0
                  ? 'Has acabado tus cursos activos. Elige otro en Inicio.'
                  : 'Todavía no tienes cursos. Elige uno en Inicio para empezar.'}
              </Text>
            </View>
          </View>
          <Boton titulo="Ir a Inicio" icono="home" onPress={() => router.navigate('/')} />
        </Tarjeta>
      )}

      {/* Sin cursos terminados no se enseña el botón: uno desactivado con «(0)» solo distrae. */}
      {completed.length > 0 ? (
        <View style={estilos.terminados}>
          <Boton
            titulo={`${verTerminados ? 'Ocultar' : 'Ver'} cursos terminados (${completed.length})`}
            icono="trophy"
            variante="secundario"
            onPress={() => { animarLayout(); setVerTerminados((visible) => !visible); }}
          />
        </View>
      ) : null}
      {verTerminados && completed.length > 0 ? (
        <CuadriculaCursos cursos={completed} onAbrir={abrir} />
      ) : null}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  vacio: { gap: 14 },
  vacioFila: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  vacioTitulo: { fontSize: 17, fontWeight: '700', color: colores.texto },
  vacioTexto: { fontSize: 14, color: colores.textoSuave, lineHeight: 20 },
  terminados: { marginTop: 4 },
});
