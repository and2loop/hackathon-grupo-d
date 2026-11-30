import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { COURSE_ID } from '../../catalogo.js';
import { useSesion } from '../../sesion.js';
import { colores, medidas } from '../../tema.js';
import { Cargando, ErrorConReintento } from '../Estados.js';
import { useCarga } from '../useCarga.js';
import { Generador } from './Generador.js';
import { Historial } from './Historial.js';
import { TestDeRepaso } from './TestDeRepaso.js';

/**
 * Parte «Tests» de Repaso: el generador, el test en curso y los tests anteriores.
 * El test en curso vive en este estado, así que al volver del vídeo sigue donde estaba.
 */
export function TestsDeRepaso() {
  const { servicios, studentId } = useSesion();
  const desplazable = useRef(null);
  const [sesionTest, setSesionTest] = useState(null);
  const [generando, setGenerando] = useState(false);
  const [errorGenerar, setErrorGenerar] = useState(null);

  const lecciones = useCarga(() => servicios.repaso.listLessons(studentId), [studentId]);
  const historial = useCarga(() => servicios.repaso.history(studentId), [studentId]);

  async function generar({ lessonIds, count }) {
    setGenerando(true);
    setErrorGenerar(null);
    try {
      const nueva = await servicios.repaso.startReview(studentId, { courseId: COURSE_ID, lessonIds, count });
      setSesionTest(nueva);
      desplazable.current?.scrollTo({ y: 0, animated: false });
    } catch (error) {
      setErrorGenerar(error);
    } finally {
      setGenerando(false);
    }
  }

  function salir() {
    setSesionTest(null);
    desplazable.current?.scrollTo({ y: 0, animated: false });
  }

  return (
    <ScrollView ref={desplazable} contentContainerStyle={estilos.contenido} keyboardShouldPersistTaps="handled">
      {sesionTest ? (
        <TestDeRepaso
          key={sesionTest.questions.map((p) => p.id).join()}
          sesionTest={sesionTest}
          onSalir={salir}
          onGuardado={historial.recargar}
        />
      ) : null}
      {/* El generador sigue montado durante el test: al acabar, conserva las lecciones elegidas. */}
      <View style={[{ gap: 12 }, sesionTest && { display: 'none' }]}>
        {lecciones.cargando ? <Cargando /> : null}
        {lecciones.error ? <ErrorConReintento error={lecciones.error} onReintentar={lecciones.recargar} /> : null}
        {lecciones.datos ? (
          <Generador lecciones={lecciones.datos} onGenerar={generar} generando={generando} error={errorGenerar} />
        ) : null}

        <Text style={estilos.seccion}>TESTS ANTERIORES</Text>
        {historial.cargando && !historial.datos ? <Cargando texto="Cargando tus tests…" /> : null}
        {historial.error ? <ErrorConReintento error={historial.error} onReintentar={historial.recargar} /> : null}
        {historial.datos ? <Historial intentos={historial.datos} /> : null}
      </View>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  contenido: { padding: medidas.hueco, paddingTop: 4, gap: 12, paddingBottom: 32 },
  seccion: { fontSize: 13, color: colores.textoSuave, marginLeft: 16, marginTop: 8 },
});
