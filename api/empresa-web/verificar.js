const sesion = document.getElementById('sesion');
const consulta = document.getElementById('consulta');
const verificacion = document.getElementById('verificacion');
const usuario = document.getElementById('usuario');
const clave = document.getElementById('clave');
const codigo = document.getElementById('codigo');
const aviso = document.getElementById('aviso');
const resultado = document.getElementById('resultado');
const titulo = document.getElementById('titulo-resultado');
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

function borrarResultado() {
  resultado.hidden = true;
  for (const campo of Object.values(campos)) campo.textContent = '';
}

function cerrarSesion() {
  token = undefined;
  verificacion.reset();
  sesion.reset();
  borrarResultado();
  aviso.textContent = '';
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
  aviso.textContent = '';
  try {
    const respuesta = await enviar('/empresa/sesion', { usuario: usuario.value, contraseña: clave.value });
    if (respuesta.status === 200) {
      token = respuesta.datos.token;
      sesion.hidden = true;
      sesion.reset();
      consulta.hidden = false;
      codigo.focus();
    } else {
      aviso.textContent = respuesta.status < 500 ? respuesta.datos.message : 'No se ha podido iniciar sesión.';
    }
  } catch {
    aviso.textContent = 'No se ha podido iniciar sesión. Inténtalo de nuevo.';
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
  aviso.textContent = 'Verificando…';
  try {
    const respuesta = await enviar('/empresa/verificaciones', { codigo: codigo.value }, sesionAlConsultar);
    if (token !== sesionAlConsultar) return;
    if (respuesta.status === 200) {
      const ficha = respuesta.datos;
      campos.estado.textContent = ficha.status === 'vigente' ? 'Vigente' : 'Revocado';
      campos.emisor.textContent = ficha.issuer;
      campos.titular.textContent = ficha.holderName;
      campos.curso.textContent = ficha.title;
      campos.finalizacion.textContent = ficha.completedAt ? fecha.format(new Date(ficha.completedAt)) : 'Fecha no registrada';
      campos.fecha.textContent = fecha.format(new Date(ficha.issuedAt));
      resultado.hidden = false;
      aviso.textContent = '';
      titulo.focus();
      return;
    }
    if (respuesta.status === 401 || respuesta.status === 403) {
      cerrarSesion();
      usuario.focus();
    }
    aviso.textContent = respuesta.status < 500 ? respuesta.datos.message : 'No se ha podido verificar. Inténtalo de nuevo.';
  } catch {
    if (token === sesionAlConsultar) aviso.textContent = 'No se ha podido verificar. Inténtalo de nuevo.';
  } finally {
    boton.disabled = false;
  }
});

document.getElementById('salir').addEventListener('click', () => {
  cerrarSesion();
  usuario.focus();
});
