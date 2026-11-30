const desde = document.querySelector('#desde');
const estado = document.querySelector('#estado');
const simulacion = document.querySelector('#simulacion');
const resumenPeriodo = document.querySelector('#resumen-periodo');
const resumenTramos = document.querySelector('#resumen-tramos');
const resumenTexto = document.querySelector('#resumen-texto');
const resumenVacio = document.querySelector('#resumen-vacio');
const kpiFallos = document.querySelector('#kpi-fallos');
const kpiFallosSub = document.querySelector('#kpi-fallos-sub');
const kpiSaltos = document.querySelector('#kpi-saltos');
const kpiSaltosSub = document.querySelector('#kpi-saltos-sub');
const kpiCritico = document.querySelector('#kpi-critico');
const kpiCriticoSub = document.querySelector('#kpi-critico-sub');
const kpiMuestra = document.querySelector('#kpi-muestra');
const kpiMuestraSub = document.querySelector('#kpi-muestra-sub');
const boton7 = document.querySelector('#dias-7');
const boton30 = document.querySelector('#dias-30');
const botonTodo = document.querySelector('#todo');
const botonesAtajo = [boton7, boton30, botonTodo];

const formato = new Intl.NumberFormat('es-ES', { useGrouping: 'always' });
const primerasFilas = 5;
const rankings = [
  { clave: 'tramosMasFallados', id: 'fallos', etiqueta: 'fallos' },
  { clave: 'leccionesMasSaltadas', id: 'saltos', etiqueta: 'saltos' },
].map(({ clave, id, etiqueta }) => ({
  clave, id, etiqueta,
  lista: document.getElementById(id),
  vacio: document.getElementById(`${id}-vacio`),
  mas: document.getElementById(`mas-${id}`),
  badge: document.getElementById(`${id}-total-badge`),
}));

let consulta;
let ultimaRespuesta;
let consultaResumen;
let ultimoResumen;

function crearFila(fila, indice, maximo, etiqueta) {
  const elemento = document.createElement('li');
  if (indice === 0) elemento.className = 'fila-ranking-1';

  const top = document.createElement('div');
  top.className = 'fila-top';

  const izquierda = document.createElement('div');
  izquierda.className = 'fila-izq';

  const posicion = document.createElement('span');
  posicion.className = 'posicion';
  posicion.textContent = String(indice + 1);

  const texto = document.createElement('div');
  texto.className = 'fila-texto';

  const titulo = document.createElement(fila.videoUrl ? 'a' : 'span');
  if (fila.videoUrl) {
    titulo.href = fila.videoUrl;
    titulo.target = '_blank';
    titulo.rel = 'noopener noreferrer';
  }
  titulo.className = 'fila-titulo';
  titulo.textContent = fila.segmentTitle ?? fila.lessonTitle;

  const detalle = document.createElement('span');
  detalle.className = 'fila-detalle';
  detalle.textContent = fila.minuto
    ? `${fila.lessonTitle} · min ${fila.minuto}`
    : `Lección ${fila.lessonId}`;
  if (fila.simulado) detalle.textContent += ' · Incluye simulación';

  const contador = document.createElement('span');
  contador.className = 'contador';
  contador.textContent = `${formato.format(fila.cuenta)} ${etiqueta}`;

  const barra = document.createElement('progress');
  barra.className = 'barra';
  barra.max = Math.max(maximo, 1);
  barra.value = fila.cuenta;
  barra.setAttribute('aria-label', `${fila.cuenta} ${etiqueta}`);

  texto.append(titulo, detalle);
  izquierda.append(posicion, texto);
  top.append(izquierda, contador);
  elemento.append(top, barra);
  return elemento;
}

