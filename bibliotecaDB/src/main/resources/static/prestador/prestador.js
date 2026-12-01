(() => {
  // Variables globales y tarifa diaria por retraso
  const TARIFA_POR_DIA = 15;
  const esc = API.escape;

  let librosMap = {};
  let prestamosData = [];
  let multasData = [];
  let prestamoSeleccionado = null;
  let accionConfirmada = null;

  // Validar sesión activa exclusivamente del prestador
  const usuarioActual = API.user();
  if (!API.token() || usuarioActual.rol !== 'PRESTADOR') {
    location.href = '../index.html';
    return;
  }

  // Mostrar nombre, rol e iniciales en la barra superior
  const nombreUsuario = usuarioActual.nombre || usuarioActual.matricula || 'Prestador';
  const iniciales = nombreUsuario.split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase();

  document.getElementById('user-name').textContent = `${nombreUsuario} ⌄`;
  document.getElementById('user-role-info').textContent = `${usuarioActual.matricula} · ${usuarioActual.rol}`;
  document.getElementById('user-initials').textContent = iniciales;

  // Control del menú desplegable de perfil y cierre de sesión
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

  // Extraer el identificador del documento sin importar su formato
  function obtenerId(doc) {
    if (!doc) return '';
    if (doc.id !== undefined) return String(doc.id);
    if (doc._id !== undefined) return String(doc._id.$oid || doc._id);
    return '';
  }

  // Calcular los días transcurridos desde la fecha de vencimiento
  function calcularDiasRetraso(fechaVencimiento) {
    if (!fechaVencimiento) return 0;
    const venc = new Date(fechaVencimiento.$date || fechaVencimiento);
    const hoy = new Date();
    venc.setHours(0, 0, 0, 0);
    hoy.setHours(0, 0, 0, 0);
    const diff = Math.floor((hoy - venc) / (1000 * 60 * 60 * 24));
    return diff > 0 ? diff : 0;
  }

  // Consultar libros, préstamos y multas desde el servidor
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

  // Dibujar las tarjetas de solicitudes en espera
  function renderizarSolicitudes() {
    const contenedor = document.getElementById('lista-solicitudes');
    const solicitudes = prestamosData.filter(p => p.estado === 'EN_ESPERA');
    document.getElementById('badge-solicitudes').textContent = solicitudes.length;
    document.getElementById('stat-solicitudes').textContent = solicitudes.length;

    if (!solicitudes.length) {
      contenedor.innerHTML = '<div class="empty-state">No hay solicitudes pendientes en este momento.</div>';
      return;
    }

    contenedor.innerHTML = solicitudes.map(p => {
      const id = obtenerId(p);
      const libro = librosMap[String(p.libroId)] || {};
      const portada = API.cover(libro.portadaUrl, p.tituloLibro || 'Libro');
      const fechaIso = (p.fechaSolicitud && (p.fechaSolicitud.$date || p.fechaSolicitud)) || '';

      return `
        <article class="horizontal-card card-buscable" data-estado="normal" data-fecha="${esc(fechaIso)}">
          <img class="book-cover" src="${esc(portada)}" alt="Portada de ${esc(p.tituloLibro || 'Libro')}">
          <div>
            <h3>${esc(p.tituloLibro)}</h3>
            <p><strong>Estudiante:</strong> ${esc(p.nombreEstudiante)} (${esc(p.matricula)})</p>
            <p><strong>Recolección:</strong> ${API.date(p.recoleccionDesde)} — ${API.date(p.recoleccionHasta)}</p>
          </div>
          <div class="status-side">
            <span class="pill">Pendiente</span>
            <div class="card-actions">
              <button class="btn btn-sm wine" data-rechazar="${esc(id)}">Rechazar</button>
              <button class="btn btn-sm" data-aprobar="${esc(id)}">Aprobar</button>
            </div>
          </div>
        </article>
      `;
    }).join('');

    // Asignar eventos a los botones de rechazar y aprobar
    contenedor.querySelectorAll('[data-rechazar]').forEach(btn => {
      const p = prestamosData.find(x => obtenerId(x) === btn.dataset.rechazar);
      btn.onclick = () => pedirConfirmacion(
        'Rechazar solicitud',
        `¿Rechazar el préstamo de ${p.tituloLibro} para ${p.nombreEstudiante}?`,
        true,
        () => gestionarSolicitud(btn.dataset.rechazar, 'rechazar')
      );
    });

    contenedor.querySelectorAll('[data-aprobar]').forEach(btn => {
      const p = prestamosData.find(x => obtenerId(x) === btn.dataset.aprobar);
      btn.onclick = () => pedirConfirmacion(
        'Aprobar solicitud',
        `¿Aprobar el préstamo de ${p.tituloLibro} para ${p.nombreEstudiante}?`,
        false,
        () => gestionarSolicitud(btn.dataset.aprobar, 'aprobar')
      );
    });
  }

  // Dibujar las tarjetas de préstamos activos y calcular retrasos
  function renderizarPrestamos() {
    const contenedor = document.getElementById('lista-prestamos');
    const estadosActivos = ['ACTIVO', 'APROBADO', 'ENTREGADO', 'VENCIDO', 'ATRASADO'];
    const activos = prestamosData.filter(p => estadosActivos.includes(p.estado));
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

      // Calcular fecha de vencimiento a 14 días si no viene registrada
      let fechaVenc = p.fechaVencimiento;
      if (!fechaVenc && p.fechaAprobacion) {
        const base = new Date(p.fechaAprobacion.$date || p.fechaAprobacion);
        if (!isNaN(base.getTime())) {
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
            <h3>${esc(p.tituloLibro)}</h3>
            <p><strong>Estudiante:</strong> ${esc(p.nombreEstudiante)} (${esc(p.matricula)})</p>
            <p><strong>Aprobado:</strong> ${API.date(p.fechaAprobacion)} · <strong>Vence:</strong> ${API.date(fechaVenc)}</p>
          </div>
          <div class="status-side">
            <span class="pill ${vencido ? 'wine' : 'teal'}">${vencido ? `Vencido (${diasRetraso} d)` : 'Activo'}</span>
            <div class="card-actions">
              <button class="btn btn-sm btn-outline" data-recordar="${esc(p.nombreEstudiante)}">Recordatorio</button>
              <button class="btn btn-sm" data-devolver="${esc(id)}" data-dias="${diasRetraso}" data-monto="${montoRetraso}">Registrar devolución</button>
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

  // Dibujar las tarjetas de multas pendientes y pagadas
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
      const prestamo = prestamosData.find(p => obtenerId(p) === String(m.prestamoId)) || {};
      const libro = librosMap[String(prestamo.libroId)] || {};
      const portada = API.cover(libro.portadaUrl, prestamo.tituloLibro || 'Multa');
      const pagada = m.estado === 'PAGADA';

      return `
        <article class="horizontal-card card-buscable" data-estado="${pagada ? 'normal' : 'alerta'}" data-motivo="${esc((m.tipo || '').toLowerCase())}">
          <img class="book-cover" src="${esc(portada)}" alt="Portada">
          <div>
            <h3>${esc(prestamo.nombreEstudiante || m.matricula)} (${esc(m.matricula)})</h3>
            <p><strong>Libro:</strong> ${esc(prestamo.tituloLibro || 'Libro asociado')}</p>
            <p><strong>Motivo (${esc(m.tipo)}):</strong> ${esc(m.motivo)} · <strong>Monto:</strong> $${Number(m.monto).toFixed(2)}</p>
          </div>
          <div class="status-side">
            <span class="pill ${pagada ? 'teal' : 'wine'}">${pagada ? 'Pagada' : 'Pendiente'}</span>
            ${!pagada ? `<button class="btn btn-sm" data-pagar="${esc(id)}">Registrar pago</button>` : ''}
          </div>
        </article>
      `;
    }).join('');

    contenedor.querySelectorAll('[data-pagar]').forEach(btn => {
      const m = multasData.find(x => obtenerId(x) === btn.dataset.pagar);
      btn.onclick = () => pedirConfirmacion(
        'Registrar pago',
        `¿Confirmar el pago de $${Number(m.monto).toFixed(2)} de ${m.matricula}?`,
        false,
        () => pagarMulta(btn.dataset.pagar)
      );
    });
  }

  // Llenar la lista desplegable de préstamos en el modal de nueva multa
  function llenarSelectPrestamos() {
    const select = document.getElementById('multa-prestamo');
    select.innerHTML = '<option value="">Selecciona un préstamo...</option>';
    prestamosData.forEach(p => {
      const opt = document.createElement('option');
      opt.value = obtenerId(p);
      opt.textContent = `${p.tituloLibro} - ${p.nombreEstudiante} (${p.matricula})`;
      select.appendChild(opt);
    });
  }

  // Enviar aprobación o rechazo de solicitud al servidor
  async function gestionarSolicitud(id, accion) {
    try {
      const ahora = new Date();
      const vencimiento = new Date(ahora);
      vencimiento.setDate(ahora.getDate() + 14);

      await API.request(`/api/prestamos/${encodeURIComponent(id)}/${accion}`, {
        method: 'PUT',
        body: JSON.stringify({
          aprobadoPor: usuarioActual.matricula,
          fechaAprobacion: ahora.toISOString(),
          fechaVencimiento: vencimiento.toISOString()
        })
      });
      API.toast(accion === 'aprobar' ? 'Préstamo aprobado correctamente.' : 'Solicitud rechazada.');
      await cargarDatos();
    } catch (err) {
      API.toast(err.message, true);
    }
  }

  // Marcar una multa como pagada en el servidor
  async function pagarMulta(id) {
    try {
      await API.patch(`/api/multas/${encodeURIComponent(id)}/pagar`);
      API.toast('Pago de multa registrado.');
      await cargarDatos();
    } catch (err) {
      API.toast(err.message, true);
    }
  }

  // Opciones disponibles para el selector de filtro según la pestaña activa
  const opcionesFiltro = {
    'vista-solicitudes': [
      { value: 'todos', text: 'Todas las solicitudes' },
      { value: 'recientes', text: 'Más recientes' },
      { value: 'proximas', text: 'Más antiguas' }
    ],
    'vista-prestamos': [
      { value: 'todos', text: 'Todos los préstamos' },
      { value: 'normal', text: 'En tiempo' },
      { value: 'alerta', text: 'Vencidos' }
    ],
    'vista-multas': [
      { value: 'todos', text: 'Todas las multas' },
      { value: 'alerta', text: 'Pendientes' },
      { value: 'normal', text: 'Pagadas' },
      { value: 'extravio-dano', text: 'Extravío o daño' }
    ]
  };

  // Alternar entre pestañas y actualizar los controles visibles
  function cambiarPestana(targetId) {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.target === targetId));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === targetId));
    document.getElementById('btn-abrir-nueva-multa').style.display = targetId === 'vista-multas' ? 'inline-flex' : 'none';

    const select = document.getElementById('filtroGlobal');
    select.innerHTML = (opcionesFiltro[targetId] || []).map(o => `<option value="${o.value}">${o.text}</option>`).join('');
    aplicarFiltros();
  }

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.onclick = () => cambiarPestana(btn.dataset.target);
  });

  // Filtrar y ordenar las tarjetas según el texto buscado y el criterio elegido
  function aplicarFiltros() {
    const texto = document.getElementById('buscadorGlobal').value.toLowerCase();
    const criterio = document.getElementById('filtroGlobal').value;
    const panelActivo = document.querySelector('.tab-panel.active');
    if (!panelActivo) return;

    const lista = panelActivo.querySelector('.horizontal-list');
    const cards = Array.from(panelActivo.querySelectorAll('.card-buscable'));

    if (panelActivo.id === 'vista-solicitudes' && lista) {
      cards.sort((a, b) => {
        const fA = new Date(a.dataset.fecha || '2026-01-01');
        const fB = new Date(b.dataset.fecha || '2026-01-01');
        if (criterio === 'recientes') return fB - fA;
        if (criterio === 'proximas') return fA - fB;
        return 0;
      });
      cards.forEach(c => lista.appendChild(c));
    }

    cards.forEach(card => {
      const matchTexto = card.textContent.toLowerCase().includes(texto);
      let matchFiltro = true;
      if (panelActivo.id === 'vista-prestamos' && criterio !== 'todos') {
        matchFiltro = card.dataset.estado === criterio;
      } else if (panelActivo.id === 'vista-multas') {
        if (criterio === 'alerta' || criterio === 'normal') matchFiltro = card.dataset.estado === criterio;
        if (criterio === 'extravio-dano') matchFiltro = card.dataset.motivo.includes('danio') || card.dataset.motivo.includes('extravio');
      }
      card.style.display = (matchTexto && matchFiltro) ? '' : 'none';
    });
  }

  document.getElementById('buscadorGlobal').oninput = aplicarFiltros;
  document.getElementById('filtroGlobal').onchange = aplicarFiltros;

  // Funciones para abrir y cerrar las ventanas modales
  function abrirModal(id) { document.getElementById(id).classList.add('open'); }
  function cerrarModales() { document.querySelectorAll('.modal').forEach(m => m.classList.remove('open')); }
  document.querySelectorAll('[data-close]').forEach(btn => { btn.onclick = cerrarModales; });
  document.querySelectorAll('.modal').forEach(m => { m.onclick = e => { if (e.target === m) m.classList.remove('open'); }; });

  let diasRetrasoActual = 0;
  let montoRetrasoActual = 0;

  // Preparar y mostrar el modal de devolución con los datos del préstamo
  function abrirModalDevolucion(id, dias, monto) {
    prestamoSeleccionado = prestamosData.find(p => obtenerId(p) === id);
    if (!prestamoSeleccionado) return;

    diasRetrasoActual = dias;
    montoRetrasoActual = monto;
    document.getElementById('dev-info-libro').textContent = `${prestamoSeleccionado.tituloLibro} · ${prestamoSeleccionado.nombreEstudiante} (${prestamoSeleccionado.matricula})`;

    const bloqueRetraso = document.getElementById('bloque-retraso');
    bloqueRetraso.hidden = dias <= 0;
    document.getElementById('dev-dias').textContent = dias;
    document.getElementById('dev-monto-retraso').textContent = monto;

    document.getElementById('check-dano').checked = false;
    document.getElementById('bloque-dano').hidden = true;
    document.getElementById('input-monto-dano').value = 0;

    recalcularDevolucion();
    abrirModal('modal-devolucion');
  }

  // Actualizar el monto total de la multa si se agrega cargo por daño
  function recalcularDevolucion() {
    const conDano = document.getElementById('check-dano').checked;
    const montoDano = conDano ? (parseFloat(document.getElementById('input-monto-dano').value) || 0) : 0;
    const total = montoRetrasoActual + montoDano;

    document.getElementById('bloque-total-multa').hidden = total <= 0;
    document.getElementById('dev-total-multa').textContent = total.toFixed(2);
    const btn = document.getElementById('btn-confirmar-devolucion');
    btn.textContent = total > 0 ? 'Confirmar y generar multa' : 'Confirmar devolución';
    btn.className = total > 0 ? 'btn wine' : 'btn';
  }

  document.getElementById('check-dano').onchange = function () {
    document.getElementById('bloque-dano').hidden = !this.checked;
    if (!this.checked) document.getElementById('input-monto-dano').value = 0;
    recalcularDevolucion();
  };
  document.getElementById('input-monto-dano').oninput = recalcularDevolucion;

  // Registrar la devolución y generar multa si corresponde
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
          estudianteId: prestamoSeleccionado.estudianteId,
          matricula: prestamoSeleccionado.matricula,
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

  // Guardar una nueva multa manual desde el formulario modal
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

  // Mostrar diálogo de confirmación antes de ejecutar una acción importante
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

  // Inicializar vista por defecto y cargar datos al abrir la página
  cambiarPestana('vista-solicitudes');
  cargarDatos();
})();