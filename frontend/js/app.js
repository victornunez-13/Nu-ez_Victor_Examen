'use strict';

const API_BASE = `http://${window.location.hostname}:3000`;

const ESTADOS = [
  'programado',
  'en_vuelo',
  'aterrizado',
  'cancelado'
];

const ETIQUETAS_ESTADO = {
  programado: 'Programado',
  en_vuelo: 'En vuelo',
  aterrizado: 'Aterrizado',
  cancelado: 'Cancelado'
};

const state = {
  vuelos: [],
  cargando: false,
  error: null,
  search: '',
  origen: '',
  destino: '',
  estado: '',
  fecha_desde: '',
  fecha_hasta: ''
};

let idPendienteEliminar = null;
let temporizadorBusqueda = null;

/* ------------------------- Utilidades ------------------------- */

const $ = (selector) => document.querySelector(selector);

const formatoMoneda = new Intl.NumberFormat('es-EC', {
  style: 'currency',
  currency: 'USD'
});

const formatoFecha = new Intl.DateTimeFormat('es-EC', {
  dateStyle: 'medium',
  timeStyle: 'short'
});

function moneda(valor) {
  const numero = Number(valor);
  return formatoMoneda.format(Number.isFinite(numero) ? numero : 0);
}

function formatearFechaHora(valor) {
  if (!valor) return '—';
  const fecha = new Date(String(valor).replace(' ', 'T'));
  if (Number.isNaN(fecha.getTime())) return String(valor);
  return formatoFecha.format(fecha);
}

function aInputDatetimeLocal(valor) {
  if (!valor) return '';
  const texto = String(valor).replace(' ', 'T');
  return texto.length >= 16 ? texto.slice(0, 16) : texto;
}

function aFormatoSql(valor) {
  if (!valor) return '';
  const texto = String(valor).trim().replace('T', ' ');
  return texto.length === 16 ? `${texto}:00` : texto;
}

