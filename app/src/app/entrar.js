import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Boton } from '../componentes/Boton.js';
import { Marca } from '../componentes/Cabecera.js';
import { Icono } from '../componentes/Icono.js';
import { animarLayout } from '../componentes/movimiento.js';
import { Pantalla } from '../componentes/Pantalla.js';
import { Aviso } from '../componentes/Piezas.js';
import { Segmentado } from '../componentes/repaso/Segmentado.js';
import { vibrar } from '../haptica.js';
import { useSesion } from '../sesion.js';
import { colores, medidas, sombras } from '../tema.js';

const MODOS = [
  { valor: 'entrar', titulo: 'Entrar' },
  { valor: 'registro', titulo: 'Crear cuenta' },
];

/**
 * Campo del formulario: icono, texto y, si se pide, algo a la derecha (ver la contraseña).
 * La fila se tiñe de verde suave mientras el campo tiene el foco.
 */
function Campo({ icono, ultimo = false, derecha = null, entradaRef, ...props }) {
  const [foco, setFoco] = useState(false);
  return (
    <View style={[estilos.filaCampo, !ultimo && estilos.separador, foco && estilos.filaFoco]}>
      <Icono nombre={icono} tamano={19} color={foco ? colores.primarioTexto : colores.textoTenue} />
      <TextInput
        ref={entradaRef}
        style={estilos.campo}
        placeholderTextColor={colores.textoTenue}
        onFocus={() => setFoco(true)}
        onBlur={() => setFoco(false)}
        {...props}
      />
      {derecha}
    </View>
  );
}

/**
 * Entrar o registrarse. Solo se pide usuario, contraseña y nombre visible: sin email (SPEC §6).
 * Con el teclado se pasa de un campo al siguiente y el último envía el formulario.
 */
export default function Entrar() {
  const { entrar, registrarse, baseUrl, aviso } = useSesion();
  const [modo, setModo] = useState('entrar');
  const [usuario, setUsuario] = useState('');
  const [contraseña, setContraseña] = useState('');
  const [nombre, setNombre] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);
  const [verClave, setVerClave] = useState(false);
  const campoClave = useRef(null);
  const campoNombre = useRef(null);

  const registro = modo === 'registro';
  const completo = usuario.trim() && contraseña && (!registro || nombre.trim());

  async function enviar() {
    if (!completo || enviando) return;
    setEnviando(true);
    setError(null);
    try {
      if (registro) await registrarse(usuario.trim(), contraseña, nombre.trim());
      else await entrar(usuario.trim(), contraseña);
    } catch (fallo) {
      vibrar('error');
      animarLayout();
      setError(fallo.message);
    } finally {
      setEnviando(false);
    }
  }

  function cambiarModo(nuevo) {
    animarLayout();
    setModo(nuevo);
    setError(null);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colores.fondo }} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
      <Pantalla cabecera={false}>
        <View style={[estilos.hero, sombras.tarjeta]}>
          <View pointerEvents="none" style={[estilos.halo, estilos.haloVerde]} />
          <View pointerEvents="none" style={[estilos.halo, estilos.haloCian]} />
          <Marca oscuro grande />
          <Text style={estilos.lema}>Formación en tecnología con certificado, a tu ritmo y desde el móvil.</Text>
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

        <Segmentado opciones={MODOS} valor={modo} onCambio={cambiarModo} />

        <View style={[estilos.formulario, sombras.tarjeta]}>
          <Campo
            icono="user"
            placeholder="Usuario"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            textContentType="username"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => campoClave.current?.focus()}
            value={usuario}
            onChangeText={setUsuario}
          />
          <Campo
            icono="lock"
            entradaRef={campoClave}
            ultimo={!registro}
            placeholder="Contraseña"
            secureTextEntry={!verClave}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete={registro ? 'new-password' : 'current-password'}
            textContentType={registro ? 'newPassword' : 'password'}
            returnKeyType={registro ? 'next' : 'go'}
            submitBehavior={registro ? 'submit' : 'blurAndSubmit'}
            onSubmitEditing={() => (registro ? campoNombre.current?.focus() : enviar())}
            value={contraseña}
            onChangeText={setContraseña}
            derecha={(
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={verClave ? 'Ocultar la contraseña' : 'Ver la contraseña'}
                onPress={() => { vibrar('seleccion'); setVerClave((v) => !v); }}
                hitSlop={8}
                style={estilos.ojo}
              >
                <Icono nombre={verClave ? 'eyeOff' : 'eye'} tamano={20} color={verClave ? colores.primarioTexto : colores.textoTenue} />
              </Pressable>
            )}
          />
          {registro ? (
            <Campo
              icono="spark"
              entradaRef={campoNombre}
              ultimo
              placeholder="Nombre visible (cómo te saludamos)"
              autoComplete="off"
              returnKeyType="go"
              submitBehavior="blurAndSubmit"
              onSubmitEditing={enviar}
              value={nombre}
              onChangeText={setNombre}
            />
          ) : null}
        </View>

        {error ? <Aviso tono="rojo" icono="alert" texto={error} /> : null}
        {!error && aviso ? <Aviso tono="gris" icono="info" texto={aviso} /> : null}

        <Boton
          titulo={registro ? 'Crear cuenta' : 'Entrar'}
          icono="arrowRight"
          onPress={enviar}
          cargando={enviando}
          desactivado={!completo}
        />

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
  formulario: { backgroundColor: colores.superficie, borderRadius: medidas.radio, overflow: 'hidden' },
  filaCampo: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingHorizontal: 16 },
  filaFoco: { backgroundColor: '#F4FDF8' },
  ojo: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginRight: -8 },
  separador: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#D8D8DE' },
  // En el navegador, sin el borde del foco: la fila ya se tiñe de verde.
  campo: { flex: 1, minHeight: 50, fontSize: 16, color: colores.texto, ...Platform.select({ web: { outlineStyle: 'none' }, default: {} }) },
  api: { fontSize: 13, lineHeight: 18, color: colores.textoTenue, textAlign: 'center', marginTop: 4 },
});
