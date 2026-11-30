import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Boton } from '../../componentes/Boton.js';
import { Cargando, ErrorConReintento } from '../../componentes/Estados.js';
import { Baldosa, Fila, Grupo } from '../../componentes/Lista.js';
import { Icono } from '../../componentes/Icono.js';
import { animarLayout, NATIVO } from '../../componentes/movimiento.js';
import { Etiqueta } from '../../componentes/Piezas.js';
import { vibrar } from '../../haptica.js';
import { Confirmacion, Nota } from '../../componentes/perfil/Piezas.js';
import { Subpantalla } from '../../componentes/perfil/Subpantalla.js';
import { useCarga } from '../../componentes/useCarga.js';
import { useSesion } from '../../sesion.js';
import { colores, letra, medidas, sombras } from '../../tema.js';

/**
 * Lo mismo que devuelve `getPrivacy`, contado para alumnos (hay menores). Dónde se guarda y
 * quién lo recibe siguen saliendo del servicio, que conoce los almacenes montados.
 */
const SENCILLO = {
  identity: {
    icono: 'user',
    titulo: 'Tu cuenta',
    que: 'Tu usuario, tu contraseña cifrada y tu nombre y apellidos.',
    paraQue: 'Para que puedas entrar y ver tu nombre en la app.',
  },
  profile: {
    icono: 'sliders',
    titulo: 'Tus ajustes',
    que: 'Lo que eliges en Perfil, como si quieres recibir avisos.',
    paraQue: 'Para recordar lo que has elegido.',
  },
  courses: {
    icono: 'book',
    titulo: 'Tu progreso',
    que: 'Las lecciones que has terminado y el segundo del vídeo donde te quedaste.',
    paraQue: 'Para que sigas donde lo dejaste, también desde otro móvil.',
  },
  assessments: {
    icono: 'rev',
    titulo: 'Tus respuestas en los tests',
    que: 'Qué opción elegiste en cada pregunta y si acertaste.',
    paraQue: 'Para calcular tu % de aciertos y preparar tu repaso con lo que fallaste.',
  },
  certificates: {
    icono: 'trophy',
    titulo: 'Tus certificados',
    que: 'Tu nombre y apellidos, el curso, el emisor, las fechas de finalización y emisión, el estado y el código con clave pública.',
    paraQue: 'Para acreditar que has terminado un curso. Con el código que compartas, el administrador comprueba la firma y ve el emisor, tu nombre y apellidos, el curso, las fechas y el estado.',
  },
  tutor: {
    icono: 'chat',
    titulo: 'Tu chat con el tutor digital',
    que: 'Las preguntas que le haces al tutor digital y sus respuestas.',
    paraQue: 'Para que puedas releer la conversación. El servidor solo cuenta cuántos mensajes envías al día (hasta 20); no guarda el texto.',
  },
};

/** Los recuentos del panel no pasan por Perfil (van sin cuenta), pero también se cuentan. */
const RECUENTOS = {
  icono: 'chart',
  titulo: 'Recuentos anónimos',
  que: 'Cuando fallas una pregunta o repasas un trozo de vídeo, se suma 1 a un contador de ese trozo.',
  paraQue: 'Para que los tutores de 480 vean qué partes cuestan más y mejoren las explicaciones.',
  donde: 'En el servidor de 480 Academy, sin tu nombre, tu cuenta, tu móvil ni la hora exacta.',
  quien: 'Los tutores de 480, en su panel.',
  borrar: 'No hace falta: no está unido a ti.',
};

const NOMBRE_ALCANCE = { profile: 'Tus ajustes', tutor: 'Chat con el tutor digital' };
const ICONO_ALCANCE = { profile: 'sliders', tutor: 'chat' };
const DESCRIPCION_ALCANCE = {
  profile: 'Borra lo que has elegido en Perfil, como los avisos. Vuelven a quedar desactivados.',
  tutor: 'Borra la conversación con el tutor digital guardada en este móvil.',
};
const SE_CONSERVA = 'Se conservan tu cuenta, tu progreso, tus respuestas en los tests y tus certificados.';

const ETIQUETA_RESULTADO = {
  deleted: { texto: 'Borrado', tono: 'verde', icono: 'check' },
  empty: { texto: 'Ya estaba vacío', tono: 'gris', icono: 'check' },
  unavailable: { texto: 'No disponible', tono: 'gris' },
  error: { texto: 'No se pudo', tono: 'rojo', icono: 'x' },
};

/** «En SQLite de la API…» → palabras de alumno. Si no lo reconoce, deja el texto del servicio. */
function donde(storage) {
  if (/AsyncStorage/i.test(storage)) return 'Solo en este móvil.';
  if (/API de 480/i.test(storage)) return 'En el servidor de 480 Academy.';
  return storage;
}