function escapeHtml(texto) {
  return String(texto ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/** Llamada a la API con manejo uniforme de JSON y códigos de estado. */
async function api(ruta, opciones = {}) {
  const configuracion = {
    headers: { 'Content-Type': 'application/json' },
    ...opciones
  };

  let respuesta;
  try {
    respuesta = await fetch(`${API_BASE}${ruta}`, configuracion);
  } catch (error) {
    return { ok: false, status: 0, data: { message: 'No se pudo conectar con el servidor.' } };
  }

  if (respuesta.status === 204) {
    return { ok: true, status: 204, data: null };
  }

  const texto = await respuesta.text();
  let data = null;
  if (texto) {
    try {
      data = JSON.parse(texto);
    } catch (error) {
      data = null;
    }
  }

  return { ok: respuesta.ok, status: respuesta.status, data };
}

/* ------------------------- Carga de datos ------------------------- */

async function cargarVuelos(silencioso) {
  if (silencioso !== true) {
    state.cargando = true;
    state.error = null;
    renderTabla();
  }

  const parametros = new URLSearchParams();
  if (state.search) parametros.set('search', state.search);
  if (state.origen) parametros.set('origen', state.origen);
  if (state.destino) parametros.set('destino', state.destino);
  if (state.estado) parametros.set('estado', state.estado);
  if (state.fecha_desde) parametros.set('fecha_desde', state.fecha_desde);
  if (state.fecha_hasta) parametros.set('fecha_hasta', state.fecha_hasta);

  const consulta = parametros.toString() ? `?${parametros.toString()}` : '';
  const resultado = await api(`/api/vuelos${consulta}`);

  state.cargando = false;

  if (!resultado.ok || !resultado.data) {
    if (silencioso === true) return;
    state.error = resultado.data?.message || 'Error al consultar los vuelos.';
    state.vuelos = [];
  } else {
    state.error = null;
    const lista = resultado.data.data || [];
    // Ordenar por fecha de salida ascendente
    state.vuelos = lista.sort(
      (a, b) =>
        new Date(String(a.fecha_salida).replace(' ', 'T')) -
        new Date(String(b.fecha_salida).replace(' ', 'T'))
    );
  }

  render();
}

/* ------------------------- Renderizado ------------------------- */

function render() {
  renderStats();
  renderTabla();
  renderContador();
}

function renderStats() {
  const vuelos = state.vuelos;
  const total = vuelos.length;
  const programados = vuelos.filter((v) => v.estado === 'programado').length;
  const capacidadTotal = vuelos.reduce((suma, v) => suma + Number(v.capacidad || 0), 0);
  const aerolineas = new Set(vuelos.map((v) => v.aerolinea)).size;

  if ($('#stat-total')) $('#stat-total').textContent = total;
  if ($('#stat-programados')) $('#stat-programados').textContent = programados;
  if ($('#stat-capacidad')) $('#stat-capacidad').textContent = new Intl.NumberFormat('es-EC').format(capacidadTotal);
  if ($('#stat-aerolineas')) $('#stat-aerolineas').textContent = aerolineas;
}

function hayFiltrosActivos() {
  return Boolean(
    state.search ||
    state.origen ||
    state.destino ||
    state.estado ||
    state.fecha_desde ||
    state.fecha_hasta
  );
}

function renderContador() {
  const elemento = $('#contador-registros');
  if (!elemento) return;

  if (state.cargando) {
    elemento.textContent = 'Cargando registros…';
  } else if (state.error) {
    elemento.textContent = 'No se pudo cargar la información.';
  } else {
    const total = state.vuelos.length;
    const texto = total === 1 ? 'vuelo registrado' : 'vuelos registrados';
    const filtro = hayFiltrosActivos() ? ' (con filtros aplicados)' : '';
    elemento.textContent = `${total} ${texto}${filtro}`;
  }
}

function badgeEstado(estado) {
  switch (estado) {
    case 'programado':
      return { clase: 'badge--cat', texto: ETIQUETAS_ESTADO.programado };
    case 'en_vuelo':
      return { clase: 'badge--low', texto: ETIQUETAS_ESTADO.en_vuelo };
    case 'aterrizado':
      return { clase: 'badge--ok', texto: ETIQUETAS_ESTADO.aterrizado };
    case 'cancelado':
      return { clase: 'badge--out', texto: ETIQUETAS_ESTADO.cancelado };
    default:
      return { clase: 'badge--cat', texto: escapeHtml(estado) };
  }
}

function renderTabla() {
  const tbody = $('#tbody');
  if (!tbody) return;

  if (state.cargando) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="estado">
          <svg class="estado__icono" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <circle cx="12" cy="12" r="9" opacity="0.25"/>
            <path d="M21 12a9 9 0 0 0-9-9" stroke-linecap="round"/>
          </svg>
          Cargando vuelos…
        </td>
      </tr>`;
    return;
  }

  if (state.error) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="estado estado--error">
          <svg class="estado__icono" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
            <circle cx="12" cy="12" r="9"/><path d="M12 8v5"/><path d="M12 16h.01"/>
          </svg>
          ${escapeHtml(state.error)}
        </td>
      </tr>`;
    return;
  }

  if (state.vuelos.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="estado">
          <svg class="estado__icono" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
            <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.2-1.1.7l-1.1 2.2L9 13l-2.5 2.5L4 15l-1 1 3 2 2 3 1-1-.5-2.5L11 15l3.9 6.4 2.2-1.1c.5-.2.8-.6.7-1.1Z"/>
          </svg>
          No hay vuelos que coincidan con la búsqueda.
        </td>
      </tr>`;
    return;
  }

  tbody.innerHTML = state.vuelos
    .map((vuelo) => {
      const badge = badgeEstado(vuelo.estado);
      return `
        <tr>
          <td data-label="N.º Vuelo"><span class="codigo">${escapeHtml(vuelo.numero_vuelo)}</span></td>
          <td data-label="Aerolínea / Ruta">
            <div class="producto__nombre">${escapeHtml(vuelo.aerolinea)}</div>
            <div class="producto__desc">${escapeHtml(vuelo.origen)} → ${escapeHtml(vuelo.destino)}</div>
          </td>
          <td data-label="Salida / Llegada">
            <div class="producto__nombre">${escapeHtml(formatearFechaHora(vuelo.fecha_salida))}</div>
            <div class="producto__desc">Llegada: ${escapeHtml(formatearFechaHora(vuelo.fecha_llegada))}</div>
          </td>
          <td data-label="Estado"><span class="badge ${badge.clase}">${badge.texto}</span></td>
          <td data-label="Capacidad" class="num">${Number(vuelo.capacidad)} asientos</td>
          <td data-label="Precio base" class="num precio">${moneda(vuelo.precio_base)}</td>
          <td class="acciones">
            <button type="button" class="btn-icon" data-accion="editar" data-id="${vuelo.id}" title="Editar vuelo" aria-label="Editar ${escapeHtml(vuelo.numero_vuelo)}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
            </button>
            <button type="button" class="btn-icon" data-accion="eliminar" data-id="${vuelo.id}" title="Eliminar vuelo" aria-label="Eliminar ${escapeHtml(vuelo.numero_vuelo)}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>
            </button>
          </td>
        </tr>`;
    })
    .join('');
}

/* ------------------------- Modales ------------------------- */

function abrirModal(id) {
  document.getElementById(id).hidden = false;
  document.body.style.overflow = 'hidden';
}

function cerrarModal(id) {
  document.getElementById(id).hidden = true;
  document.body.style.overflow = '';
}

function abrirFormulario(vuelo = null) {
  const form = $('#form-vuelo');
  form.reset();
  limpiarErrores();

  $('#input-id').value = vuelo ? vuelo.id : '';
  $('#modal-titulo').textContent = vuelo ? 'Editar vuelo' : 'Nuevo vuelo';
  $('#btn-guardar').textContent = vuelo ? 'Actualizar vuelo' : 'Guardar vuelo';

  if (vuelo) {
    $('#input-numero_vuelo').value = vuelo.numero_vuelo || '';
    $('#input-aerolinea').value = vuelo.aerolinea || '';
    $('#input-origen').value = vuelo.origen || '';
    $('#input-destino').value = vuelo.destino || '';
    $('#input-fecha_salida').value = aInputDatetimeLocal(vuelo.fecha_salida);
    $('#input-fecha_llegada').value = aInputDatetimeLocal(vuelo.fecha_llegada);
    $('#input-estado').value = vuelo.estado || 'programado';
    $('#input-capacidad').value = vuelo.capacidad ?? '';
    $('#input-precio_base').value = vuelo.precio_base ?? '';
  }

  abrirModal('modal-form');
  setTimeout(() => $('#input-numero_vuelo').focus(), 60);
}

/* ------------------------- Validación del Frontend ------------------------- */

function leerFormulario() {
  return {
    numero_vuelo: $('#input-numero_vuelo').value.trim().toUpperCase(),
    aerolinea: $('#input-aerolinea').value.trim(),
    origen: $('#input-origen').value.trim().toUpperCase(),
    destino: $('#input-destino').value.trim().toUpperCase(),
    fecha_salida: aFormatoSql($('#input-fecha_salida').value),
    fecha_llegada: aFormatoSql($('#input-fecha_llegada').value),
    estado: $('#input-estado').value,
    capacidad: $('#input-capacidad').value,
    precio_base: $('#input-precio_base').value
  };
}

function validarFormulario(valores) {
  const errores = {};

  if (!valores.numero_vuelo) {
    errores.numero_vuelo = 'El número de vuelo es obligatorio.';
  } else if (!/^[A-Z]{2}\d{4}$/.test(valores.numero_vuelo)) {
    errores.numero_vuelo = 'Debe tener 6 caracteres en formato AA1234.';
  }

  if (!valores.aerolinea) {
    errores.aerolinea = 'La aerolínea es obligatoria.';
  } else if (valores.aerolinea.length < 2 || valores.aerolinea.length > 60) {
    errores.aerolinea = 'La aerolínea debe tener entre 2 y 60 caracteres.';
  }

  if (!valores.origen) {
    errores.origen = 'El origen es obligatorio.';
  } else if (!/^[A-Z]{3}$/.test(valores.origen)) {
    errores.origen = 'Debe ser un código IATA de 3 letras (ej. UIO).';
  }

  if (!valores.destino) {
    errores.destino = 'El destino es obligatorio.';
  } else if (!/^[A-Z]{3}$/.test(valores.destino)) {
    errores.destino = 'Debe ser un código IATA de 3 letras (ej. GYE).';
  } else if (valores.origen && valores.destino === valores.origen) {
    errores.destino = 'El destino debe ser distinto del origen.';
  }

  const fechaSalida = valores.fecha_salida ? new Date(valores.fecha_salida.replace(' ', 'T')) : null;
  if (!valores.fecha_salida || Number.isNaN(fechaSalida.getTime())) {
    errores.fecha_salida = 'La fecha de salida es obligatoria.';
  }

  const fechaLlegada = valores.fecha_llegada ? new Date(valores.fecha_llegada.replace(' ', 'T')) : null;
  if (!valores.fecha_llegada || Number.isNaN(fechaLlegada.getTime())) {
    errores.fecha_llegada = 'La fecha de llegada es obligatoria.';
  } else if (fechaSalida && !Number.isNaN(fechaSalida.getTime()) && fechaLlegada <= fechaSalida) {
    errores.fecha_llegada = 'La fecha de llegada debe ser posterior a la fecha de salida.';
  }

  if (!valores.estado) {
    errores.estado = 'Seleccione un estado.';
  } else if (!ESTADOS.includes(valores.estado)) {
    errores.estado = 'El estado seleccionado no es válido.';
  }

  const capacidad = Number(valores.capacidad);
  if (valores.capacidad === '') {
    errores.capacidad = 'La capacidad es obligatoria.';
  } else if (!Number.isInteger(capacidad) || capacidad <= 0) {
    errores.capacidad = 'La capacidad debe ser un número entero mayor que cero.';
  }

  const precioBase = Number(valores.precio_base);
  if (valores.precio_base === '') {
    errores.precio_base = 'El precio base es obligatorio.';
  } else if (!Number.isFinite(precioBase)) {
    errores.precio_base = 'El precio base debe ser un número.';
  } else if (precioBase < 0) {
    errores.precio_base = 'El precio base no puede ser negativo.';
  } else if (precioBase > 99999999.99) {
    errores.precio_base = 'El precio base no puede superar 99999999.99.';
  }

  return errores;
}

function mostrarErrores(errores) {
  Object.entries(errores).forEach(([campo, mensaje]) => {
    const campoError = document.querySelector(`[data-error-for="${campo}"]`);
    const input = document.getElementById(`input-${campo}`);
    if (campoError) campoError.textContent = mensaje;
    if (input) input.setAttribute('aria-invalid', 'true');
  });

  const primerError = document.querySelector('[aria-invalid="true"]');
  if (primerError) primerError.focus();
}

function limpiarErrores() {
  document.querySelectorAll('.field-error').forEach((elemento) => {
    elemento.textContent = '';
  });
  document.querySelectorAll('[aria-invalid="true"]').forEach((elemento) => {
    elemento.removeAttribute('aria-invalid');
  });
}

/* ------------------------- Acciones ------------------------- */

async function guardarVuelo(evento) {
  evento.preventDefault();
  limpiarErrores();

  const valores = leerFormulario();
  const errores = validarFormulario(valores);
  if (Object.keys(errores).length > 0) {
    mostrarErrores(errores);
    mostrarToast('error', 'Revise el formulario', 'Hay campos con datos inválidos.');
    return;
  }

  const payload = {
    ...valores,
    capacidad: Number(valores.capacidad),
    precio_base: Number(valores.precio_base)
  };

  const id = $('#input-id').value;
  const boton = $('#btn-guardar');
  const textoOriginal = boton.textContent;
  boton.disabled = true;
  boton.textContent = 'Guardando…';

  const resultado = id
    ? await api(`/api/vuelos/${id}`, { method: 'PUT', body: JSON.stringify(payload) })
    : await api('/api/vuelos', { method: 'POST', body: JSON.stringify(payload) });

  boton.disabled = false;
  boton.textContent = textoOriginal;

  if (!resultado.ok) {
    if (resultado.data?.errors) {
      const mapa = {};
      resultado.data.errors.forEach((error) => {
        mapa[error.field] = error.message;
      });
      mostrarErrores(mapa);
    }
    mostrarToast('error', 'No se pudo guardar', resultado.data?.message || 'Error inesperado del servidor.');
    return;
  }

  cerrarModal('modal-form');
  mostrarToast(
    'exito',
    id ? 'Vuelo actualizado' : 'Vuelo creado',
    resultado.data?.data?.numero_vuelo
      ? `El vuelo ${resultado.data.data.numero_vuelo} se guardó correctamente.`
      : 'El registro se guardó correctamente.'
  );
  await cargarVuelos();
}

function pedirEliminar(id) {
  const vuelo = state.vuelos.find((v) => Number(v.id) === Number(id));
  if (!vuelo) return;

  idPendienteEliminar = vuelo.id;
  $('#confirm-mensaje').innerHTML = `¿Está seguro de que desea eliminar el vuelo <strong>${escapeHtml(
    vuelo.numero_vuelo
  )}</strong> (${escapeHtml(vuelo.origen)} → ${escapeHtml(vuelo.destino)})? Esta acción no se puede deshacer.`;
  abrirModal('modal-confirm');
}

async function confirmarEliminar() {
  if (idPendienteEliminar === null) return;

  const boton = $('#btn-confirmar-eliminar');
  boton.disabled = true;
  boton.textContent = 'Eliminando…';

  const resultado = await api(`/api/vuelos/${idPendienteEliminar}`, { method: 'DELETE' });

  boton.disabled = false;
  boton.textContent = 'Sí, eliminar';

  if (!resultado.ok) {
    mostrarToast('error', 'No se pudo eliminar', resultado.data?.message || 'Error inesperado del servidor.');
    return;
  }

  cerrarModal('modal-confirm');
  mostrarToast('exito', 'Vuelo eliminado', 'El registro se eliminó de la base de datos.');
  idPendienteEliminar = null;
  await cargarVuelos();
}

/* ------------------------- Notificaciones ------------------------- */

function mostrarToast(tipo, titulo, mensaje) {
  const contenedor = $('#toasts');
  const toast = document.createElement('div');
  toast.className = `toast toast--${tipo}`;
  toast.setAttribute('role', 'status');

  const icono =
    tipo === 'exito'
      ? '<svg class="toast__icono" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>'
      : '<svg class="toast__icono" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v5"/><path d="M12 16h.01"/></svg>';

  toast.innerHTML = `${icono}<div class="toast__texto"><strong>${escapeHtml(
    titulo
  )}</strong><span>${escapeHtml(mensaje)}</span></div>`;

  contenedor.appendChild(toast);

  setTimeout(() => {
    toast.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(24px)';
    setTimeout(() => toast.remove(), 220);
  }, 3800);
}

/* ------------------------- Inicialización ------------------------- */

function poblarEstados() {
  const selectFiltro = $('#filtro-estado');
  const selectForm = $('#input-estado');

  ESTADOS.forEach((estado) => {
    const opcion = `<option value="${estado}">${ETIQUETAS_ESTADO[estado]}</option>`;
    if (selectFiltro) selectFiltro.insertAdjacentHTML('beforeend', opcion);
    if (selectForm) selectForm.insertAdjacentHTML('beforeend', opcion);
  });
}

function enlazarEventos() {
  $('#btn-nuevo')?.addEventListener('click', () => abrirFormulario());
  $('#form-vuelo')?.addEventListener('submit', guardarVuelo);

  document.querySelectorAll('[data-cerrar-modal]').forEach((boton) => {
    boton.addEventListener('click', () => cerrarModal(boton.dataset.cerrarModal));
  });

  $('#tbody')?.addEventListener('click', (evento) => {
    const boton = evento.target.closest('button[data-accion]');
    if (!boton) return;

    const id = boton.dataset.id;
    if (boton.dataset.accion === 'editar') {
      const vuelo = state.vuelos.find((v) => Number(v.id) === Number(id));
      if (vuelo) abrirFormulario(vuelo);
    } else if (boton.dataset.accion === 'eliminar') {
      pedirEliminar(id);
    }
  });

  $('#btn-confirmar-eliminar')?.addEventListener('click', confirmarEliminar);

  $('#buscar')?.addEventListener('input', (evento) => {
    clearTimeout(temporizadorBusqueda);
    temporizadorBusqueda = setTimeout(() => {
      state.search = evento.target.value.trim();
      cargarVuelos();
    }, 300);
  });

  $('#filtro-origen')?.addEventListener('input', (evento) => {
    clearTimeout(temporizadorBusqueda);
    temporizadorBusqueda = setTimeout(() => {
      state.origen = evento.target.value.trim().toUpperCase();
      cargarVuelos();
    }, 300);
  });

  $('#filtro-destino')?.addEventListener('input', (evento) => {
    clearTimeout(temporizadorBusqueda);
    temporizadorBusqueda = setTimeout(() => {
      state.destino = evento.target.value.trim().toUpperCase();
      cargarVuelos();
    }, 300);
  });

  $('#filtro-estado')?.addEventListener('change', (evento) => {
    state.estado = evento.target.value;
    cargarVuelos();
  });

  $('#filtro-fecha-desde')?.addEventListener('change', (evento) => {
    state.fecha_desde = evento.target.value;
    cargarVuelos();
  });

  $('#filtro-fecha-hasta')?.addEventListener('change', (evento) => {
    state.fecha_hasta = evento.target.value;
    cargarVuelos();
  });

  $('#btn-limpiar')?.addEventListener('click', () => {
    state.search = '';
    state.origen = '';
    state.destino = '';
    state.estado = '';
    state.fecha_desde = '';
    state.fecha_hasta = '';

    if ($('#buscar')) $('#buscar').value = '';
    if ($('#filtro-origen')) $('#filtro-origen').value = '';
    if ($('#filtro-destino')) $('#filtro-destino').value = '';
    if ($('#filtro-estado')) $('#filtro-estado').value = '';
    if ($('#filtro-fecha-desde')) $('#filtro-fecha-desde').value = '';
    if ($('#filtro-fecha-hasta')) $('#filtro-fecha-hasta').value = '';
    cargarVuelos();
  });

  document.addEventListener('keydown', (evento) => {
    if (evento.key !== 'Escape') return;
    const modalesAbiertos = document.querySelectorAll('.modal:not([hidden])');
    if (modalesAbiertos.length === 0) return;
    modalesAbiertos.forEach((modal) => cerrarModal(modal.id));
  });
}

document.addEventListener('DOMContentLoaded', () => {
  poblarEstados();
  enlazarEventos();
  cargarVuelos();

  setInterval(() => {
    if (!document.hidden) cargarVuelos(true);
  }, 3000);
});