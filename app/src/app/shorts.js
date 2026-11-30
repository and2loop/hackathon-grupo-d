import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COURSE_ID, findShort } from '../catalogo.js';
import { ErrorConReintento } from '../componentes/Estados.js';
import { TarjetaShort } from '../componentes/shorts/TarjetaShort.js';
import { useCarga } from '../componentes/useCarga.js';
import { abrirDestino, irATutor } from '../navegacion.js';
import { useSesion } from '../sesion.js';
import { colores, medidas } from '../tema.js';

/** Espera tras parar en una tarjeta antes de guardarla: no guarda cada clip por el que se pasa de largo. */
const ESPERA_GUARDADO_MS = 600;
/** Una tarjeta es la visible cuando se ve al menos este porcentaje. */
const VISIBILIDAD = { itemVisiblePercentThreshold: 60 };

/**
 * Shorts: feed vertical de clips que se pasa deslizando (mockup Shorts 1 · Texto arriba).
 * Con `lessonId`, los clips de esa lección; sin él, los 51 del curso. Contrato: src/shorts/README.md.
 */
export default function Shorts() {
  const parametros = useLocalSearchParams();
  const lessonId = typeof parametros.lessonId === 'string' && parametros.lessonId ? parametros.lessonId : undefined;
  const { servicios, studentId } = useSesion();
  const router = useRouter();
  const margenes = useSafeAreaInsets();

  const { datos: feed, error, cargando, recargar } = useCarga(
    () => servicios.shorts.loadFeed(studentId, { courseId: COURSE_ID, lessonId }),
    [lessonId, studentId],
  );

  const [tamano, setTamano] = useState(null);
  const [activo, setActivo] = useState(null);
  const [enFoco, setEnFoco] = useState(true);
  const [ocupado, setOcupado] = useState(null);
  const [aviso, setAviso] = useState(null);

  const lista = useRef(null);
  const activoRef = useRef(null);
  activoRef.current = activo;
  const enFocoRef = useRef(true);

  // Al abrir Lección o el tutor, esta pantalla sigue montada debajo: que el clip deje de sonar.
  // Al volver, recoloca la lista en su clip (en el navegador, la pantalla oculta pierde el scroll).
  useFocusEffect(useCallback(() => {
    enFocoRef.current = true;
    setEnFoco(true);
    const indice = activoRef.current;
    // Unos reintentos: justo al volver, la lista puede seguir oculta y no acepta el scroll.
    const recolocar = indice !== null && indice > 0
      ? [0, 120, 300].map((ms) => setTimeout(() => {
        lista.current?.scrollToIndex({ index: indice, animated: false });
      }, ms))
      : [];
    return () => {
      recolocar.forEach(clearTimeout);
      enFocoRef.current = false;
      setEnFoco(false);
    };
  }, []));

  useEffect(() => {
    if (feed) setActivo(feed.index >= 0 ? feed.index : null);
  }, [feed]);

  // --- Guardar por dónde va y contar el short como visto -------------------------------------
  const cola = useRef(Promise.resolve());
  const ultimoGuardado = useRef(null);
  const vistos = useRef(new Set());
  const pendiente = useRef(null);

  const guardar = useCallback((item) => {
    if (!servicios) return;
    pendiente.current = null;

    if (!vistos.current.has(item.shortId)) {
      vistos.current.add(item.shortId);
      const segmentId = findShort(item.shortId)?.short.segmentId;
      if (segmentId) {
        servicios.analytics.track({ tipo: 'short_visto', lessonId: item.lessonId, segmentId }).catch(() => {});
      }
    }

    if (ultimoGuardado.current === item.shortId) return;
    ultimoGuardado.current = item.shortId;
    // En cola: si el alumno pasa varios clips seguidos, los guardados no se cruzan.
    cola.current = cola.current
      .then(() => servicios.shorts.moveTo(studentId, { courseId: COURSE_ID, lessonId, shortId: item.shortId }))
      .then(() => setAviso((previo) => (previo?.tipo === 'guardado' ? null : previo)))
      .catch((fallo) => {
        ultimoGuardado.current = null;
        setAviso({ tipo: 'guardado', texto: fallo?.message ?? 'No se ha podido guardar por dónde vas.', item });
      });
  }, [servicios, studentId, lessonId]);

  useEffect(() => {
    const item = feed && activo !== null ? feed.items[activo] : null;
    if (!item) return undefined;
    pendiente.current = item;
    const espera = setTimeout(() => guardar(item), ESPERA_GUARDADO_MS);
    return () => clearTimeout(espera);
  }, [feed, activo, guardar]);

  // Si sale de la pantalla antes de la espera, guarda igualmente la última tarjeta.
  const guardarRef = useRef(guardar);
  guardarRef.current = guardar;
  useEffect(() => () => { if (pendiente.current) guardarRef.current(pendiente.current); }, []);

  // --- Tarjeta visible ---------------------------------------------------------------------
  const alCambiarVisibles = useRef(({ viewableItems }) => {
    if (!enFocoRef.current) return;
    const visible = viewableItems.find((v) => v.isViewable && v.index !== null);
    if (visible) setActivo(visible.index);
  }).current;

  // --- Acciones ----------------------------------------------------------------------------
  const verEnVideo = useCallback(async (item) => {
    setOcupado({ shortId: item.shortId, accion: 'video' });
    try {
      const destino = await servicios.shorts.videoFromShort(
        studentId, { courseId: COURSE_ID, lessonId: item.lessonId }, item.shortId,
      );
      abrirDestino(router, destino);
    } catch (fallo) {
      setAviso({ tipo: 'accion', texto: fallo?.message ?? 'No se ha podido abrir el vídeo.' });
    } finally {
      setOcupado(null);
    }
  }, [servicios, studentId, router]);

  const preguntarAlTutor = useCallback(async (item) => {
    setOcupado({ shortId: item.shortId, accion: 'tutor' });
    try {
      const destino = await servicios.shorts.askTutor(studentId, { courseId: COURSE_ID, lessonId }, item.shortId);
      irATutor(router, { lessonId: destino.lessonId, segmentId: destino.segmentId });
    } catch (fallo) {
      setAviso({ tipo: 'accion', texto: fallo?.message ?? 'No se ha podido abrir el tutor.' });
    } finally {
      setOcupado(null);
    }
  }, [servicios, studentId, lessonId, router]);

  const volver = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);

  const avanzarDesde = useCallback((indice) => {
    if (!feed || !enFocoRef.current || activoRef.current !== indice) return;
    const siguiente = indice + 1;
    if (siguiente >= feed.items.length) return;
    setActivo(siguiente);
    lista.current?.scrollToIndex({ index: siguiente, animated: true });
  }, [feed]);

  // --- Pintar ------------------------------------------------------------------------------
  const botonVolver = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Volver"
      onPress={volver}
      hitSlop={8}
      style={({ pressed }) => [estilos.volver, { top: margenes.top + 8 }, pressed && { opacity: 0.6 }]}
    >
      <View style={estilos.flecha} />
    </Pressable>
  );

  let contenido;
  if (cargando || !servicios) {
    contenido = (
      <View style={estilos.centro}>
        <ActivityIndicator size="large" color="#fff" />
        <Text style={estilos.textoCentro}>Cargando clips…</Text>
      </View>
    );
  } else if (error) {
    contenido = (
      <View style={[estilos.centro, estilos.claro]}>
        {/* Sin inscripción, reintentar no cambia nada: solo queda volver. */}
        <ErrorConReintento error={error} onReintentar={error.code === 'NOT_ENROLLED' ? undefined : recargar} />
      </View>
    );
  } else if (feed.total === 0) {
    contenido = (
      <View style={estilos.centro}>
        <Text style={estilos.textoCentro}>Esta lección no tiene clips.</Text>
      </View>
    );
  } else if (tamano) {
    contenido = (
      <FlatList
        ref={lista}
        data={feed.items}
        keyExtractor={(item) => item.shortId}
        renderItem={({ item, index }) => (
          <TarjetaShort
            item={item}
            ancho={tamano.ancho}
            alto={tamano.alto}
            margenes={margenes}
            activa={enFoco && index === activo}
            ultima={index === feed.items.length - 1}
            ocupado={ocupado?.shortId === item.shortId ? ocupado.accion : ocupado ? 'otro' : null}
            onVerVideo={() => verEnVideo(item)}
            onTutor={() => preguntarAlTutor(item)}
            onSiguiente={() => avanzarDesde(index)}
          />
        )}
        extraData={`${activo}|${enFoco}|${ocupado?.shortId ?? ''}${ocupado?.accion ?? ''}|${tamano.alto}`}
        pagingEnabled
        decelerationRate="fast"
        showsVerticalScrollIndicator={false}
        getItemLayout={(_, index) => ({ length: tamano.alto, offset: tamano.alto * index, index })}
        initialScrollIndex={feed.index > 0 ? feed.index : undefined}
        onViewableItemsChanged={alCambiarVisibles}
        viewabilityConfig={VISIBILIDAD}
        // Pocas tarjetas montadas a la vez: menos memoria y menos miniaturas que bajar en 4G.
        initialNumToRender={1}
        maxToRenderPerBatch={2}
        windowSize={3}
        removeClippedSubviews
      />
    );
  }

  return (
    <View
      style={estilos.fondo}
      onLayout={({ nativeEvent }) => {
        const { width, height } = nativeEvent.layout;
        if (!tamano || tamano.ancho !== width || tamano.alto !== height) setTamano({ ancho: width, alto: height });
      }}
    >
      <StatusBar style={error ? 'dark' : 'light'} />
      {contenido}
      {botonVolver}
      {aviso ? (
        <View style={[estilos.aviso, { top: margenes.top + 64 }]} accessibilityLiveRegion="polite">
          <Text style={estilos.textoAviso}>{aviso.texto}</Text>
          {aviso.tipo === 'guardado' ? (
            <Pressable accessibilityRole="button" onPress={() => guardar(aviso.item)} style={estilos.botonAviso}>
              <Text style={estilos.textoBotonAviso}>Reintentar</Text>
            </Pressable>
          ) : (
            <Pressable accessibilityRole="button" onPress={() => setAviso(null)} style={estilos.botonAviso}>
              <Text style={estilos.textoBotonAviso}>Cerrar</Text>
            </Pressable>
          )}
        </View>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colores.oscuro },
  claro: { backgroundColor: colores.fondo },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  textoCentro: { color: '#fff', fontSize: 16, textAlign: 'center' },
  volver: {
    position: 'absolute',
    left: 8,
    width: medidas.toque,
    height: medidas.toque,
    borderRadius: medidas.toque / 2,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  flecha: {
    width: 14,
    height: 14,
    marginLeft: 5,
    borderLeftWidth: 3,
    borderBottomWidth: 3,
    borderColor: '#fff',
    transform: [{ rotate: '45deg' }],
  },
  aviso: {
    position: 'absolute',
    left: medidas.hueco,
    right: medidas.hueco,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: medidas.radio,
    backgroundColor: colores.superficie,
  },
  textoAviso: { flex: 1, color: colores.texto, fontSize: 14 },
  botonAviso: { minHeight: medidas.toque, justifyContent: 'center', paddingHorizontal: 8 },
  textoBotonAviso: { color: colores.texto, fontSize: 15, fontWeight: '700' },
});
