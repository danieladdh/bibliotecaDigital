(() => {
  if (!API.requireAdmin()) return;

  const list = document.querySelector('#loan-list');
  const countEl = document.querySelector('#loan-count');
  const detailModal = document.querySelector('#loan-detail');
  const detailContent = document.querySelector('#loan-detail-content');
  const esc = API.escape;

  let booksById = {};

  const statuses = {
    EN_ESPERA: ['En espera', 'teal'],
    ACTIVO: ['Préstamo activo', 'teal'],
    RECHAZADA: ['Rechazado', 'wine'],
    ENTREGADO_A_TIEMPO: ['Entregado a tiempo', ''],
    ENTREGADO_CON_RETRASO: ['Entrega con retraso', 'wine']
  };

  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.onclick = () => btn.closest('.modal').classList.remove('open');
  });
  detailModal.onclick = e => {
    if (e.target === detailModal) detailModal.classList.remove('open');
  };

  async function loadCategories() {
    try {
      const books = await API.get('/api/libros');
      booksById = Object.fromEntries(books.map(b => [b.id, b]));
      const cats = [...new Set(books.map(b => b.categoria).filter(Boolean))].sort();
      const sel = document.querySelector('#category');
      cats.forEach(c => {
        const option = document.createElement('option');
        option.value = c;
        option.textContent = c;
        sel.append(option);
      });
    } catch {}
  }

  function statusInfo(p) {
    let [label, color] = statuses[p.estado] || [p.estado, ''];
    if (p.estado === 'ACTIVO' && p.fechaVencimiento && new Date(p.fechaVencimiento) < new Date()) {
      label = 'Vencido pendiente';
      color = 'outline';
    }
    return [label, color];
  }

  function openDetail(p) {
    const [label, color] = statusInfo(p);
    detailContent.innerHTML = `
      <h2>${esc(p.tituloLibro || 'Préstamo')}</h2>
      <p><strong>Estado:</strong> <span class="pill ${color}">${label}</span></p>
      <p><strong>Estudiante:</strong> ${esc(p.nombreEstudiante || '—')} (${esc(p.matricula || '—')})</p>
      <p><strong>Categoría:</strong> ${esc(p.categoriaLibro || '—')}</p>
      <p><strong>Fecha de solicitud:</strong> ${API.date(p.fechaSolicitud)}</p>
      <p><strong>Ventana de recolección:</strong> ${API.date(p.recoleccionDesde)} — ${API.date(p.recoleccionHasta)}</p>
      <p><strong>Fecha de aprobación:</strong> ${API.date(p.fechaAprobacion)}</p>
      <p><strong>Fecha de vencimiento:</strong> ${API.date(p.fechaVencimiento)}</p>
      <p><strong>Devolución real:</strong> ${API.date(p.fechaDevolucionReal)}</p>
      <p><strong>Aprobado por (ID):</strong> ${esc(p.aprobadoPor || '—')}</p>
    `;
    detailModal.classList.add('open');
  }

  async function loadLoans() {
    const params = new URLSearchParams();
    const mapping = [
      ['estudiante', 'student'],
      ['titulo', 'title'],
      ['categoria', 'category'],
      ['estado', 'state'],
      ['desde', 'from'],
      ['hasta', 'to'],
      ['vencDesde', 'venc-from'],
      ['vencHasta', 'venc-to']
    ];
    for (const [key, id] of mapping) {
      const val = document.getElementById(id).value.trim();
      if (val) params.set(key, val);
    }

    try {
      const rows = await API.get('/api/prestamos' + (params.size ? `?${params}` : ''));
      countEl.textContent = `${rows.length} préstamo(s) encontrado(s) (solo lectura).`;

      if (!rows.length) {
        list.innerHTML = '<div class="empty-state">No hay préstamos que coincidan con los filtros.</div>';
        return;
      }

      list.innerHTML = rows.map((p, idx) => {
        const [label, color] = statusInfo(p);
        const book = booksById[p.libroId] || {};
        return `
          <article class="horizontal-card">
            <img class="book-cover" src="${esc(API.cover(book.portadaUrl, p.tituloLibro || 'Libro'))}" alt="Portada de ${esc(p.tituloLibro || 'libro')}">
            <div>
              <h3>${esc(p.tituloLibro || 'Libro')}</h3>
              <p><strong>Estudiante:</strong> ${esc(p.nombreEstudiante || '—')} (${esc(p.matricula || '—')}) · <strong>Categoría:</strong> ${esc(p.categoriaLibro || book.categoria || '—')}</p>
              <p><strong>Solicitud:</strong> ${API.date(p.fechaSolicitud)} · <strong>Vencimiento:</strong> ${API.date(p.fechaVencimiento)}</p>
              <p><strong>Recolección:</strong> ${API.date(p.recoleccionDesde)} — ${API.date(p.recoleccionHasta)} · <strong>Devolución:</strong> ${API.date(p.fechaDevolucionReal)}</p>
            </div>
            <div class="status-side">
              <span class="pill ${color}">${label}</span>
              <button class="btn soft" type="button" data-row="${idx}">Ver detalles</button>
            </div>
          </article>
        `;
      }).join('');

      list.querySelectorAll('[data-row]').forEach(btn => {
        btn.onclick = () => openDetail(rows[btn.dataset.row]);
      });
    } catch (e) {
      API.toast(e.message, true);
    }
  }

  document.querySelector('#filters').onsubmit = e => {
    e.preventDefault();
    loadLoans();
  };
  document.querySelector('#clear').onclick = () => {
    document.querySelector('#filters').reset();
    loadLoans();
  };

  loadCategories().then(loadLoans);
})();
