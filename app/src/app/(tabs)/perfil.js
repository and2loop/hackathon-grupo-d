import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Boton } from '../../componentes/Boton.js';
import { Cargando, ErrorConReintento } from '../../componentes/Estados.js';
import { Fila, Grupo } from '../../componentes/Lista.js';
import { Pantalla } from '../../componentes/Pantalla.js';
import { Avatar, Cifra, Nota } from '../../componentes/perfil/Piezas.js';
import { useCargaAlEnfocar } from '../../componentes/perfil/useCargaAlEnfocar.js';
import { useSesion } from '../../sesion.js';
import { colores, letra } from '../../tema.js';

/** Subpantalla de cada sección. */
const RUTAS = {
  certificates: '/certificados',
  privacy: '/ajustes/privacidad',
  notifications: '/ajustes/notificaciones',
  account: '/ajustes/cuenta',
};

/** Icono vectorial y tono de la baldosa para cada sección. */
const ICONOS_SECCION = {
  certificates: { icono: 'trophy', tono: 'primario' },
  privacy: { icono: 'shield', tono: 'suave' },
  notifications: { icono: 'bell', tono: 'secundario' },
  account: { icono: 'gear', tono: 'gris' },
};

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
  'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** «Desde septiembre de 2026» a partir de `AAAA-MM-DD`, sin pasar por la hora local. */
function antiguedad(joinedAt) {
  if (!joinedAt) return null;
  const [anio, mes] = joinedAt.split('-').map(Number);
  return `En 480 desde ${MESES[mes - 1]} de ${anio}`;
}

/** Texto bajo las cifras cuando el % de aciertos aún no tiene dato. */
function avisoAciertos(accuracy) {
  if (accuracy.percentage !== null) {
    return `Has acertado ${accuracy.correctAnswers} de ${accuracy.evaluatedAnswers} preguntas en los tests.`;
  }
  if (accuracy.status === 'empty') return 'Haz el test de una lección para ver tu % de aciertos.';
  return accuracy.message;
}

/** Perfil · layout 1 «Resumen»: quién eres, cuánto llevas y qué datos usa la app. */
export default function Perfil() {
  const { servicios, studentId } = useSesion();
  const router = useRouter();
  const { datos, error, cargando, recargar } = useCargaAlEnfocar(async () => {
    const [perfil, avisos] = await Promise.all([
      servicios.profile.getProfile(studentId),
      servicios.profile.getNotifications(studentId).catch(() => null),
    ]);
    return { perfil, avisos };
  }, [studentId]);

  if (!datos && cargando) return <Pantalla><Cargando forma="perfil" /></Pantalla>;
  if (!datos) return <Pantalla titulo="Perfil"><ErrorConReintento error={error} onReintentar={recargar} /></Pantalla>;

  const { identity, summary, sections } = datos.perfil;
  const { accuracy } = summary;
  const porcentaje = accuracy.percentage === null ? '—' : `${accuracy.percentage} %`;
  const secciones = sections.filter((seccion) => seccion.id in RUTAS && seccion.available);
  const desde = antiguedad(identity.joinedAt);

  return (
    <Pantalla onRefrescar={recargar} cargando={cargando}>
      <View style={estilos.cabecera}>
        <Avatar iniciales={identity.initials} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={estilos.nombre} numberOfLines={2} accessibilityRole="header">{identity.displayName}</Text>
          {desde ? <Text style={estilos.suave}>{desde}</Text> : null}
        </View>
      </View>

      {error ? (
        <View style={{ gap: 8 }}>
          <Nota tono="error">{error.message ?? 'No se ha podido actualizar el perfil.'}</Nota>
          <Boton titulo="Reintentar" icono="refresh" variante="secundario" onPress={recargar} />
        </View>
      ) : null}

      <View style={estilos.cifras}>
        <Cifra valor={summary.courses} etiqueta={summary.courses === 1 ? 'curso' : 'cursos'} />
        <Cifra valor={summary.completedLessons} etiqueta={summary.completedLessons === 1 ? 'lección' : 'lecciones'} />
        <Cifra
          valor={porcentaje}
          etiqueta="aciertos"
          accesible={accuracy.percentage === null ? 'Aciertos: aún sin dato' : `${accuracy.percentage} por ciento de aciertos`}
        />
      </View>
      <Nota tono={accuracy.status === 'error' ? 'error' : 'suave'}>{avisoAciertos(accuracy)}</Nota>
      {accuracy.status === 'error' ? <Boton titulo="Reintentar" icono="refresh" variante="secundario" onPress={recargar} /> : null}

      <View style={{ marginTop: 4 }}>
        <Grupo>
          {secciones.map((seccion, i) => {
            const visual = ICONOS_SECCION[seccion.id] ?? { icono: 'circle', tono: 'gris' };
            return (
              <Fila
                key={seccion.id}
                icono={visual.icono}
                tono={visual.tono}
                titulo={seccion.title}
                detalle={seccion.id === 'privacy' ? 'Qué datos se guardan y quién los recibe' : seccion.subtitle}
                derecha={seccion.id === 'notifications' && datos.avisos
                  ? (datos.avisos.enabled ? 'Activados' : 'Desactivados')
                  : undefined}
                onPress={() => router.push(RUTAS[seccion.id])}
                ultima={i === secciones.length - 1}
              />
            );
          })}
        </Grupo>
      </View>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 8 },
  nombre: { fontSize: 24, fontWeight: '800', color: colores.texto, letterSpacing: -0.5 },
  suave: { ...letra.cuerpo, color: colores.textoSuave },
  cifras: { flexDirection: 'row', gap: 10 },
});
