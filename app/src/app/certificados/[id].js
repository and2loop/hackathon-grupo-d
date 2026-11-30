import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, Share, StyleSheet, Text, View } from 'react-native';
import { Boton } from '../../componentes/Boton.js';
import { Cargando, ErrorConReintento } from '../../componentes/Estados.js';
import { Icono } from '../../componentes/Icono.js';
import { Fila, Grupo } from '../../componentes/Lista.js';
import { Etiqueta, Tarjeta } from '../../componentes/Piezas.js';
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
  const esVigente = datos.status === 'vigente';
  const fechaFin = datos.completedAt ? formatoFecha.format(new Date(datos.completedAt)) : 'Fecha no registrada';
  const fechaEmision = formatoFecha.format(new Date(datos.issuedAt));

  async function copiar() {
    setAviso(null);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(codigoFirmado);
        setAviso({ texto: 'Código completo copiado al portapapeles.', tono: 'suave' });
      } else {
        await Share.share({ message: codigoFirmado });
      }
    } catch {
      setAviso({ texto: 'No se ha podido copiar. Selecciona el código manualmente.', tono: 'error' });
    }
  }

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
      <Tarjeta estilo={estilos.diploma}>
        <View style={estilos.diplomaCabecera}>
          <View style={estilos.diplomaSello}>
            <Icono nombre="trophy" tamano={18} color={colores.primario} />
            <Text style={estilos.diplomaMarca}>{datos.issuer.toUpperCase()} · CERTIFICADO</Text>
          </View>
          <Etiqueta
            texto={esVigente ? 'Vigente' : 'Revocado'}
            tono={esVigente ? 'verde' : 'rojo'}
            icono={esVigente ? 'checkCircle' : 'alert'}
          />
        </View>
        <Text style={estilos.diplomaTitular}>{datos.holderName}</Text>
        <Text style={estilos.diplomaCurso}>{datos.title}</Text>
        <View style={estilos.diplomaPie}>
          <Text style={estilos.diplomaMeta}>Finalizado: {fechaFin}</Text>
          <Text style={estilos.diplomaFirma}>Ed25519 ✓</Text>
        </View>
      </Tarjeta>

      <Grupo titulo="Datos oficiales">
        <Fila icono="trophy" titulo="Curso" detalle={datos.title} />
        <Fila titulo="Emisor" detalle={datos.issuer} />
        <Fila titulo="Nombre y apellidos" detalle={datos.holderName} />
        <Fila titulo="Fecha de finalización" detalle={fechaFin} />
        <Fila titulo="Fecha de emisión" detalle={fechaEmision} />
        <Fila titulo="Edición" detalle={datos.edition} />
        <Fila ultima titulo="Estado" detalle={esVigente ? 'Vigente' : 'Revocado'} />
      </Grupo>

      <Tarjeta estilo={estilos.codigo}>
        <View style={estilos.codigoCabecera}>
          <Icono nombre="key" tamano={16} color={colores.primarioTexto} />
          <Text style={estilos.codigoEtiqueta}>Código de verificación con clave pública</Text>
        </View>
        <Text selectable style={estilos.textoCodigo}>{codigoFirmado}</Text>
        <Text style={estilos.codigoAyuda}>
          Comparte este código con tu empresa para comprobar tu credencial en el verificador de 480 Academy.
        </Text>
      </Tarjeta>

      <View style={{ gap: 8 }}>
        <Boton titulo="Compartir código" icono="send" onPress={compartir} />
        {Platform.OS === 'web' ? (
          <Boton titulo="Copiar código" icono="key" variante="secundario" onPress={copiar} />
        ) : null}
      </View>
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
  diploma: { backgroundColor: '#132D21', gap: 10, padding: 18 },
  diplomaCabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  diplomaSello: { flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1 },
  diplomaMarca: { color: colores.primario, fontSize: 11, fontWeight: '800', letterSpacing: 0.9 },
  diplomaTitular: { color: '#FFFFFF', fontSize: 23, fontWeight: '800', letterSpacing: -0.4, marginTop: 4 },
  diplomaCurso: { color: '#D7EBE0', fontSize: 16, fontWeight: '600' },
  diplomaPie: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.14)',
  },
  diplomaMeta: { color: '#BBD6C7', fontSize: 13 },
  diplomaFirma: { color: colores.primario, fontSize: 12, fontWeight: '800', letterSpacing: 0.4 },
  codigo: { gap: 8, padding: medidas.hueco },
  codigoCabecera: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  codigoEtiqueta: { fontSize: 13, fontWeight: '700', color: colores.primarioTexto },
  textoCodigo: {
    color: colores.texto,
    fontSize: 14,
    fontWeight: '700',
    fontFamily: Platform.OS === 'web' ? 'ui-monospace, SFMono-Regular, Menlo, monospace' : undefined,
    backgroundColor: colores.fondo,
    padding: 12,
    borderRadius: 10,
  },
  codigoAyuda: { fontSize: 13, lineHeight: 18, color: colores.textoSuave },
});