function quien(recipients) {
  if (recipients.length === 0) return 'Nadie más.';
  return recipients.map((r) => r.replace(/^API de 480 Academy/, 'El servidor de 480 Academy')).join('\n');
}

/**
 * Ficha plegable de un dato: título y una línea con qué se guarda; al tocarla, el detalle
 * (para qué, dónde, quién lo recibe y si se puede borrar). Toda la información sigue ahí,
 * pero la pantalla ya no es un muro de texto.
 */
function FichaDato({ icono, titulo, que, paraQue, dondeTexto, quienTexto, borrar }) {
  const [abierta, setAbierta] = useState(false);
  const giro = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(giro, { toValue: abierta ? 1 : 0, duration: 220, useNativeDriver: NATIVO }).start();
  }, [abierta, giro]);
  const rotate = giro.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: abierta }}
      accessibilityLabel={`${titulo}. ${abierta ? 'Ocultar' : 'Ver'} detalles`}
      onPress={() => {
        vibrar('seleccion');
        animarLayout();
        setAbierta((a) => !a);
      }}
      style={({ pressed }) => [estilos.ficha, sombras.tarjeta, pressed && { backgroundColor: '#FBFBFD' }]}
    >
      <View style={estilos.fichaCabecera}>
        <Baldosa icono={icono} tono="suave" tamano={34} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={estilos.fichaTitulo}>{titulo}</Text>
          <Text style={estilos.resumen} numberOfLines={abierta ? undefined : 1}>{que}</Text>
        </View>
        <Animated.View style={{ transform: [{ rotate }] }}>
          <Icono nombre="chevDown" tamano={18} color={colores.textoTenue} grosor={2.2} />
        </Animated.View>
      </View>
      {abierta ? (
        <View style={estilos.metadatos}>
          {[['Para qué', paraQue], ['Dónde se guarda', dondeTexto], ['Quién lo recibe', quienTexto], ['¿Lo puedo borrar?', borrar]]
            .map(([etiqueta, valor]) => (
              <View key={etiqueta} style={{ gap: 1 }}>
                <Text style={estilos.etiqueta}>{etiqueta}</Text>
                <Text style={estilos.valor}>{valor}</Text>
              </View>
            ))}
        </View>
      ) : null}
    </Pressable>
  );
}

