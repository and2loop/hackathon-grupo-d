import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Boton } from '../../componentes/Boton.js';
import { Cargando, ErrorConReintento } from '../../componentes/Estados.js';
import { Icono } from '../../componentes/Icono.js';
import { Aviso, Tarjeta } from '../../componentes/leccion/Piezas.js';
import { Fila, Grupo } from '../../componentes/Lista.js';
import { Pantalla } from '../../componentes/Pantalla.js';
import { Etiqueta } from '../../componentes/Piezas.js';
import { BarraProgreso, TarjetaPregunta } from '../../componentes/test/TarjetaPregunta.js';
import { useCarga } from '../../componentes/useCarga.js';
import { COURSE_ID, findLesson } from '../../catalogo.js';
import { abrirDestino } from '../../navegacion.js';
import { useSesion } from '../../sesion.js';
import { colores, letra, medidas, sombras } from '../../tema.js';

/** Respuestas de `getAttempt` → mapa por pregunta. */
function porPregunta(answers) {
  return new Map(answers.map((respuesta) => [respuesta.questionId, respuesta]));
}

/**
 * Test de la lección (mockup 4, layout «Tarjeta»): 8 preguntas, corrección al momento, «Ver MM:SS» al tramo
 * que explica el fallo y resultado (se aprueba con 6). Contrato: src/test/README.md.
 */