function pintarKpis(datos) {
  const fallos = datos.tramosMasFallados;
  const saltos = datos.leccionesMasSaltadas;
  const totalFallos = fallos.reduce((suma, f) => suma + f.cuenta, 0);
  const totalSaltos = saltos.reduce((suma, f) => suma + f.cuenta, 0);

  kpiFallos.textContent = formato.format(totalFallos);
  kpiFallosSub.textContent = fallos.length === 1
    ? 'en 1 tramo con ≥5 fallos'
    : `en ${formato.format(fallos.length)} tramos con ≥5 fallos`;

  kpiSaltos.textContent = formato.format(totalSaltos);
  kpiSaltosSub.textContent = saltos.length === 1
    ? 'en 1 lección con ≥5 saltos'
    : `en ${formato.format(saltos.length)} lecciones con ≥5 saltos`;

  if (fallos.length > 0) {
    const top = fallos[0];
    kpiCritico.textContent = top.segmentTitle;
    kpiCriticoSub.textContent = `${top.lessonId} · min ${top.minuto} · ${formato.format(top.cuenta)} fallos`;
  } else {
    kpiCritico.textContent = 'Sin alertas';
    kpiCriticoSub.textContent = 'Ningún tramo llega a 5 fallos';
  }

  if (datos.alumnosSimulados !== null) {
    kpiMuestra.textContent = formato.format(datos.alumnosSimulados);
    kpiMuestraSub.textContent = 'Alumnos simulados + vivo';
  } else {
    kpiMuestra.textContent = 'En vivo';
    kpiMuestraSub.textContent = 'Solo eventos reales';
  }
}

function pintar(datos) {
  simulacion.hidden = datos.alumnosSimulados === null;
  simulacion.textContent = datos.alumnosSimulados === null ? ''
    : `Demo · Datos simulados de ${formato.format(datos.alumnosSimulados)} alumnos. Los eventos recibidos desde la app se suman en directo.`;

  pintarKpis(datos);

  for (const ranking of rankings) {
    const filas = datos[ranking.clave];
    const maximo = filas.length > 0 ? filas[0].cuenta : 1;
    const elementos = filas.map((fila, indice) => crearFila(fila, indice, maximo, ranking.etiqueta));
    ranking.lista.replaceChildren(...elementos.slice(0, primerasFilas));
    ranking.mas.querySelector('ol').replaceChildren(...elementos.slice(primerasFilas));
    ranking.mas.hidden = elementos.length <= primerasFilas;
    ranking.vacio.hidden = filas.length > 0;
    ranking.badge.hidden = filas.length === 0;
    if (filas.length > 0) {
      ranking.badge.textContent = `${formato.format(filas.length)} ${ranking.id === 'fallos' ? 'tramos' : 'lecciones'}`;
    }
  }
}

function mostrarEstado(mensaje) {
  if (estado.textContent !== mensaje) estado.textContent = mensaje;
}

/** @param {string} iso Fecha AAAA-MM-DD en UTC */
function fechaLegible(iso) {
  return new Date(`${iso}T00:00:00.000Z`).toLocaleDateString('es-ES');
}

function pintarResumen(datos) {
  const hayTexto = typeof datos.texto === 'string' && datos.tramos.length > 0;
  resumenVacio.hidden = hayTexto;
  resumenPeriodo.hidden = !hayTexto;
  resumenTramos.hidden = !hayTexto;
  resumenTexto.hidden = !hayTexto;
  if (!hayTexto) {
    resumenPeriodo.textContent = '';
    resumenTramos.replaceChildren();
    resumenTexto.textContent = '';
    return;
  }
  resumenPeriodo.textContent = `Del ${fechaLegible(datos.periodo.desde)} al ${fechaLegible(datos.periodo.hasta)}`;
  const tarjetas = datos.tramos.map((tramo, indice) => {
    const tarjeta = document.createElement('div');
    tarjeta.className = 'resumen-chip';

    const top = document.createElement('div');
    top.className = 'resumen-chip-top';
    const puesto = document.createElement('span');
    puesto.textContent = `#${indice + 1} · min ${tramo.minuto}`;
    const cuenta = document.createElement('span');
    cuenta.textContent = `${formato.format(tramo.cuenta)} fallos`;
    top.append(puesto, cuenta);

    const titulo = document.createElement('p');
    titulo.className = 'resumen-chip-titulo';
    titulo.textContent = tramo.segmentTitle;

    const meta = document.createElement('p');
    meta.className = 'resumen-chip-meta';
    meta.textContent = tramo.lessonTitle;

    tarjeta.append(top, titulo, meta);
    return tarjeta;
  });
  resumenTramos.replaceChildren(...tarjetas);
  resumenTexto.textContent = datos.texto;
}

