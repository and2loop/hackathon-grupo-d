import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Boton } from '../componentes/Boton.js';
import { Marca } from '../componentes/Cabecera.js';
import { Icono } from '../componentes/Icono.js';
import { Pantalla } from '../componentes/Pantalla.js';
import { Aviso } from '../componentes/Piezas.js';
import { useSesion } from '../sesion.js';
import { colores, letra, medidas, sombras } from '../tema.js';

/**
 * Entrar o registrarse. Solo se pide usuario, contraseña y nombre visible: sin email (SPEC §6).
 */
export default function Entrar() {
  const { entrar, registrarse, baseUrl } = useSesion();
  const [modo, setModo] = useState('entrar');
  const [usuario, setUsuario] = useState('');
  const [contraseña, setContraseña] = useState('');
  const [nombre, setNombre] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);

  const registro = modo === 'registro';
  const completo = usuario.trim() && contraseña && (!registro || nombre.trim());

  async function enviar() {
    setEnviando(true);
    setError(null);
    try {
      if (registro) await registrarse(usuario.trim(), contraseña, nombre.trim());
      else await entrar(usuario.trim(), contraseña);
    } catch (fallo) {
      setError(fallo.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colores.fondo }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pantalla cabecera={false}>
        <View style={[estilos.hero, sombras.tarjeta]}>
          <View pointerEvents="none" style={[estilos.halo, estilos.haloVerde]} />
          <View pointerEvents="none" style={[estilos.halo, estilos.haloCian]} />
          <Marca oscuro grande />
          <Text style={estilos.lema}>Aprende Java a tu ritmo, desde el móvil.</Text>
          <View style={estilos.pastillas}>
            <View style={estilos.pastilla}>
              <Icono nombre="play" tamano={12} color={colores.primario} />
              <Text style={estilos.pastillaTexto}>Vídeos</Text>
            </View>
            <View style={estilos.pastilla}>
              <Icono nombre="film" tamano={13} color={colores.secundario} />
              <Text style={estilos.pastillaTexto}>Shorts</Text>
            </View>
            <View style={estilos.pastilla}>
              <Icono nombre="rev" tamano={13} color={colores.primario} />
              <Text style={estilos.pastillaTexto}>Tests y tutor</Text>
            </View>
          </View>
        </View>

        <View style={estilos.selector} accessibilityRole="tablist">
          {[['entrar', 'Entrar'], ['registro', 'Crear cuenta']].map(([clave, texto]) => {
            const activa = modo === clave;
            return (
              <Pressable
                key={clave}
                accessibilityRole="tab"
                accessibilityState={{ selected: activa }}
                onPress={() => { setModo(clave); setError(null); }}
                style={[estilos.opcion, activa && [estilos.opcionActiva, sombras.tarjeta]]}
              >
                <Text style={[estilos.opcionTexto, activa && estilos.opcionTextoActiva]}>{texto}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={[estilos.formulario, sombras.tarjeta]}>
          <View style={[estilos.filaCampo, estilos.separador]}>
            <Icono nombre="user" tamano={19} color={colores.textoTenue} />
            <TextInput
              style={estilos.campo}
              placeholder="Usuario"
              placeholderTextColor={colores.textoTenue}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
              value={usuario}
              onChangeText={setUsuario}
            />
          </View>
          <View style={[estilos.filaCampo, registro && estilos.separador]}>
            <Icono nombre="lock" tamano={19} color={colores.textoTenue} />
            <TextInput
              style={estilos.campo}
              placeholder="Contraseña"
              placeholderTextColor={colores.textoTenue}
              secureTextEntry
              autoComplete={registro ? 'new-password' : 'current-password'}
              value={contraseña}
              onChangeText={setContraseña}
            />
          </View>
          {registro ? (
            <View style={estilos.filaCampo}>
              <Icono nombre="spark" tamano={19} color={colores.textoTenue} />
              <TextInput
                style={estilos.campo}
                placeholder="Nombre visible (cómo te saludamos)"
                placeholderTextColor={colores.textoTenue}
                value={nombre}
                onChangeText={setNombre}
              />
            </View>
          ) : null}
        </View>

        {error ? <Aviso tono="rojo" icono="alert" texto={error} /> : null}

        <Boton
          titulo={registro ? 'Crear cuenta' : 'Entrar'}
          icono="arrowRight"
          onPress={enviar}
          cargando={enviando}
          desactivado={!completo}
        />

        <View style={[estilos.privacidad, sombras.tarjeta]}>
          <View style={estilos.escudo}>
            <Icono nombre="shield" tamano={18} color={colores.primarioTexto} grosor={2.1} />
          </View>
          <Text style={estilos.notaPrivacidad}>
            No pedimos email. Tu nombre, tu usuario y tu identificador nunca llegan a ninguna IA.
          </Text>
        </View>

        {__DEV__ ? <Text style={estilos.api}>API: {baseUrl}</Text> : null}
      </Pantalla>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  hero: {
    marginTop: 28,
    marginBottom: 6,
    borderRadius: 20,
    backgroundColor: colores.oscuro,
    paddingVertical: 28,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 12,
    overflow: 'hidden',
  },
  halo: { position: 'absolute', borderRadius: 999 },
  haloVerde: { width: 200, height: 200, right: -60, top: -70, backgroundColor: colores.primario, opacity: 0.16 },
  haloCian: { width: 140, height: 140, left: -40, bottom: -60, backgroundColor: colores.secundario, opacity: 0.14 },
  lema: { fontSize: 16, fontWeight: '500', color: 'rgba(255,255,255,0.86)', textAlign: 'center', lineHeight: 22 },
  pastillas: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 4 },
  pastilla: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  pastillaTexto: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  selector: { flexDirection: 'row', backgroundColor: colores.linea, borderRadius: 10, padding: 3 },
  opcion: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  opcionActiva: { backgroundColor: colores.superficie },
  opcionTexto: { fontSize: 15, fontWeight: '600', color: colores.textoSuave },
  opcionTextoActiva: { color: colores.texto, fontWeight: '700' },
  formulario: { backgroundColor: colores.superficie, borderRadius: medidas.radio, paddingHorizontal: 16, overflow: 'hidden' },
  filaCampo: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54 },
  separador: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#D8D8DE' },
  campo: { flex: 1, minHeight: 50, fontSize: 16, color: colores.texto },
  privacidad: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colores.superficie,
    borderRadius: medidas.radio,
    padding: 14,
    marginTop: 4,
  },
  escudo: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colores.primarioSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notaPrivacidad: { flex: 1, ...letra.pequena, color: colores.textoSuave, lineHeight: 18 },
  api: { ...letra.pequena, color: colores.textoTenue, textAlign: 'center', marginTop: 4 },
});
