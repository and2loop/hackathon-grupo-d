import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { Boton } from '../componentes/Boton.js';
import { Pantalla } from '../componentes/Pantalla.js';
import { useSesion } from '../sesion.js';
import { colores, letra, medidas } from '../tema.js';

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
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pantalla>
        <View style={estilos.marca}>
          <Text style={estilos.logo}>480</Text>
          <Text style={estilos.lema}>Aprende Java a tu ritmo, desde el móvil.</Text>
        </View>

        <View style={estilos.selector}>
          {[['entrar', 'Entrar'], ['registro', 'Crear cuenta']].map(([clave, texto]) => (
            <Text
              key={clave}
              accessibilityRole="tab"
              accessibilityState={{ selected: modo === clave }}
              onPress={() => { setModo(clave); setError(null); }}
              style={[estilos.opcion, modo === clave && estilos.opcionActiva]}
            >
              {texto}
            </Text>
          ))}
        </View>

        <View style={estilos.formulario}>
          <TextInput
            style={estilos.campo}
            placeholder="Usuario"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            value={usuario}
            onChangeText={setUsuario}
          />
          <TextInput
            style={estilos.campo}
            placeholder="Contraseña"
            secureTextEntry
            autoComplete={registro ? 'new-password' : 'current-password'}
            value={contraseña}
            onChangeText={setContraseña}
          />
          {registro ? (
            <TextInput
              style={estilos.campo}
              placeholder="Nombre visible (cómo te saludamos)"
              value={nombre}
              onChangeText={setNombre}
            />
          ) : null}
        </View>

        {error ? <Text style={estilos.error}>{error}</Text> : null}
        <Boton titulo={registro ? 'Crear cuenta' : 'Entrar'} onPress={enviar} cargando={enviando} desactivado={!completo} />
        <Text style={estilos.nota}>
          No pedimos email. Tu nombre, tu usuario y tu identificador nunca llegan a ninguna IA.
        </Text>
        {__DEV__ ? <Text style={estilos.nota}>API: {baseUrl}</Text> : null}
      </Pantalla>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  marca: { alignItems: 'center', gap: 8, marginTop: 48, marginBottom: 16 },
  logo: {
    fontSize: 56, fontWeight: '800', color: colores.sobrePrimario, backgroundColor: colores.primario,
    paddingHorizontal: 20, borderRadius: 18, overflow: 'hidden',
  },
  lema: { ...letra.subtitulo, color: colores.texto, textAlign: 'center' },
  selector: { flexDirection: 'row', backgroundColor: colores.linea, borderRadius: 10, padding: 3 },
  opcion: { flex: 1, textAlign: 'center', paddingVertical: 10, fontWeight: '600', color: colores.texto, borderRadius: 8, overflow: 'hidden' },
  opcionActiva: { backgroundColor: colores.superficie },
  formulario: { backgroundColor: colores.superficie, borderRadius: medidas.radio, paddingHorizontal: 16 },
  campo: { minHeight: medidas.toque, fontSize: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colores.linea },
  error: { color: colores.error, textAlign: 'center' },
  nota: { ...letra.pequena, color: colores.textoSuave, textAlign: 'center' },
});