export default function Test() {
  const params = useLocalSearchParams();
  const lessonId = String(params.lessonId);
  const entry = params.entry === 'before_video' ? 'before_video' : 'after_video';
  const { servicios, studentId } = useSesion();
  const router = useRouter();
  const ids = useMemo(() => ({ courseId: COURSE_ID, lessonId }), [lessonId]);
  const leccion = findLesson(lessonId);

  // Cada vuelta de `recargar` es un intento nuevo (otras variantes de cada clave).
  const { datos: sesionTest, error, cargando, recargar } = useCarga(
    () => servicios.test.startAttempt(studentId, ids, entry),
    [lessonId, entry],
  );

  const [respuestas, setRespuestas] = useState(() => new Map());
  const [indice, setIndice] = useState(0);
  const [ocupado, setOcupado] = useState(null);
  const [errorAccion, setErrorAccion] = useState(null);
  const [resultado, setResultado] = useState(null);

  // Intento nuevo: se empieza de cero.
  useEffect(() => {
    setRespuestas(new Map());
    setIndice(0);
    setResultado(null);
    setErrorAccion(null);
  }, [sesionTest]);

  // Al volver del vídeo, se reponen las respuestas con el mismo intento.
  const sesionActual = useRef(null);
  sesionActual.current = sesionTest;
  useFocusEffect(useCallback(() => {
    const sesion = sesionActual.current;
    if (!sesion) return;
    servicios.test.getAttempt(studentId, sesion)
      .then(({ answers }) => { if (sesionActual.current === sesion) setRespuestas(porPregunta(answers)); })
      .catch(() => {});
  }, [servicios, studentId]));

  const elegir = useCallback(async (pregunta, opcion) => {
    setOcupado('responder');
    setErrorAccion(null);
    try {
      const correccion = await servicios.test.answerQuestion(studentId, sesionTest, pregunta.id, opcion);
      setRespuestas((previas) => new Map(previas).set(pregunta.id, correccion));
    } catch (e) {
      setErrorAccion(e);
    } finally {
      setOcupado(null);
    }
  }, [servicios, studentId, sesionTest]);

  const repasar = useCallback(async (questionId) => {
    setOcupado(`ver-${questionId}`);
    setErrorAccion(null);
    try {
      const destino = await servicios.test.reviewQuestion(studentId, sesionTest, questionId);
      abrirDestino(router, destino);
    } catch (e) {
      setErrorAccion(e);
    } finally {
      setOcupado(null);
    }
  }, [servicios, studentId, sesionTest, router]);

  const terminar = useCallback(async () => {
    setOcupado('terminar');
    setErrorAccion(null);
    try {
      setResultado(await servicios.test.submitAttempt(studentId, sesionTest));
    } catch (e) {
      setErrorAccion(e);
    } finally {
      setOcupado(null);
    }
  }, [servicios, studentId, sesionTest]);

  const verVideo = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/leccion/[lessonId]', params: { lessonId } });
  }, [router, lessonId]);

  if (!servicios) return null;
  const subtitulo = leccion ? `${leccion.id} ${leccion.title}` : lessonId;
  if (cargando) return <Cargando texto="Preparando el test…" />;
  if (error) {
    return (
      <Pantalla titulo="Test de la lección" subtitulo={subtitulo}>
        <ErrorConReintento error={error} onReintentar={recargar} />
      </Pantalla>
    );
  }
  if (!sesionTest) {
    return (
      <Pantalla titulo="Test de la lección" subtitulo={subtitulo}>
        <Tarjeta
          titulo="Test no disponible"
          texto="Esta lección no tiene test."
          boton="Ver el vídeo"
          iconoBoton="play"
          onPress={verVideo}
        />
      </Pantalla>
    );
  }

  const { questions } = sesionTest;
  const total = questions.length;

  if (resultado) {
    const { attempt, passed, progress } = resultado;
    const fallos = questions.filter((q) => respuestas.get(q.id)?.correct === false);
    const siguiente = progress?.nextTarget ? findLesson(progress.nextTarget.lessonId) : null;
    return (
      <Pantalla titulo={passed ? '¡Aprobado!' : 'Casi'} subtitulo={subtitulo}>
        <View style={[estilos.nota, sombras.tarjeta, passed && estilos.notaAprobado]}>
          <View style={[estilos.notaIcono, passed ? estilos.notaIconoBien : estilos.notaIconoCasi]}>
            <Icono
              nombre={passed ? 'trophy' : 'target'}
              tamano={26}
              color={passed ? colores.sobrePrimario : colores.texto}
              grosor={2}
            />
          </View>
          <Text style={estilos.notaNumero}>{attempt.correctAnswers} de {attempt.evaluatedAnswers}</Text>
          <Text style={estilos.notaTexto}>
            {passed
              ? entry === 'before_video'
                ? 'Ya lo sabías: la lección cuenta como hecha sin ver el vídeo.'
                : 'Lección completada.'
              : 'Hacen falta 6 aciertos para aprobar. Repasa los fallos y vuelve a intentarlo.'}
          </Text>
        </View>

        {errorAccion ? <Aviso tono="error" texto={errorAccion.message ?? 'Algo ha fallado.'} /> : null}

        {passed ? (
          siguiente ? (
            <Tarjeta
              titulo="Siguiente lección"
              texto={`${siguiente.id} ${siguiente.title}`}
              boton={`Empezar la ${siguiente.id}`}
              iconoBoton="play"
              onPress={() => router.replace({ pathname: '/leccion/[lessonId]', params: { lessonId: siguiente.id } })}
            />
          ) : (
            <Tarjeta
              titulo="Curso terminado"
              texto="Has completado todas las lecciones del curso."
              boton="Volver a Inicio"
              iconoBoton="home"
              onPress={() => router.replace('/')}
            />
          )
        ) : (
          <View style={{ gap: 10 }}>
            <Boton titulo="Repetir el test" icono="refresh" onPress={recargar} />
            <Boton titulo="Ver el vídeo" icono="play" variante="secundario" onPress={verVideo} />
          </View>
        )}

        {fallos.length > 0 ? (
          <Grupo titulo="Para repasar">
            {fallos.map((q, i) => {
              const etiqueta = respuestas.get(q.id)?.reviewLabel;
              return (
                <Fila
                  key={q.id}
                  titulo={q.prompt}
                  derecha={etiqueta ? <Etiqueta texto={etiqueta} tono="verde" icono="play" /> : undefined}
                  onPress={etiqueta ? () => repasar(q.id) : undefined}
                  ultima={i === fallos.length - 1}
                />
              );
            })}
          </Grupo>
        ) : null}
      </Pantalla>
    );
  }

  const pregunta = questions[Math.min(indice, total - 1)];
  const correccion = respuestas.get(pregunta.id) ?? null;
  const esUltima = indice >= total - 1;
  const pendientes = questions.filter((q) => !respuestas.has(q.id)).length;
  const verFallo = correccion && !correccion.correct && correccion.reviewLabel;

  return (
    <Pantalla titulo="Test de la lección" subtitulo={subtitulo}>
      <BarraProgreso hechas={respuestas.size} total={total} />

      {correccion && !correccion.correct ? (
        <Aviso tono="error" texto={`Incorrecta. ${correccion.explanation}`} />
      ) : null}
      {correccion?.correct ? <Aviso texto={`Correcta. ${correccion.explanation}`} /> : null}
      {errorAccion ? <Aviso tono="error" texto={errorAccion.message ?? 'Algo ha fallado.'} /> : null}

      <TarjetaPregunta
        numero={indice + 1}
        total={total}
        pregunta={pregunta}
        correccion={correccion}
        onElegir={(opcion) => elegir(pregunta, opcion)}
        ocupado={ocupado !== null}
      />

      <View style={estilos.pie}>
        {verFallo ? (
          <View style={{ flex: 1 }}>
            <Boton
              titulo={correccion.reviewLabel}
              icono="play"
              variante="secundario"
              compacto
              onPress={() => repasar(pregunta.id)}
              cargando={ocupado === `ver-${pregunta.id}`}
            />
          </View>
        ) : indice > 0 ? (
          <View style={{ flex: 1 }}>
            <Boton titulo="Anterior" icono="back" variante="secundario" compacto onPress={() => setIndice((n) => n - 1)} />
          </View>
        ) : null}
        <View style={{ flex: verFallo ? 1 : 2 }}>
          {esUltima ? (
            <Boton
              titulo={pendientes > 0 ? `Faltan ${pendientes}` : 'Terminar el test'}
              icono={pendientes > 0 ? undefined : 'check'}
              onPress={pendientes > 0 ? () => setIndice(questions.findIndex((q) => !respuestas.has(q.id))) : terminar}
              desactivado={!correccion}
              cargando={ocupado === 'terminar'}
            />
          ) : (
            <Boton titulo="Siguiente" icono="arrowRight" onPress={() => setIndice((n) => n + 1)} desactivado={!correccion} />
          )}
        </View>
      </View>

      {verFallo && indice > 0 ? (
        <Boton titulo="Pregunta anterior" variante="texto" compacto onPress={() => setIndice((n) => n - 1)} />
      ) : null}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  nota: { backgroundColor: colores.superficie, borderRadius: medidas.radio, padding: 22, gap: 8, alignItems: 'center' },
  notaAprobado: { borderWidth: 1.5, borderColor: colores.primario },
  notaIcono: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  notaIconoBien: { backgroundColor: colores.primario },
  notaIconoCasi: { backgroundColor: colores.fondo },
  notaNumero: { fontSize: 40, fontWeight: '800', color: colores.texto, fontVariant: ['tabular-nums'] },
  notaTexto: { ...letra.cuerpo, color: colores.textoSuave, textAlign: 'center', lineHeight: 21 },
  pie: { flexDirection: 'row', gap: 10 },
});
