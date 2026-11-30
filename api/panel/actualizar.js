const desde = document.querySelector('#desde');
const estado = document.querySelector('#estado');
const simulacion = document.querySelector('#simulacion');
const resumenPeriodo = document.querySelector('#resumen-periodo');
const resumenTexto = document.querySelector('#resumen-texto');
const resumenVacio = document.querySelector('#resumen-vacio');
const formato = new Intl.NumberFormat('es-ES', { useGrouping: 'always' });
const primerasFilas = 5;
const rankings = [
  { clave: 'tramosMasFallados', id: 'fallos', etiqueta: 'fallos' },
  { clave: 'leccionesMasSaltadas', id: 'saltos', etiqueta: 'saltos' },
].map(({ clave, id, etiqueta }) => ({
  clave, etiqueta,
  lista: document.getElementById(id),
  vacio: document.getElementById(`${id}-vacio`),
  mas: document.getElementById(`mas-${id}`),
}));
let consulta;
let ultimaRespuesta;
let consultaResumen;
let ultimoResumen;

function crearFila(fila, etiqueta) {
  const elemento = document.createElement('li');
  const contenido = document.createElement('div');
  const titulo = document.createElement(fila.videoUrl ? 'a' : 'span');
  const detalle = document.createElement('span');
  const contador = document.createElement('span');
  if (fila.videoUrl) {
    titulo.href = fila.videoUrl;
    titulo.target = '_blank';
    titulo.rel = 'noopener noreferrer';
  }
  titulo.className = 'fila-titulo';
  titulo.textContent = fila.segmentTitle ?? fila.lessonTitle;
  detalle.className = 'fila-detalle';
  detalle.textContent = fila.minuto ? `${fila.lessonTitle} · ${fila.minuto}` : `Lección ${fila.lessonId}`;
  if (fila.simulado) detalle.textContent += ' · Incluye simulación';
  contador.className = 'contador';
  contador.textContent = `${formato.format(fila.cuenta)} ${etiqueta}`;
  contenido.append(titulo, detalle);
  elemento.append(contenido, contador);
  return elemento;
}

function pintar(datos) {
  simulacion.hidden = datos.alumnosSimulados === null;
  simulacion.textContent = datos.alumnosSimulados === null ? ''
    : `Demo · Datos simulados de ${formato.format(datos.alumnosSimulados)} alumnos. Los eventos recibidos se suman en directo.`;
  for (const ranking of rankings) {
    const filas = datos[ranking.clave];
    const elementos = filas.map((fila) => crearFila(fila, ranking.etiqueta));
    ranking.lista.replaceChildren(...elementos.slice(0, primerasFilas));
    ranking.mas.querySelector('ol').replaceChildren(...elementos.slice(primerasFilas));
    ranking.mas.hidden = elementos.length <= primerasFilas;
    ranking.vacio.hidden = filas.length > 0;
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
  resumenTexto.hidden = !hayTexto;
  if (!hayTexto) {
    resumenPeriodo.textContent = '';
    resumenTexto.textContent = '';
    return;
  }
  resumenPeriodo.textContent = `Periodo del ${fechaLegible(datos.periodo.desde)} al ${fechaLegible(datos.periodo.hasta)}`;
  resumenTexto.textContent = datos.texto;
}

function borrarResumen() {
  consultaResumen?.abort();
  consultaResumen = undefined;
  ultimoResumen = undefined;
  resumenPeriodo.hidden = true;
  resumenTexto.hidden = true;
  resumenVacio.hidden = true;
  resumenPeriodo.textContent = '';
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
  }
  mostrarEstado('Cargando recuentos…');
  void actualizar();
  void actualizarResumen();
}

document.querySelector('#filtros').addEventListener('submit', (evento) => evento.preventDefault());
desde.addEventListener('change', cambiarPeriodo);
document.querySelector('#todo').addEventListener('click', () => {
  desde.value = '';
  cambiarPeriodo();
});
void actualizar();
void actualizarResumen();
setInterval(actualizar, 2000);
