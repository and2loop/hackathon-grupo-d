const sesion = document.getElementById('sesion');
const consulta = document.getElementById('consulta');
const verificacion = document.getElementById('verificacion');
const usuario = document.getElementById('usuario');
const clave = document.getElementById('clave');
const codigo = document.getElementById('codigo');
const aviso = document.getElementById('aviso');
const resultado = document.getElementById('resultado');
const titulo = document.getElementById('titulo-resultado');
const limpiar = document.getElementById('limpiar');
const campos = {
  estado: document.getElementById('estado'),
  emisor: document.getElementById('emisor'),
  titular: document.getElementById('titular'),
  curso: document.getElementById('curso'),
  finalizacion: document.getElementById('finalizacion'),
  fecha: document.getElementById('fecha'),
};
const fecha = new Intl.DateTimeFormat('es-ES', { dateStyle: 'long', timeZone: 'UTC' });
let token;

function mostrarAviso(texto, esError = false) {
  aviso.textContent = texto;
  if (esError && texto) aviso.dataset.tono = 'error';
  else delete aviso.dataset.tono;
}

function borrarResultado() {
  resultado.hidden = true;
  delete campos.estado.dataset.estado;
  for (const campo of Object.values(campos)) campo.textContent = '';
}

function cerrarSesion() {
  token = undefined;
  verificacion.reset();
  sesion.reset();
  borrarResultado();
  mostrarAviso('');
  consulta.hidden = true;
  sesion.hidden = false;
}

async function enviar(ruta, datos, autorizacion) {
  const headers = { 'Content-Type': 'application/json' };
  if (autorizacion) headers.Authorization = `Bearer ${autorizacion}`;
  const respuesta = await fetch(ruta, {
    method: 'POST', headers, body: JSON.stringify(datos), cache: 'no-store', signal: AbortSignal.timeout(10_000),
  });
  return { status: respuesta.status, datos: await respuesta.json() };
}

sesion.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const boton = evento.submitter;
  boton.disabled = true;
  mostrarAviso('');
  try {
    const respuesta = await enviar('/empresa/sesion', { usuario: usuario.value, contraseña: clave.value });
    if (respuesta.status === 200) {
      token = respuesta.datos.token;
      sesion.hidden = true;
      sesion.reset();
      consulta.hidden = false;
      codigo.focus();
    } else {
      mostrarAviso(respuesta.status < 500 ? respuesta.datos.message : 'No se ha podido iniciar sesión.', true);
    }
  } catch {
    mostrarAviso('No se ha podido iniciar sesión. Inténtalo de nuevo.', true);
  } finally {
    clave.value = '';
    boton.disabled = false;
  }
});

verificacion.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const boton = evento.submitter;
  const sesionAlConsultar = token;
  boton.disabled = true;
  borrarResultado();
  mostrarAviso('Verificando…');
  try {
    const respuesta = await enviar('/empresa/verificaciones', { codigo: codigo.value }, sesionAlConsultar);
    if (token !== sesionAlConsultar) return;
    if (respuesta.status === 200) {
      const ficha = respuesta.datos;
      const esVigente = ficha.status === 'vigente';
      campos.estado.textContent = esVigente ? 'Vigente' : 'Revocado';
      campos.estado.dataset.estado = esVigente ? 'vigente' : 'revocado';
      campos.emisor.textContent = ficha.issuer;
      campos.titular.textContent = ficha.holderName;
      campos.curso.textContent = ficha.title;
      campos.finalizacion.textContent = ficha.completedAt ? fecha.format(new Date(ficha.completedAt)) : 'Fecha no registrada';
      campos.fecha.textContent = fecha.format(new Date(ficha.issuedAt));
      resultado.hidden = false;
      mostrarAviso('');
      titulo.focus();
      return;
    }
    if (respuesta.status === 401 || respuesta.status === 403) {
      cerrarSesion();
      usuario.focus();
    }
    mostrarAviso(
      respuesta.status < 500 ? respuesta.datos.message : 'No se ha podido verificar. Inténtalo de nuevo.',
      true,
    );
  } catch {
    if (token === sesionAlConsultar) mostrarAviso('No se ha podido verificar. Inténtalo de nuevo.', true);
  } finally {
    boton.disabled = false;
  }
});

limpiar?.addEventListener('click', () => {
  verificacion.reset();
  borrarResultado();
  mostrarAviso('');
  codigo.focus();
});

document.getElementById('salir').addEventListener('click', () => {
  cerrarSesion();
  usuario.focus();
});
