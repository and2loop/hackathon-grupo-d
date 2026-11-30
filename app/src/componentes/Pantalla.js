import { useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { vibrar } from '../haptica.js';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { colores, letra, medidas } from '../tema.js';
import { Cabecera } from './Cabecera.js';
import { useEspacioIsla } from './Isla.js';

/**
 * Marco de cada pantalla: fondo gris iOS, márgenes seguros y título grande opcional.
 *
 * - En las pestañas (Inicio, Cursos, Repaso, Perfil) pinta arriba la cabecera con la marca 480
 *   y deja abajo el hueco de la isla flotante, para que nunca tape nada.
 * - En las pantallas de la pila (Lección, Test, Temario…) la cabecera con «Volver» la pinta el
 *   layout raíz, así que aquí solo se deja el margen inferior del móvil.
 *
 * @param {{
 *   titulo?: string,
 *   subtitulo?: string,
 *   desplazable?: boolean,
 *   cabecera?: boolean,
 *   arriba?: any,
 *   onRefrescar?: () => void,
 *   cargando?: boolean,
 *   desplazableRef?: any,
 *   children: any,
 * }} props
 *   `cabecera`: fuerza a mostrar u ocultar la cabecera de marca (por defecto, solo en las pestañas).
 *   `arriba`: algo fijo bajo la cabecera que no se desplaza (por ejemplo, un segmentado).
 *   `onRefrescar` + `cargando`: arrastrar hacia abajo para actualizar. El círculo se ve hasta
 *   que `cargando` vuelve a `false`.
 *   `desplazableRef`: referencia al ScrollView (para bajar hasta la corrección en el test).
 */
export function Pantalla({ titulo, subtitulo, desplazable = true, cabecera, arriba = null, onRefrescar, cargando = false, desplazableRef, children }) {
  const isla = useEspacioIsla();
  const [tirando, setTirando] = useState(false);

  // El círculo de «actualizando» se va al acabar la carga (o a los 8 s, por si no llega a empezar).
  useEffect(() => {
    if (!tirando) return undefined;
    if (!cargando) {
      const fin = setTimeout(() => setTirando(false), 250);
      return () => clearTimeout(fin);
    }
    const tope = setTimeout(() => setTirando(false), 8000);
    return () => clearTimeout(tope);
  }, [tirando, cargando]);

  const refresco = onRefrescar ? (
    <RefreshControl
      refreshing={tirando}
      onRefresh={() => { vibrar('seleccion'); setTirando(true); onRefrescar(); }}
      tintColor={colores.primarioTexto}
      colors={[colores.primarioTexto]}
      progressViewOffset={4}
    />
  ) : undefined;
  const insets = useSafeAreaInsets();
  const enPestanas = isla > 0;
  const conCabecera = cabecera ?? enPestanas;
  const margenInferior = enPestanas ? isla + 20 : Math.max(insets.bottom, 12) + 24;

  const contenido = (
    <>
      {titulo ? (
        <View style={estilos.cabeza}>
          <Text style={estilos.titulo} accessibilityRole="header">{titulo}</Text>
          {subtitulo ? <Text style={estilos.subtitulo}>{subtitulo}</Text> : null}
        </View>
      ) : null}
      {children}
    </>
  );
  return (
    <SafeAreaView style={estilos.fondo} edges={enPestanas || conCabecera ? ['top', 'left', 'right'] : ['left', 'right']}>
      {conCabecera ? <Cabecera /> : null}
      {arriba}
      {desplazable ? (
        <ScrollView
          ref={desplazableRef}
          contentContainerStyle={[estilos.contenido, { paddingBottom: margenInferior }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={refresco}
        >
          {contenido}
        </ScrollView>
      ) : (
        <View style={[estilos.contenido, { flex: 1, paddingBottom: margenInferior }]}>{contenido}</View>
      )}
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colores.fondo },
  contenido: { paddingHorizontal: medidas.hueco, paddingTop: 4, gap: medidas.separacion },
  cabeza: { gap: 4, marginBottom: 4 },
  titulo: { ...letra.tituloGrande, color: colores.texto },
  subtitulo: { ...letra.cuerpo, color: colores.textoSuave },
});
