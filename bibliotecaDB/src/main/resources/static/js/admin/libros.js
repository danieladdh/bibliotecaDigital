(() => {
  if (!API.requireAdmin()) return;

  const list = document.querySelector('#book-list');
  const countEl = document.querySelector('#book-count');
  const bookModal = document.querySelector('#book-modal');
  const detailModal = document.querySelector('#detail-modal');
  const deleteModal = document.querySelector('#delete-modal');
  const form = document.querySelector('#book-form');
  const errorEl = document.querySelector('#book-error');
  const stockNote = document.querySelector('#book-stock-note');
  const esc = API.escape;

  let editingId = null;
  let deletingBook = null;

  const fields = {
    titulo: document.querySelector('#book-titulo'),
    autor: document.querySelector('#book-autor'),
    genero: document.querySelector('#book-genero'),
    categoria: document.querySelector('#book-categoria'),
    anio: document.querySelector('#book-anio'),
    calificacion: document.querySelector('#book-calificacion'),
    stockTotal: document.querySelector('#book-stock'),
    portadaUrl: document.querySelector('#book-portada'),
    descripcion: document.querySelector('#book-descripcion')
  };

  function closeModals() {
    document.querySelectorAll('.modal').forEach(m => m.classList.remove('open'));
  }

  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.onclick = () => btn.closest('.modal').classList.remove('open');
  });
  document.querySelectorAll('.modal').forEach(modal => {
    modal.onclick = e => {
      if (e.target === modal) modal.classList.remove('open');
    };
  });

  function renderBook(b) {
    return `
      <article class="horizontal-card">
        <img class="book-cover" src="${esc(API.cover(b.portadaUrl, b.titulo))}" alt="Portada de ${esc(b.titulo)}" loading="lazy">
        <div>
          <h3>${esc(b.titulo)}</h3>
          <p><strong>Género:</strong> ${esc(b.genero || '—')} · <strong>Categoría:</strong> ${esc(b.categoria || '—')}</p>
          <p><strong>Autor:</strong> ${esc(b.autor)} · <strong>Año:</strong> ${esc(b.anio ?? '—')} · <strong>Calificación:</strong> ${esc(b.calificacion ?? '—')} ★</p>
          <p>${esc(b.descripcion || 'Sin descripción disponible.')}</p>
        </div>
        <div class="status-side">
          <span class="pill ${b.stockDisponible > 0 ? 'teal' : 'wine'}">Stock: ${b.stockDisponible ?? 0} / ${b.stockTotal ?? 0}</span>
          <div class="action-row">
            <button class="btn soft" type="button" data-detail="${b.id}">Detalles</button>
            <button class="btn" type="button" data-edit="${b.id}">Editar</button>
            <button class="btn wine" type="button" data-delete="${b.id}">Eliminar</button>
          </div>
        </div>
      </article>
    `;
  }

  async function loadBooks(query = '') {
    try {
      const books = await API.get('/api/libros' + (query ? `?${query}` : ''));
      countEl.textContent = `${books.length} libro(s) activos en el catálogo.`;
      list.innerHTML = books.length
        ? books.map(renderBook).join('')
        : '<div class="empty-state">No hay libros que coincidan con la búsqueda.</div>';

      list.querySelectorAll('[data-detail]').forEach(btn => {
        btn.onclick = () => openDetail(btn.dataset.detail);
      });
      list.querySelectorAll('[data-edit]').forEach(btn => {
        btn.onclick = () => openEdit(btn.dataset.edit);
      });
      list.querySelectorAll('[data-delete]').forEach(btn => {
        btn.onclick = () => openDelete(books.find(b => String(b.id) === btn.dataset.delete));
      });
    } catch (e) {
      API.toast(e.message, true);
    }
  }

  function openCreate() {
    editingId = null;
    form.reset();
    errorEl.hidden = true;
    stockNote.hidden = true;
    document.querySelector('#book-modal-title').textContent = 'Agregar libro';
    document.querySelector('#book-modal-subtitle').textContent = 'Completa los datos del libro para publicarlo en el catálogo.';
    bookModal.classList.add('open');
  }

  async function openEdit(id) {
    try {
      const b = await API.get(`/api/libros/${id}`);
      editingId = b.id;
      errorEl.hidden = true;
      document.querySelector('#book-modal-title').textContent = 'Editar libro';
      document.querySelector('#book-modal-subtitle').textContent = `Actualizando "${b.titulo}" (ID #${b.id}).`;

      fields.titulo.value = b.titulo || '';
      fields.autor.value = b.autor || '';
      fields.genero.value = b.genero || '';
      fields.categoria.value = b.categoria || '';
      fields.anio.value = b.anio ?? '';
      fields.calificacion.value = b.calificacion ?? '';
      fields.stockTotal.value = b.stockTotal ?? 0;
      fields.portadaUrl.value = b.portadaUrl || '';
      fields.descripcion.value = b.descripcion || '';

      const prestados = (b.stockTotal ?? 0) - (b.stockDisponible ?? 0);
      stockNote.textContent = `Disponibles actuales: ${b.stockDisponible ?? 0}. Ejemplares prestados: ${Math.max(0, prestados)}.`;
      stockNote.hidden = false;

      closeModals();
      bookModal.classList.add('open');
    } catch (e) {
      API.toast(e.message, true);
    }
  }

  async function openDetail(id) {
    try {
      const b = await API.get(`/api/libros/${id}`);
      document.querySelector('#detail-content').innerHTML = `
        <h2>${esc(b.titulo)}</h2>
        <div class="detail-layout">
          <img src="${esc(API.cover(b.portadaUrl, b.titulo))}" alt="Portada de ${esc(b.titulo)}">
          <div>
            <p><strong>ID:</strong> #${b.id}</p>
            <p><strong>Autor:</strong> ${esc(b.autor)}</p>
            <p><strong>Género:</strong> ${esc(b.genero || '—')}</p>
            <p><strong>Categoría:</strong> ${esc(b.categoria || '—')}</p>
            <p><strong>Año:</strong> ${esc(b.anio ?? '—')}</p>
            <p><strong>Calificación:</strong> ${esc(b.calificacion ?? '—')} ★</p>
            <p><strong>Stock:</strong> ${b.stockDisponible ?? 0} disponibles / ${b.stockTotal ?? 0} totales</p>
            <p>${esc(b.descripcion || 'Sin descripción disponible.')}</p>
            <div class="modal-actions">
              <button class="btn" type="button" id="detail-edit">Editar</button>
              <button class="btn wine" type="button" id="detail-delete">Eliminar</button>
            </div>
          </div>
        </div>
      `;
      detailModal.classList.add('open');
      document.querySelector('#detail-edit').onclick = () => openEdit(b.id);
      document.querySelector('#detail-delete').onclick = () => {
        detailModal.classList.remove('open');
        openDelete(b);
      };
    } catch (e) {
      API.toast(e.message, true);
    }
  }

  function openDelete(book) {
    if (!book) return;
    deletingBook = book;
    document.querySelector('#delete-text').textContent = `¿Seguro que deseas dar de baja "${book.titulo}" (#${book.id}) del catálogo?`;
    deleteModal.classList.add('open');
  }

  function currentNavQuery() {
    const params = new URLSearchParams();
    const q = document.querySelector('#nav-search')?.value || '';
    const g = document.querySelector('#nav-genre')?.value || '';
    const disp = document.querySelector('#nav-available')?.checked;
    if (q) params.set('q', q);
    if (g) params.set('genero', g);
    if (disp) params.set('disponible', 'true');
    return params.toString();
  }

  form.onsubmit = async e => {
    e.preventDefault();
    errorEl.hidden = true;

    const payload = {
      titulo: fields.titulo.value.trim(),
      autor: fields.autor.value.trim(),
      genero: fields.genero.value.trim() || null,
      categoria: fields.categoria.value.trim() || null,
      anio: fields.anio.value === '' ? null : Number(fields.anio.value),
      calificacion: fields.calificacion.value === '' ? null : Number(fields.calificacion.value),
      stockTotal: Number(fields.stockTotal.value),
      portadaUrl: fields.portadaUrl.value.trim() || null,
      descripcion: fields.descripcion.value.trim() || null
    };

    try {
      if (editingId == null) {
        await API.post('/api/libros', payload);
        API.toast('Libro agregado al catálogo.');
      } else {
        await API.put(`/api/libros/${editingId}`, payload);
        API.toast('Libro actualizado correctamente.');
      }
      bookModal.classList.remove('open');
      await loadBooks(currentNavQuery());
      API.loadNavGenres?.();
    } catch (err) {
      errorEl.textContent = err.message;
      errorEl.hidden = false;
    }
  };

  document.querySelector('#confirm-delete').onclick = async () => {
    if (!deletingBook) return;
    try {
      await API.del(`/api/libros/${deletingBook.id}`);
      deleteModal.classList.remove('open');
      API.toast(`"${deletingBook.titulo}" fue dado de baja.`);
      deletingBook = null;
      await loadBooks(currentNavQuery());
      API.loadNavGenres?.();
    } catch (err) {
      API.toast(err.message, true);
    }
  };

  document.querySelector('#add-book').onclick = openCreate;
  document.addEventListener('catalog:filter', e => loadBooks(e.detail));
  loadBooks(new URLSearchParams(location.search).toString());
})();
