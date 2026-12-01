(() => {
  // Tarifa diaria por retraso y utilidades compartidas de api.js
  const TARIFA_POR_DIA = 15;
  const esc = API.escape;
  const money = n => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(n || 0);

  let librosMap = {};
  let prestamosData = [];
  let multasData = [];
  let prestamoSeleccionado = null;
  let diasRetrasoActual = 0;
  let montoRetrasoActual = 0;
  let accionConfirmada = null;

  // Validar sesión activa exclusivamente del prestador
  const usuarioActual = API.user();
  if (!API.token() || usuarioActual.rol !== 'PRESTADOR') {
    location.href = '../index.html';
    return;
  }

  // Mostrar datos del prestador en la barra superior
  const nombreUsuario = usuarioActual.nombre || usuarioActual.matricula || 'Prestador';
  const iniciales = nombreUsuario.split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase();

  document.getElementById('user-name').textContent = `${nombreUsuario} ⌄`;
  document.getElementById('user-role-info').textContent = `${usuarioActual.matricula || ''} · ${usuarioActual.rol}`;
  document.getElementById('user-initials').textContent = iniciales;

  // Menú de perfil y cierre de sesión
  const profileBtn = document.getElementById('profile-btn');
  const profileMenu = document.getElementById('profile-menu');
  profileBtn.onclick = e => {
    e.stopPropagation();
    profileMenu.classList.toggle('open');
  };
  document.addEventListener('click', () => profileMenu.classList.remove('open'));

  document.getElementById('btn-logout').onclick = () => {
    localStorage.removeItem('bibliotecal.token');
    localStorage.removeItem('bibliotecal.user');
    location.href = '../index.html';
  };

  // Extraer el ID del documento de MongoDB sin importar formato
  function obtenerId(doc) {
    if (!doc) return '';
    if (doc.id !== undefined && doc.id !== null) return String(doc.id);
    if (doc._id !== undefined && doc._id !== null) return String(doc._id.$oid || doc._id);
    return '';
  }

  // Calcular días transcurridos desde la fecha de vencimiento
  function calcularDiasRetraso(fechaVencimiento) {
    if (!fechaVencimiento) return 0;
    const venc = new Date(fechaVencimiento.$date || fechaVencimiento);
    if (Number.isNaN(venc.getTime())) return 0;
    const hoy = new Date();
    venc.setHours(0, 0, 0, 0);
    hoy.setHours(0, 0, 0, 0);
    const diff = Math.floor((hoy - venc) / (1000 * 60 * 60 * 24));
    return diff > 0 ? diff : 0;
  }

  // Opciones dinámicas del filtro por cada pestaña
  const filtrosPorVista = {
    'vista-solicitudes': [
      { value: 'todos', text: 'Todas las solicitudes' },
      { value: 'recientes', text: 'Más recientes primero' },
      { value: 'proximas', text: 'Próximas a vencer recolección' }
    ],
    'vista-prestamos': [
      { value: 'todos', text: 'Todos los préstamos' },
      { value: 'normal', text: 'En tiempo (Activos)' },
      { value: 'alerta', text: 'Vencidos (Atrasados)' }
    ],
    'vista-multas': [
      { value: 'todos', text: 'Todas las multas' },
      { value: 'alerta', text: 'Pendientes de pago' },
      { value: 'normal', text: 'Pagadas / Liquidadas' },
      { value: 'extravio-dano', text: 'Por extravío o daño' }
    ]
  };

  const buscadorGlobal = document.getElementById('buscador-global');
  const filtroGlobal = document.getElementById('filtro-global');

  function actualizarOpcionesFiltro(vistaId) {
    const opciones = filtrosPorVista[vistaId] || [];
    filtroGlobal.innerHTML = opciones.map(op =>
      `<option value="${op.value}">${op.text}</option>`
    ).join('');
    aplicarFiltros();
  }

  function aplicarFiltros() {
    const texto = buscadorGlobal.value.toLowerCase().trim();
    const criterio = filtroGlobal.value;
    const panelActivo = document.querySelector('.tab-panel.active');
    if (!panelActivo) return;

    const contenedor = panelActivo.querySelector('.horizontal-list');
    if (!contenedor) return;
    const tarjetas = Array.from(contenedor.querySelectorAll('.card-buscable'));

    // Ordenamiento por fecha en solicitudes
    if (panelActivo.id === 'vista-solicitudes') {
      tarjetas.sort((a, b) => {
        const fechaA = new Date(a.dataset.fecha || '2026-01-01');
        const fechaB = new Date(b.dataset.fecha || '2026-01-01');
        if (criterio === 'recientes') return fechaB - fechaA;
        if (criterio === 'proximas') return fechaA - fechaB;
        return 0;
      });
      tarjetas.forEach(card => contenedor.appendChild(card));
    }

    tarjetas.forEach(card => {
      const coincideTexto = card.textContent.toLowerCase().includes(texto);
      const estadoCard = card.dataset.estado || '';
      const tipoCard = card.dataset.tipo || '';
      let coincideFiltro = true;

      if (panelActivo.id === 'vista-prestamos' && criterio !== 'todos') {
        coincideFiltro = estadoCard === criterio;
      } else if (panelActivo.id === 'vista-multas') {
        if (criterio === 'alerta' || criterio === 'normal') {
          coincideFiltro = estadoCard === criterio;
        } else if (criterio === 'extravio-dano') {
          coincideFiltro = tipoCard === 'DANIO' || tipoCard === 'EXTRAVIO';
        }
      }

      card.style.display = (coincideTexto && coincideFiltro) ? '' : 'none';
    });
  }

  buscadorGlobal.oninput = aplicarFiltros;
  filtroGlobal.onchange = aplicarFiltros;

  // Cambio entre pestañas y tarjetas de resumen
  function cambiarPestana(vistaId) {
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === vistaId);
    });
    document.querySelectorAll('.tab-panel').forEach(panel => {
      panel.classList.toggle('active', panel.id === vistaId);
    });
    actualizarOpcionesFiltro(vistaId);
  }

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.onclick = () => cambiarPestana(btn.dataset.tab);
  });

  document.querySelectorAll('[data-jump]').forEach(card => {
    card.onclick = () => cambiarPestana(card.dataset.jump);
  });

  // Control general de modales
  function abrirModal(id) {
    document.getElementById(id).classList.add('open');
  }

  function cerrarModales() {
    document.querySelectorAll('.modal').forEach(m => m.classList.remove('open'));
  }

  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.onclick = cerrarModales;
  });

  document.querySelectorAll('.modal').forEach(modal => {
    modal.onclick = e => {
      if (e.target === modal) cerrarModales();
    };
  });

  function pedirConfirmacion(titulo, mensaje, esVino, callback) {
    document.getElementById('conf-titulo').textContent = titulo;
    document.getElementById('conf-mensaje').textContent = mensaje;
    const btn = document.getElementById('conf-aceptar');
    btn.className = esVino ? 'btn wine' : 'btn';
    accionConfirmada = callback;
    abrirModal('modal-confirmacion');
  }

  document.getElementById('conf-aceptar').onclick = async () => {
    cerrarModales();
    if (typeof accionConfirmada === 'function') {
      await accionConfirmada();
      accionConfirmada = null;
    }
  };

  // Cargar datos desde el backend usando API (envía automáticamente el Bearer token)
  async function cargarDatos() {
    try {
      const [libros, prestamos, multas] = await Promise.all([
        API.get('/api/libros'),
        API.get('/api/prestamos'),
        API.get('/api/multas')
      ]);

      librosMap = Object.fromEntries((libros || []).map(l => [obtenerId(l), l]));
      prestamosData = prestamos || [];
      multasData = multas || [];

      renderizarSolicitudes();
      renderizarPrestamos();
      renderizarMultas();
      llenarSelectPrestamos();
      aplicarFiltros();
    } catch (err) {
      API.toast(err.message, true);
    }
  }

  // Vista 1: Solicitudes en espera
  function renderizarSolicitudes() {
    const contenedor = document.getElementById('lista-solicitudes');
    const solicitudes = prestamosData.filter(p => p.estado === 'EN_ESPERA');
    document.getElementById('badge-solicitudes').textContent = solicitudes.length;
    document.getElementById('stat-solicitudes').textContent = solicitudes.length;

    if (!solicitudes.length) {
      contenedor.innerHTML = '<div class="empty-state">No hay solicitudes de préstamo pendientes.</div>';
      return;
    }

    contenedor.innerHTML = solicitudes.map(p => {
      const id = obtenerId(p);
      const libro = librosMap[String(p.libroId)] || {};
      const portada = API.cover(libro.portadaUrl, p.tituloLibro || 'Libro');

      return `
        <article class="horizontal-card card-buscable" data-fecha="${esc(p.fechaSolicitud || '')}">
          <img class="book-cover" src="${esc(portada)}" alt="Portada de ${esc(p.tituloLibro || 'Libro')}">
          <div>
            <h3>${esc(p.tituloLibro || 'Libro sin título')}</h3>
            <p><strong>Estudiante:</strong> ${esc(p.nombreEstudiante || '—')} (${esc(p.matricula || '—')})</p>
            <p><strong>Solicitud:</strong> ${API.date(p.fechaSolicitud)} · <strong>Recolección:</strong> ${API.date(p.recoleccionDesde)} al ${API.date(p.recoleccionHasta)}</p>
          </div>
          <div class="status-side">
            <span class="pill">En espera</span>
            <div class="card-actions">
              <button type="button" class="btn btn-sm" data-aprobar="${esc(id)}" data-titulo="${esc(p.tituloLibro || '')}">Aprobar</button>
              <button type="button" class="btn btn-sm wine" data-rechazar="${esc(id)}" data-titulo="${esc(p.tituloLibro || '')}">Rechazar</button>
            </div>
          </div>
        </article>
      `;
    }).join('');

    contenedor.querySelectorAll('[data-aprobar]').forEach(btn => {
      btn.onclick = () => pedirConfirmacion(
        'Aprobar solicitud',
        `¿Confirmas aprobar el préstamo de "${btn.dataset.titulo}" con entrega a 2 semanas?`,
        false,
        () => procesarSolicitud(btn.dataset.aprobar, 'aprobar')
      );
    });

    contenedor.querySelectorAll('[data-rechazar]').forEach(btn => {
      btn.onclick = () => pedirConfirmacion(
        'Rechazar solicitud',
        `¿Seguro que deseas rechazar la solicitud de "${btn.dataset.titulo}"?`,
        true,
        () => procesarSolicitud(btn.dataset.rechazar, 'rechazar')
      );
    });
  }

  async function procesarSolicitud(id, accion) {
    const ahora = new Date();
    const dosSemanas = new Date(ahora);
    dosSemanas.setDate(ahora.getDate() + 14);

    try {
      await API.request(`/api/prestamos/${encodeURIComponent(id)}/${accion}`, {
        method: 'PUT',
        body: JSON.stringify({
          aprobadoPor: obtenerId(usuarioActual) || usuarioActual.matricula,
          fechaAprobacion: ahora.toISOString(),
          fechaVencimiento: dosSemanas.toISOString()
        })
      });
      API.toast(accion === 'aprobar' ? 'Solicitud aprobada (vencimiento a 14 días).' : 'Solicitud rechazada.');
      await cargarDatos();
    } catch (err) {
      API.toast(err.message, true);
    }
  }

  // Vista 2: Préstamos activos
  function renderizarPrestamos() {
    const contenedor = document.getElementById('lista-prestamos');
    const activos = prestamosData.filter(p =>
      p.estado === 'ACTIVO' || p.estado === 'VENCIDO' || p.estado === 'ATRASADO'
    );
    document.getElementById('badge-prestamos').textContent = activos.length;
    document.getElementById('stat-prestamos').textContent = activos.length;

    if (!activos.length) {
      contenedor.innerHTML = '<div class="empty-state">No hay préstamos activos registrados.</div>';
      return;
    }

    contenedor.innerHTML = activos.map(p => {
      const id = obtenerId(p);
      const libro = librosMap[String(p.libroId)] || {};
      const portada = API.cover(libro.portadaUrl, p.tituloLibro || 'Libro');

      let fechaVenc = p.fechaVencimiento;
      if (!fechaVenc && p.fechaAprobacion) {
        const base = new Date(p.fechaAprobacion.$date || p.fechaAprobacion);
        if (!Number.isNaN(base.getTime())) {
          base.setDate(base.getDate() + 14);
          fechaVenc = base.toISOString();
        }
      }

      const diasRetraso = calcularDiasRetraso(fechaVenc);
      const montoRetraso = diasRetraso * TARIFA_POR_DIA;
      const vencido = diasRetraso > 0 || p.estado === 'VENCIDO' || p.estado === 'ATRASADO';

      return `
        <article class="horizontal-card card-buscable" data-estado="${vencido ? 'alerta' : 'normal'}">
          <img class="book-cover" src="${esc(portada)}" alt="Portada de ${esc(p.tituloLibro || 'Libro')}">
          <div>
            <h3>${esc(p.tituloLibro || 'Libro')}</h3>
            <p><strong>Estudiante:</strong> ${esc(p.nombreEstudiante || '—')} (${esc(p.matricula || '—')})</p>
            <p><strong>Aprobado:</strong> ${API.date(p.fechaAprobacion)} · <strong>Vence:</strong> ${API.date(fechaVenc)}</p>
          </div>
          <div class="status-side">
            <span class="pill ${vencido ? 'wine' : 'teal'}">${vencido ? `Vencido (${diasRetraso} d)` : 'Activo'}</span>
            <div class="card-actions">
              <button type="button" class="btn btn-sm btn-outline" data-recordar="${esc(p.nombreEstudiante || '')}">Recordatorio</button>
              <button type="button" class="btn btn-sm" data-devolver="${esc(id)}" data-dias="${diasRetraso}" data-monto="${montoRetraso}">Registrar devolución</button>
            </div>
          </div>
        </article>
      `;
    }).join('');

    contenedor.querySelectorAll('[data-recordar]').forEach(btn => {
      btn.onclick = () => API.toast(`Recordatorio enviado a ${btn.dataset.recordar}.`);
    });

    contenedor.querySelectorAll('[data-devolver]').forEach(btn => {
      btn.onclick = () => abrirModalDevolucion(
        btn.dataset.devolver,
        Number(btn.dataset.dias),
        Number(btn.dataset.monto)
      );
    });
  }

  // Modal de devolución
  function abrirModalDevolucion(prestamoId, diasRetraso, montoRetraso) {
    prestamoSeleccionado = prestamosData.find(p => obtenerId(p) === prestamoId) || null;
    if (!prestamoSeleccionado) return;

    diasRetrasoActual = diasRetraso;
    montoRetrasoActual = montoRetraso;

    document.getElementById('dev-info-libro').textContent =
      `${prestamoSeleccionado.tituloLibro || 'Libro'} · ${prestamoSeleccionado.nombreEstudiante || ''} (${prestamoSeleccionado.matricula || ''})`;

    const bloqueRetraso = document.getElementById('bloque-retraso');
    if (diasRetraso > 0) {
      bloqueRetraso.hidden = false;
      document.getElementById('dev-dias').textContent = diasRetraso;
      document.getElementById('dev-monto-retraso').textContent = montoRetraso.toFixed(2);
    } else {
      bloqueRetraso.hidden = true;
    }

    document.getElementById('check-dano').checked = false;
    document.getElementById('bloque-dano').hidden = true;
    document.getElementById('input-monto-dano').value = 0;

    recalcularDevolucion();
    abrirModal('modal-devolucion');
  }

  function recalcularDevolucion() {
    const conDano = document.getElementById('check-dano').checked;
    const montoDano = conDano ? (parseFloat(document.getElementById('input-monto-dano').value) || 0) : 0;
    const total = montoRetrasoActual + montoDano;

    const bloqueTotal = document.getElementById('bloque-total-multa');
    const btnConfirmar = document.getElementById('btn-confirmar-devolucion');

    if (total > 0) {
      bloqueTotal.hidden = false;
      document.getElementById('dev-total-multa').textContent = total.toFixed(2);
      btnConfirmar.textContent = 'Confirmar y generar multa';
      btnConfirmar.className = 'btn wine';
    } else {
      bloqueTotal.hidden = true;
      btnConfirmar.textContent = 'Confirmar devolución';
      btnConfirmar.className = 'btn';
    }
  }

  document.getElementById('check-dano').onchange = function () {
    document.getElementById('bloque-dano').hidden = !this.checked;
    if (!this.checked) document.getElementById('input-monto-dano').value = 0;
    recalcularDevolucion();
  };

  document.getElementById('input-monto-dano').oninput = recalcularDevolucion;

  document.getElementById('btn-confirmar-devolucion').onclick = async () => {
    if (!prestamoSeleccionado) return;
    const id = obtenerId(prestamoSeleccionado);
    const conDano = document.getElementById('check-dano').checked;
    const montoDano = conDano ? (parseFloat(document.getElementById('input-monto-dano').value) || 0) : 0;
    const total = montoRetrasoActual + montoDano;

    try {
      await API.request(`/api/prestamos/${encodeURIComponent(id)}/devolver`, {
        method: 'PUT',
        body: JSON.stringify({
          estado: diasRetrasoActual > 0 ? 'ENTREGADO_CON_RETRASO' : 'ENTREGADO_A_TIEMPO',
          fechaDevolucionReal: new Date().toISOString()
        })
      });

      if (total > 0) {
        await API.post('/api/multas', {
          prestamoId: id,
          estudianteId: prestamoSeleccionado.estudianteId || '',
          matricula: prestamoSeleccionado.matricula || '',
          tipo: conDano ? 'DANIO' : 'RETRASO',
          diasRetraso: diasRetrasoActual,
          monto: total,
          estado: 'PENDIENTE',
          motivo: conDano ? 'Daño físico al libro' : `Retraso de ${diasRetrasoActual} días`,
          fechaCreacion: new Date().toISOString()
        });
      }

      cerrarModales();
      API.toast('Devolución registrada con éxito.');
      await cargarDatos();
    } catch (err) {
      API.toast(err.message, true);
    }
  };

  // Vista 3: Gestión de multas
  function renderizarMultas() {
    const contenedor = document.getElementById('lista-multas');
    const pendientes = multasData.filter(m => m.estado !== 'PAGADA');
    document.getElementById('badge-multas').textContent = pendientes.length;
    document.getElementById('stat-multas').textContent = pendientes.length;

    if (!multasData.length) {
      contenedor.innerHTML = '<div class="empty-state">No hay multas registradas.</div>';
      return;
    }

    contenedor.innerHTML = multasData.map(m => {
      const id = obtenerId(m);
      const pagada = m.estado === 'PAGADA';

      return `
        <article class="horizontal-card card-buscable" data-estado="${pagada ? 'normal' : 'alerta'}" data-tipo="${esc(m.tipo || '')}">
          <div class="avatar" style="width: 54px; height: 54px; font-size: 1.2rem;">${m.tipo === 'DANIO' ? '!' : '$'}</div>
          <div>
            <h3>Matrícula: ${esc(m.matricula || '—')} · ${esc(m.tipo || 'MULTA')}</h3>
            <p>${esc(m.motivo || 'Cargo registrado')} ${m.diasRetraso ? `· ${m.diasRetraso} día(s)` : ''}</p>
            <p><strong>Fecha:</strong> ${API.date(m.fechaCreacion)} · <strong>Monto:</strong> ${money(m.monto)}</p>
          </div>
          <div class="status-side">
            <span class="pill ${pagada ? 'teal' : 'wine'}">${pagada ? 'Pagada' : 'Pendiente'}</span>
            ${!pagada ? `<button type="button" class="btn btn-sm" data-pagar="${esc(id)}" data-matricula="${esc(m.matricula || '')}" data-monto="${m.monto || 0}">Registrar pago</button>` : ''}
          </div>
        </article>
      `;
    }).join('');

    contenedor.querySelectorAll('[data-pagar]').forEach(btn => {
      btn.onclick = () => pedirConfirmacion(
        'Registrar pago de multa',
        `¿Confirmas liquidar la multa de ${money(btn.dataset.monto)} para la matrícula ${btn.dataset.matricula}?`,
        false,
        () => pagarMulta(btn.dataset.pagar)
      );
    });
  }

  async function pagarMulta(id) {
    try {
      await API.patch(`/api/multas/${encodeURIComponent(id)}/pagar`);
      API.toast('Pago registrado correctamente.');
      await cargarDatos();
    } catch (err) {
      API.toast(err.message, true);
    }
  }

  function llenarSelectPrestamos() {
    const select = document.getElementById('multa-prestamo');
    select.innerHTML = '<option value="">Selecciona un préstamo...</option>' +
      prestamosData.map(p =>
        `<option value="${esc(obtenerId(p))}">${esc(p.tituloLibro || 'Libro')} (${esc(p.matricula || '')})</option>`
      ).join('');
  }

  document.getElementById('btn-abrir-nueva-multa').onclick = () => abrirModal('modal-nueva-multa');

  document.getElementById('form-nueva-multa').onsubmit = async e => {
    e.preventDefault();
    const prestamoId = document.getElementById('multa-prestamo').value;
    const prestamo = prestamosData.find(p => obtenerId(p) === prestamoId) || {};

    try {
      await API.post('/api/multas', {
        prestamoId,
        estudianteId: prestamo.estudianteId || '',
        matricula: document.getElementById('multa-matricula').value.trim(),
        tipo: document.getElementById('multa-tipo').value,
        diasRetraso: 0,
        monto: parseFloat(document.getElementById('multa-monto').value),
        estado: 'PENDIENTE',
        motivo: document.getElementById('multa-motivo').value.trim(),
        fechaCreacion: new Date().toISOString()
      });
      cerrarModales();
      e.target.reset();
      API.toast('Multa generada correctamente.');
      await cargarDatos();
    } catch (err) {
      API.toast(err.message, true);
    }
  };

  // Inicializar vista y datos
  cambiarPestana('vista-solicitudes');
  cargarDatos();
})();