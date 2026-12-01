(() => {
  if (!API.requireAdmin()) return;

  const list = document.querySelector('#fine-list');
  const countEl = document.querySelector('#fine-count');
  const matriculaInput = document.querySelector('#matricula');
  const stateSelect = document.querySelector('#state');
  const esc = API.escape;
  const money = n => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(n || 0);

  let fetchedRows = [];

  function renderFines() {
    const pending = fetchedRows.filter(x => x.estado === 'PENDIENTE').reduce((acc, x) => acc + (x.monto || 0), 0);
    const paid = fetchedRows.filter(x => x.estado === 'PAGADA').reduce((acc, x) => acc + (x.monto || 0), 0);
    document.querySelector('#pending').textContent = money(pending);
    document.querySelector('#paid').textContent = money(paid);

    const state = stateSelect.value;
    const rows = state ? fetchedRows.filter(x => x.estado === state) : fetchedRows;
    countEl.textContent = `${rows.length} multa(s) mostrada(s) (solo lectura).`;

    if (!rows.length) {
      list.innerHTML = '<div class="empty-state">No hay multas que coincidan con los filtros.</div>';
      return;
    }

    list.innerHTML = rows.map(m => `
      <article class="horizontal-card">
        <div class="avatar">${m.tipo === 'DANIO' ? '!' : '$'}</div>
        <div>
          <h3>Multa por ${m.tipo === 'DANIO' ? 'daño' : 'retraso'}</h3>
          <p><strong>Matrícula:</strong> ${esc(m.matricula || '—')} · ${esc(m.motivo || 'Cargo registrado')} · ${m.diasRetraso || 0} día(s)</p>
          <p><strong>Creación:</strong> ${API.date(m.fechaCreacion)}${m.fechaPago ? ` · <strong>Pago:</strong> ${API.date(m.fechaPago)}` : ''} · <strong>Monto:</strong> ${money(m.monto)}</p>
        </div>
        <div class="status-side">
          <span class="pill ${m.estado === 'PENDIENTE' ? 'wine' : ''}">${m.estado === 'PAGADA' ? 'Pagada' : 'Pendiente'}</span>
        </div>
      </article>
    `).join('');
  }

  async function loadFines() {
    const matricula = matriculaInput.value.trim();
    try {
      fetchedRows = await API.get('/api/multas' + (matricula ? `?matricula=${encodeURIComponent(matricula)}` : ''));
      renderFines();
    } catch (e) {
      API.toast(e.message, true);
    }
  }

  document.querySelector('#filters').onsubmit = e => {
    e.preventDefault();
    loadFines();
  };
  stateSelect.onchange = renderFines;
  document.querySelector('#clear').onclick = () => {
    document.querySelector('#filters').reset();
    loadFines();
  };

  loadFines();
})();