function borrarResumen() {
  consultaResumen?.abort();
  consultaResumen = undefined;
  ultimoResumen = undefined;
  resumenPeriodo.hidden = true;
  resumenTramos.hidden = true;
  resumenTexto.hidden = true;
  resumenVacio.hidden = true;
  resumenPeriodo.textContent = '';
  resumenTramos.replaceChildren();
  resumenTexto.textContent = '';
}

// El resumen usa IA: se pide al cargar y al cambiar de periodo, no en el sondeo de dos segundos.
async function actualizarResumen() {
  if (consultaResumen) return;
  const controlador = new AbortController();
  consultaResumen = controlador;
  try {
    const parametros = new URLSearchParams();
    if (desde.value) parametros.set('desde', desde.value);
    const respuesta = await fetch(`/resumen?${parametros}`, { signal: controlador.signal });
    if (!respuesta.ok) throw new Error('Consulta fallida');
    const texto = await respuesta.text();
    if (controlador.signal.aborted) return;
    if (texto !== ultimoResumen) {
      pintarResumen(JSON.parse(texto));
      ultimoResumen = texto;
    }
  } catch {
    if (consultaResumen === controlador) {
      ultimoResumen = undefined;
      resumenPeriodo.hidden = true;
      resumenTramos.hidden = true;
      resumenVacio.hidden = true;
      resumenTexto.hidden = false;
      resumenTexto.textContent = 'No se pudo generar el resumen. Cambia el periodo para volver a intentarlo.';
    }
  } finally {
    if (consultaResumen === controlador) consultaResumen = undefined;
  }
}

async function actualizar() {
  if (consulta) return;
  const controlador = new AbortController();
  consulta = controlador;
  const espera = setTimeout(() => controlador.abort(), 5000);
  try {
    const parametros = new URLSearchParams();
    if (desde.value) parametros.set('desde', desde.value);
    const respuesta = await fetch(`/estadisticas?${parametros}`, { signal: controlador.signal });
    if (!respuesta.ok) throw new Error('Consulta fallida');
    const texto = await respuesta.text();
    if (controlador.signal.aborted) return;
    if (texto !== ultimaRespuesta) {
      pintar(JSON.parse(texto));
      ultimaRespuesta = texto;
    }
    mostrarEstado('Actualización en directo');
  } catch {
    if (consulta === controlador) mostrarEstado('No se pudo actualizar. Reintentando…');
  } finally {
    clearTimeout(espera);
    if (consulta === controlador) consulta = undefined;
  }
}

function marcarAtajo(activo) {
  for (const boton of botonesAtajo) boton.classList.toggle('activo', boton === activo);
}

function fechaHaceDias(dias) {
  const ahora = new Date();
  ahora.setUTCDate(ahora.getUTCDate() - (dias - 1));
  return ahora.toISOString().slice(0, 10);
}

function cambiarPeriodo() {
  consulta?.abort();
  consulta = undefined;
  ultimaRespuesta = undefined;
  simulacion.hidden = true;
  borrarResumen();
  for (const ranking of rankings) {
    ranking.lista.replaceChildren();
    ranking.mas.hidden = true;
    ranking.vacio.hidden = true;
    ranking.badge.hidden = true;
  }
  mostrarEstado('Cargando recuentos…');
  void actualizar();
  void actualizarResumen();
}

document.querySelector('#filtros').addEventListener('submit', (evento) => evento.preventDefault());
desde.addEventListener('change', () => {
  marcarAtajo(desde.value ? null : botonTodo);
  cambiarPeriodo();
});
boton7.addEventListener('click', () => {
  desde.value = fechaHaceDias(7);
  marcarAtajo(boton7);
  cambiarPeriodo();
});
boton30.addEventListener('click', () => {
  desde.value = fechaHaceDias(30);
  marcarAtajo(boton30);
  cambiarPeriodo();
});
botonTodo.addEventListener('click', () => {
  desde.value = '';
  marcarAtajo(botonTodo);
  cambiarPeriodo();
});

void actualizar();
void actualizarResumen();
setInterval(actualizar, 2000);