/** Mis datos y privacidad: qué se guarda, para qué y quién lo recibe, y borrado por partes (#3). */
export default function Privacidad() {
  const { servicios, studentId } = useSesion();
  const { datos, error, cargando, recargar } = useCarga(
    () => servicios.profile.getPrivacy(studentId),
    [studentId],
  );
  const [pendiente, setPendiente] = useState(null);
  const [borrando, setBorrando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [fallo, setFallo] = useState(null);

  if (cargando) return <Subpantalla titulo="Mis datos"><Cargando /></Subpantalla>;
  if (error) return <Subpantalla titulo="Mis datos"><ErrorConReintento error={error} onReintentar={recargar} /></Subpantalla>;

  const borrables = datos.deletionScopes.filter((alcance) => alcance.available);
  const sePuedeBorrar = (id) => borrables.some((alcance) => alcance.id === id);
  const filas = datos.data.filter((fila) => fila.status === 'active' && SENCILLO[fila.id]);

  async function borrar(scopes) {
    setBorrando(true);
    setFallo(null);
    try {
      const salida = await servicios.profile.deletePrivacyData(studentId, scopes);
      // Al reintentar una parte, se conserva el resultado de las demás.
      setResultado((previo) => {
        const otros = (previo ?? []).filter((r) => !scopes.includes(r.scope));
        return [...otros, ...salida.results];
      });
      setPendiente(null);
    } catch (problema) {
      setFallo(problema.message ?? 'No se ha podido borrar. Inténtalo de nuevo.');
    } finally {
      setBorrando(false);
    }
  }

  const tituloConfirmacion = pendiente?.length > 1
    ? '¿Borrar tus ajustes y el chat con el tutor?'
    : `¿Borrar ${pendiente?.[0] === 'tutor' ? 'el chat con el tutor digital' : 'tus ajustes'}?`;

  return (
    <Subpantalla titulo="Mis datos">
      <Text style={estilos.intro}>
        Qué datos guarda la app sobre ti. Toca cada uno para ver para qué sirve y quién lo recibe. Algunos los puedes borrar al final.
      </Text>

      {filas.map((fila) => {
        const texto = SENCILLO[fila.id];
        const borrarTexto = fila.id === 'profile' || fila.id === 'tutor'
          ? (sePuedeBorrar(fila.id) ? 'Sí, más abajo.' : fila.deletion)
          : fila.id === 'certificates' ? fila.deletion : 'Desde la app, no.';
        return (
          <FichaDato
            key={fila.id}
            icono={texto.icono}
            titulo={texto.titulo}
            que={texto.que}
            paraQue={texto.paraQue}
            dondeTexto={donde(fila.storage)}
            quienTexto={quien(fila.recipients)}
            borrar={borrarTexto}
          />
        );
      })}
      <FichaDato
        icono={RECUENTOS.icono}
        titulo={RECUENTOS.titulo}
        que={RECUENTOS.que}
        paraQue={RECUENTOS.paraQue}
        dondeTexto={RECUENTOS.donde}
        quienTexto={RECUENTOS.quien}
        borrar={RECUENTOS.borrar}
      />

      <Grupo titulo="Qué recibe la inteligencia artificial">
        <View style={estilos.bloque}>
          <Text style={estilos.cuerpo}>
            Al tutor digital le llegan tu pregunta, los últimos mensajes y la lección. Nunca tu nombre, tu usuario ni tu identificador.
          </Text>
          <Text style={estilos.valor}>
            Antes de enviarla, el servidor quita emails, teléfonos y DNI que escribas por error. Qué modelo usará el tutor está por definir; en la demo responde con frases del propio curso.
          </Text>
          <Text style={estilos.valor}>
            Para preparar el curso (trozos, shorts y preguntas), una IA leyó solo el material del curso, nunca datos de alumnos.
          </Text>
        </View>
      </Grupo>

      {/* Al pedir un borrado, la confirmación ocupa el sitio del grupo: se ve donde se ha pulsado. */}
      {pendiente ? (
        <Confirmacion
          titulo={tituloConfirmacion}
          texto={pendiente.map((id) => DESCRIPCION_ALCANCE[id]).join(' ')}
          aviso={`${SE_CONSERVA} No se puede deshacer.`}
          confirmar="Sí, borrar"
          cargando={borrando}
          onConfirmar={() => borrar(pendiente)}
          onCancelar={() => setPendiente(null)}
        />
      ) : (
        <Grupo titulo="Borrar mis datos">
          {borrables.map((alcance, i) => (
            <Fila
              key={alcance.id}
              icono={ICONO_ALCANCE[alcance.id] ?? 'trash'}
              tono="rojo"
              titulo={NOMBRE_ALCANCE[alcance.id] ?? alcance.label}
              detalle={DESCRIPCION_ALCANCE[alcance.id] ?? alcance.description}
              onPress={() => { setPendiente([alcance.id]); setFallo(null); }}
              ultima={i === borrables.length - 1 && borrables.length < 2}
            />
          ))}
          {borrables.length > 1 ? (
            <Fila
              icono="trash"
              tono="rojo"
              destructiva
              titulo="Borrar las dos cosas"
              onPress={() => { setPendiente(borrables.map((a) => a.id)); setFallo(null); }}
              ultima
            />
          ) : null}
        </Grupo>
      )}
      {pendiente ? null : <Nota>{SE_CONSERVA}</Nota>}
      {fallo ? <Nota tono="error">{fallo}</Nota> : null}

      {resultado ? (
        <Grupo titulo="Resultado">
          {resultado.map((r, i) => {
            const marca = ETIQUETA_RESULTADO[r.status] ?? { texto: r.status, tono: 'gris' };
            return (
              <View key={r.scope}>
                <Fila
                  titulo={NOMBRE_ALCANCE[r.scope] ?? r.scope}
                  detalle={r.message}
                  derecha={<Etiqueta texto={marca.texto} tono={marca.tono} icono={marca.icono} />}
                  ultima={i === resultado.length - 1 && r.status !== 'error'}
                />
                {r.status === 'error' ? (
                  <View style={{ paddingHorizontal: 16, paddingBottom: 14 }}>
                    <Boton
                      titulo="Reintentar"
                      icono="refresh"
                      compacto
                      cargando={borrando}
                      onPress={() => borrar([r.scope])}
                    />
                  </View>
                ) : null}
              </View>
            );
          })}
        </Grupo>
      ) : null}
    </Subpantalla>
  );
}

const estilos = StyleSheet.create({
  intro: { ...letra.cuerpo, color: colores.textoSuave, lineHeight: 21 },
  ficha: {
    backgroundColor: colores.superficie,
    borderRadius: medidas.radio,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  fichaCabecera: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  fichaTitulo: { fontSize: 16, lineHeight: 21, fontWeight: '700', color: colores.texto },
  resumen: { fontSize: 14, lineHeight: 19, color: colores.textoSuave },
  cuerpo: { ...letra.cuerpo, color: colores.texto, lineHeight: 21 },
  metadatos: { gap: 8, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colores.linea },
  etiqueta: { fontSize: 11, fontWeight: '700', color: colores.textoTenue, textTransform: 'uppercase', letterSpacing: 0.4 },
  valor: { fontSize: 14, color: colores.textoSuave, lineHeight: 20 },
  bloque: { padding: 16, gap: 10 },
});
