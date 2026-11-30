import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colores, sombras } from '../tema.js';
import { Icono } from './Icono.js';

/**
 * Marca de 480 Academy: «480» en verde sobre una pastilla grafito y «Academy» al lado.
 * @param {{oscuro?: boolean, grande?: boolean}} props  `oscuro`: para fondos oscuros (Shorts, Entrar).
 */
export function Marca({ oscuro = false, grande = false }) {
  const escala = grande ? 1.45 : 1;
  return (
    <View style={estilos.marca} accessible accessibilityRole="header" accessibilityLabel="480 Academy">
      <View
        style={[
          estilos.pastilla,
          {
            paddingHorizontal: 7 * escala,
            paddingVertical: 2 * escala,
            borderRadius: 7 * escala,
            backgroundColor: oscuro ? colores.primario : colores.oscuro,
          },
        ]}
      >
        <Text
          style={[
            estilos.cifra,
            { fontSize: 15 * escala, color: oscuro ? colores.sobrePrimario : colores.primario },
          ]}
        >
          480
        </Text>
      </View>
      <Text style={[estilos.academy, { fontSize: 18 * escala, color: oscuro ? '#FFFFFF' : colores.texto }]}>
        Academy
      </Text>
    </View>
  );
}

/**
 * Botón redondo de la cabecera (volver, campana…).
 * @param {{icono: any, etiqueta: string, onPress: () => void, oscuro?: boolean, punto?: boolean}} props
 */
export function BotonRedondo({ icono, etiqueta, onPress, oscuro = false, punto = false }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [
        estilos.redondo,
        oscuro ? estilos.redondoOscuro : [estilos.redondoClaro, sombras.flotante],
        pressed && { transform: [{ scale: 0.94 }], opacity: 0.85 },
      ]}
    >
      <Icono nombre={icono} tamano={21} color={oscuro ? '#FFFFFF' : colores.texto} />
      {punto ? <View style={[estilos.punto, { borderColor: oscuro ? colores.oscuro : colores.superficie }]} /> : null}
    </Pressable>
  );
}

/**
 * Cabecera de la app, como la del mockup: volver (si hace falta) · marca 480 · campana.
 * La campana abre los ajustes de notificaciones.
 * @param {{atras?: (() => void)|null, oscuro?: boolean, campana?: boolean}} props
 */
export function Cabecera({ atras = null, oscuro = false, campana = true }) {
  const router = useRouter();
  return (
    <View style={estilos.cabecera}>
      <View style={estilos.lado}>
        {atras ? <BotonRedondo icono="back" etiqueta="Volver" onPress={atras} oscuro={oscuro} /> : null}
      </View>
      <Marca oscuro={oscuro} />
      <View style={[estilos.lado, { alignItems: 'flex-end' }]}>
        {campana ? (
          <BotonRedondo
            icono="bell"
            etiqueta="Notificaciones"
            punto
            oscuro={oscuro}
            onPress={() => router.push('/ajustes/notificaciones')}
          />
        ) : null}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  marca: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pastilla: { justifyContent: 'center' },
  cifra: { fontWeight: '900', letterSpacing: -0.3 },
  academy: { fontWeight: '700', letterSpacing: -0.4 },
  cabecera: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  lado: { width: 44 },
  redondo: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  redondoClaro: { backgroundColor: colores.superficie },
  redondoOscuro: { backgroundColor: 'rgba(255,255,255,0.14)' },
  punto: {
    position: 'absolute',
    top: 8,
    right: 9,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
    backgroundColor: colores.secundario,
  },
});
