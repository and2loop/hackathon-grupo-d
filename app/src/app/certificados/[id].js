import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, Share, StyleSheet, Text, View } from 'react-native';
import { Boton } from '../../componentes/Boton.js';
import { Cargando, ErrorConReintento } from '../../componentes/Estados.js';
import { Fila, Grupo } from '../../componentes/Lista.js';
import { Nota } from '../../componentes/perfil/Piezas.js';
import { Subpantalla } from '../../componentes/perfil/Subpantalla.js';
import { useCargaAlEnfocar } from '../../componentes/perfil/useCargaAlEnfocar.js';
import { useSesion } from '../../sesion.js';
import { colores, medidas } from '../../tema.js';

const formatoFecha = new Intl.DateTimeFormat('es-ES', { dateStyle: 'long', timeZone: 'UTC' });

function DetalleCertificado({ servicios, studentId, id }) {
  const { datos, error, cargando, recargar } = useCargaAlEnfocar(
    () => servicios.certificates.getCertificate(studentId, id), [servicios, studentId, id],
  );
  const [aviso, setAviso] = useState(null);

  if (cargando) return <Cargando />;
  if (error) return <ErrorConReintento error={error} onReintentar={recargar} />;

  const codigoFirmado = `${datos.code}.${datos.publicKey}`;

  async function compartir() {
    setAviso(null);
    try {
      if (Platform.OS !== 'web') {
        await Share.share({ message: codigoFirmado });
      } else if (navigator.share) {
        await navigator.share({ text: codigoFirmado });
      } else {
        await navigator.clipboard.writeText(codigoFirmado);
        setAviso({ texto: 'Código copiado.', tono: 'suave' });
      }
    } catch (fallo) {
      if (fallo.name !== 'AbortError') {
        setAviso({ texto: 'No se ha podido compartir. Puedes seleccionar y copiar el código.', tono: 'error' });
      }
    }
  }

  return (
    <>
      <Grupo>
        <Fila icono="trophy" titulo="Curso" detalle={datos.title} />
        <Fila titulo="Emisor" detalle={datos.issuer} />
        <Fila titulo="Nombre y apellidos" detalle={datos.holderName} />
        <Fila titulo="Fecha de finalización" detalle={datos.completedAt
          ? formatoFecha.format(new Date(datos.completedAt))
          : 'Fecha no registrada'} />
        <Fila titulo="Fecha de emisión" detalle={formatoFecha.format(new Date(datos.issuedAt))} />
        <Fila titulo="Edición" detalle={datos.edition} />
        <Fila ultima titulo="Estado" detalle={datos.status === 'vigente' ? 'Vigente' : 'Revocado'} />
      </Grupo>
      <View style={estilos.codigo}>
        <Nota>Código de verificación con clave pública</Nota>
        <Text selectable style={estilos.textoCodigo}>{codigoFirmado}</Text>
      </View>
      <Boton titulo="Compartir código" icono="send" onPress={compartir} />
      {aviso ? <Nota tono={aviso.tono}>{aviso.texto}</Nota> : null}
    </>
  );
}

export default function Certificado() {
  const { id } = useLocalSearchParams();
  const { sesion, servicios, studentId } = useSesion();
  return (
    <Subpantalla titulo="Certificado">
      {servicios && typeof id === 'string' ? (
        <DetalleCertificado key={`${sesion.token}:${id}`} servicios={servicios} studentId={studentId} id={id} />
      ) : null}
    </Subpantalla>
  );
}

const estilos = StyleSheet.create({
  codigo: { gap: 6, backgroundColor: colores.superficie, borderRadius: medidas.radio, padding: medidas.hueco },
  textoCodigo: { color: colores.texto, fontSize: 16, fontWeight: '700' },
});
