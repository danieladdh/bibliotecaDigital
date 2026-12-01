(() => {
  if (!API.requireAdmin()) return;

  const list = document.querySelector('#user-list');
  const countEl = document.querySelector('#user-count');
  const roleFilter = document.querySelector('#role-filter');
  const searchInput = document.querySelector('#search-user');
  const userModal = document.querySelector('#user-modal');
  const detailModal = document.querySelector('#user-detail-modal');
  const detailContent = document.querySelector('#user-detail-content');
  const deleteModal = document.querySelector('#delete-modal');
  const form = document.querySelector('#user-form');
  const errorEl = document.querySelector('#user-error');
  const esc = API.escape;
  const money = n => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(n || 0);

  const nombreInput = document.querySelector('#user-nombre');
  const matriculaInput = document.querySelector('#user-matricula');
  const passwordInput = document.querySelector('#user-password');
  const passwordLabel = document.querySelector('#user-password-label');
  const passwordHint = document.querySelector('#user-password-hint');

  let allUsers = [];
  let editingUser = null;
  let deletingUser = null;

  const roleLabels = {
    ADMIN: ['Administrador', 'wine'],
    PRESTADOR: ['Prestador', 'teal'],
    ESTUDIANTE: ['Estudiante', '']
  };

  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.onclick = () => btn.closest('.modal').classList.remove('open');
  });
  document.querySelectorAll('.modal').forEach(modal => {
    modal.onclick = e => {
      if (e.target === modal) modal.classList.remove('open');
    };
  });

  function renderUsers() {
    const q = searchInput.value.trim().toLowerCase();
    const rows = q
      ? allUsers.filter(u =>
          (u.nombre || '').toLowerCase().includes(q) ||
          (u.matricula || '').toLowerCase().includes(q)
        )
      : allUsers;

    countEl.textContent = `${rows.length} usuario(s) activo(s) mostrado(s).`;

    if (!rows.length) {
      list.innerHTML = '<div class="empty-state">No hay usuarios que coincidan con los filtros.</div>';
      return;
    }

    list.innerHTML = rows.map(u => {
      const [label, pillColor] = roleLabels[u.rol] || [u.rol, ''];
      const initials = (u.nombre || 'U').split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();

      const actionButtons = [`<button class="btn soft" type="button" data-detail="${esc(u.id)}">Detalles</button>`];
      if (u.rol === 'PRESTADOR') {
        actionButtons.push(`<button class="btn" type="button" data-edit="${esc(u.id)}">Editar</button>`);
        actionButtons.push(`<button class="btn wine" type="button" data-delete="${esc(u.id)}">Dar de baja</button>`);
      } else if (u.rol === 'ESTUDIANTE') {
        actionButtons.push(`<button class="btn wine" type="button" data-delete="${esc(u.id)}">Dar de baja</button>`);
      }

      return `
        <article class="horizontal-card">
          <div class="avatar">${esc(initials)}</div>
          <div>
            <h3>${esc(u.nombre)}</h3>
            <p><strong>${u.rol === 'ESTUDIANTE' ? 'Matrícula' : 'Código'}:</strong> ${esc(u.matricula)}</p>
            <p class="muted">ID: ${esc(u.id)}</p>
          </div>
          <div class="status-side">
            <span class="pill ${pillColor}">${label}</span>
            <div class="action-row">${actionButtons.join('')}</div>
          </div>
        </article>
      `;
    }).join('');

    list.querySelectorAll('[data-detail]').forEach(btn => {
      btn.onclick = () => openDetail(allUsers.find(u => u.id === btn.dataset.detail));
    });
    list.querySelectorAll('[data-edit]').forEach(btn => {
      btn.onclick = () => openEdit(allUsers.find(u => u.id === btn.dataset.edit));
    });
    list.querySelectorAll('[data-delete]').forEach(btn => {
      btn.onclick = () => openDelete(allUsers.find(u => u.id === btn.dataset.delete));
    });
  }

  async function openDetail(user) {
    if (!user) return;
    const [label, pillColor] = roleLabels[user.rol] || [user.rol, ''];
    const actionsHtml = user.rol === 'PRESTADOR'
      ? `
        <button class="btn" type="button" id="detail-edit">Editar</button>
        <button class="btn wine" type="button" id="detail-delete">Dar de baja</button>
      `
      : user.rol === 'ESTUDIANTE'
        ? `<button class="btn wine" type="button" id="detail-delete">Dar de baja</button>`
        : '<span class="pill outline">Cuenta protegida</span>';

    detailContent.innerHTML = `
      <h2>${esc(user.nombre)}</h2>
      <p><strong>Rol:</strong> <span class="pill ${pillColor}">${label}</span></p>
      <p><strong>${user.rol === 'ESTUDIANTE' ? 'Matrícula' : 'Código'}:</strong> ${esc(user.matricula)}</p>
      <p><strong>Estado:</strong> ${user.activo ? 'Activo' : 'Inactivo'}</p>
      <p><strong>ID interno:</strong> ${esc(user.id)}</p>
      ${user.rol === 'ESTUDIANTE' ? '<div id="student-extra" class="notice">Cargando resumen de préstamos y multas...</div>' : ''}
      <div class="modal-actions">
        ${actionsHtml}
        <button class="btn soft" type="button" id="detail-close">Cerrar</button>
      </div>
    `;
    detailModal.classList.add('open');

    document.querySelector('#detail-close').onclick = () => detailModal.classList.remove('open');
    const editBtn = document.querySelector('#detail-edit');
    if (editBtn) {
      editBtn.onclick = () => {
        detailModal.classList.remove('open');
        openEdit(user);
      };
    }
    const delBtn = document.querySelector('#detail-delete');
    if (delBtn) {
      delBtn.onclick = () => {
        detailModal.classList.remove('open');
        openDelete(user);
      };
    }

    if (user.rol === 'ESTUDIANTE') {
      const extraEl = document.querySelector('#student-extra');
      try {
        const [loans, fines] = await Promise.all([
          API.get(`/api/prestamos?estudianteId=${encodeURIComponent(user.id)}`),
          API.get(`/api/multas?matricula=${encodeURIComponent(user.matricula)}`)
        ]);
        const userLoans = loans.filter(p => p.estudianteId === user.id || p.matricula === user.matricula);
        const activos = userLoans.filter(p => p.estado === 'ACTIVO').length;
        const espera = userLoans.filter(p => p.estado === 'EN_ESPERA').length;
        const pendientes = fines.filter(f => f.estado === 'PENDIENTE');
        const totalPendiente = pendientes.reduce((acc, f) => acc + (f.monto || 0), 0);

        extraEl.innerHTML = `
          <strong>Resumen académico en biblioteca:</strong><br>
          Préstamos totales: ${userLoans.length} (Activos: ${activos} · En espera: ${espera})<br>
          Multas pendientes: ${pendientes.length} (${money(totalPendiente)})
        `;
      } catch {
        extraEl.textContent = 'No se pudo cargar el resumen de préstamos y multas.';
      }
    }
  }

  async function loadUsers() {
    try {
      const rol = roleFilter.value;
      allUsers = await API.get('/api/usuarios' + (rol ? `?rol=${encodeURIComponent(rol)}` : ''));
      renderUsers();
    } catch (e) {
      API.toast(e.message, true);
    }
  }

  function openCreate() {
    editingUser = null;
    form.reset();
    errorEl.hidden = true;
    document.querySelector('#user-modal-title').textContent = 'Agregar prestador';
    document.querySelector('#user-modal-subtitle').textContent = 'Solo se pueden crear cuentas con rol Prestador.';
    passwordInput.required = true;
    passwordLabel.textContent = 'Contraseña *';
    passwordHint.textContent = 'Mínimo 6 caracteres.';
    userModal.classList.add('open');
  }

  function openEdit(user) {
    if (!user || user.rol !== 'PRESTADOR') return;
    editingUser = user;
    errorEl.hidden = true;
    document.querySelector('#user-modal-title').textContent = 'Editar prestador';
    document.querySelector('#user-modal-subtitle').textContent = `Modificando a ${user.nombre} (${user.matricula}).`;
    nombreInput.value = user.nombre || '';
    matriculaInput.value = user.matricula || '';
    passwordInput.value = '';
    passwordInput.required = false;
    passwordLabel.textContent = 'Nueva contraseña (opcional)';
    passwordHint.textContent = 'Déjala vacía para conservar la contraseña actual (mínimo 6 caracteres si la cambias).';
    userModal.classList.add('open');
  }

  function openDelete(user) {
    if (!user || user.rol === 'ADMIN') return;
    deletingUser = user;
    document.querySelector('#delete-text').textContent = `¿Seguro que deseas dar de baja a ${user.nombre} (${user.matricula})?`;
    deleteModal.classList.add('open');
  }

  form.onsubmit = async e => {
    e.preventDefault();
    errorEl.hidden = true;

    const payload = {
      nombre: nombreInput.value.trim(),
      matricula: matriculaInput.value.trim(),
      password: passwordInput.value
    };

    try {
      if (!editingUser) {
        await API.post('/api/usuarios/prestadores', payload);
        API.toast('Prestador registrado correctamente.');
      } else {
        await API.put(`/api/usuarios/${encodeURIComponent(editingUser.id)}`, payload);
        API.toast('Prestador actualizado correctamente.');
      }
      userModal.classList.remove('open');
      await loadUsers();
    } catch (err) {
      errorEl.textContent = err.message;
      errorEl.hidden = false;
    }
  };

  document.querySelector('#confirm-delete').onclick = async () => {
    if (!deletingUser) return;
    try {
      await API.del(`/api/usuarios/${encodeURIComponent(deletingUser.id)}`);
      deleteModal.classList.remove('open');
      API.toast(`Usuario ${deletingUser.matricula} dado de baja.`);
      deletingUser = null;
      await loadUsers();
    } catch (err) {
      API.toast(err.message, true);
    }
  };

  document.querySelector('#add-user').onclick = openCreate;
  roleFilter.onchange = loadUsers;
  searchInput.oninput = renderUsers;
  document.querySelector('#filters').onsubmit = e => {
    e.preventDefault();
    renderUsers();
  };
  document.querySelector('#clear').onclick = () => {
    roleFilter.value = '';
    searchInput.value = '';
    loadUsers();
  };

  loadUsers();
})();
