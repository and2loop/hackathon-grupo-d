import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { Boton } from '../../componentes/Boton.js';
import { Cargando, ErrorConReintento } from '../../componentes/Estados.js';
import { Fila, Grupo } from '../../componentes/Lista.js';
import { Nota } from '../../componentes/perfil/Piezas.js';
import { Subpantalla } from '../../componentes/perfil/Subpantalla.js';
import { useCarga } from '../../componentes/useCarga.js';
import { useSesion } from '../../sesion.js';
import { colores, medidas } from '../../tema.js';

/**
 * Ajustes de la cuenta: el nombre visible y «Cerrar sesión».
 * Con la sesión de nuestra API el nombre es el de la cuenta y no se edita aquí
 * (`canEditDisplayName: false`); cambiarlo desde la app está por definir.
 */
export default function Cuenta() {
  const { servicios, studentId, salir } = useSesion();
  const { datos, error, cargando, recargar } = useCarga(
    () => servicios.profile.getAccountSettings(studentId),
    [studentId],
  );
  const [nombre, setNombre] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState(null);
  const [saliendo, setSaliendo] = useState(false);

  useEffect(() => { if (datos) setNombre(datos.identity.displayName); }, [datos]);

  if (cargando) return <Subpantalla titulo="Ajustes"><Cargando /></Subpantalla>;
  if (error) return <Subpantalla titulo="Ajustes"><ErrorConReintento error={error} onReintentar={recargar} /></Subpantalla>;

  async function guardar(accion) {
    setGuardando(true);
    setAviso(null);
    try {
      const identidad = await accion();
      setNombre(identidad.displayName);
      setAviso({ tono: 'suave', texto: 'Guardado.' });
    } catch (problema) {
      setAviso({ tono: 'error', texto: problema.message ?? 'No se ha podido guardar.' });
    } finally {
      setGuardando(false);
    }
  }

  async function cerrarSesion() {
    setSaliendo(true);
    try {
      await salir();
    } catch {
      setSaliendo(false);
    }
  }

  return (
    <Subpantalla titulo="Ajustes">
      {datos.canEditDisplayName ? (
        <Grupo titulo="Nombre visible">
          <View style={estilos.bloque}>
            <TextInput
              style={estilos.campo}
              value={nombre}
              onChangeText={setNombre}
              placeholder="Tu nombre"
              placeholderTextColor={colores.textoTenue}
              accessibilityLabel="Nombre visible"
              maxLength={60}
            />
            <Boton
              titulo="Guardar nombre"
              icono="check"
              cargando={guardando}
              desactivado={!nombre.trim()}
              onPress={() => guardar(() => servicios.profile.setDisplayName(studentId, nombre))}
            />
            <Boton
              titulo="Volver a «Alumno»"
              variante="suave"
              desactivado={guardando}
              onPress={() => guardar(() => servicios.profile.resetDisplayName(studentId))}
            />
          </View>
        </Grupo>
      ) : (
        <Grupo titulo="Tu cuenta">
          <Fila icono="user" tono="suave" titulo="Nombre" derecha={datos.identity.displayName} ultima />
        </Grupo>
      )}
      {aviso ? <Nota tono={aviso.tono}>{aviso.texto}</Nota> : null}
      {datos.canEditDisplayName ? null : (
        <Nota>Es el nombre con el que creaste la cuenta. De momento no se puede cambiar desde la app.</Nota>
      )}

      <View style={{ marginTop: 12 }}>
        <Boton titulo="Cerrar sesión" icono="logout" variante="peligro" cargando={saliendo} onPress={cerrarSesion} />
      </View>
      <Nota>Tu progreso se queda guardado. Para volver, entra con tu usuario y tu contraseña.</Nota>
    </Subpantalla>
  );
}

const estilos = StyleSheet.create({
  bloque: { padding: 16, gap: 10 },
  campo: {
    minHeight: medidas.toque,
    borderWidth: 1.5,
    borderColor: colores.linea,
    borderRadius: medidas.radioBoton,
    paddingHorizontal: 14,
    fontSize: 16,
    color: colores.texto,
    backgroundColor: colores.fondo,
  },
});
