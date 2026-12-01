(() => {
  const API = {
    token: () => localStorage.getItem('bibliotecal.token'),
    user: () => { try { return JSON.parse(localStorage.getItem('bibliotecal.user') || '{}'); } catch { return {}; } },
    async request(path, options = {}) {
      const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
      if (API.token()) headers.Authorization = `Bearer ${API.token()}`;
      const response = await fetch(path, { ...options, headers });
      if (response.status === 204) return null;
      const raw = await response.text();
      let data = null;
      if (raw) { try { data = JSON.parse(raw); } catch { data = raw; } }
      if (!response.ok) throw new Error(data?.message || data?.error || (typeof data === 'string' ? data : `Error ${response.status}`));
      return data;
    },
    get: path => API.request(path),
    post: (path, body) => API.request(path, { method: 'POST', body: JSON.stringify(body) }),
    put: (path, body) => API.request(path, { method: 'PUT', body: JSON.stringify(body) }),
    patch: (path, body) => API.request(path, { method: 'PATCH', ...(body ? { body: JSON.stringify(body) } : {}) }),
    del: path => API.request(path, { method: 'DELETE' }),
    requireRole(role) {
      const user = API.user();
      if (!API.token() || (role && user.rol !== role)) {
        location.href = '/index.html';
        return false;
      }
      return true;
    },
    requireStudent() {
      return API.requireRole('ESTUDIANTE');
    },
    requireAdmin() {
      return API.requireRole('ADMIN');
    },
    logout() { localStorage.removeItem('bibliotecal.token'); localStorage.removeItem('bibliotecal.user'); location.href = '/index.html'; },
    escape(value = '') { return String(value).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c])); },
    date(value) { if (!value) return '—'; const d = new Date(value); return Number.isNaN(d.getTime()) ? value : new Intl.DateTimeFormat('es-MX',{dateStyle:'medium'}).format(d); },
    cover(url, title = 'Libro') { if (url) return url; const label = String(title).replace(/[&<>"']/g, '').slice(0, 20); return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="340" viewBox="0 0 240 340"><rect width="240" height="340" rx="16" fill="#EDE6E3"/><path d="M54 76q38-18 66 7v150q-28-25-66-7zM186 76q-38-18-66 7v150q28-25 66-7z" fill="#5A1418"/><path d="M120 83v150" stroke="#F5F2EB" stroke-width="6"/><text x="120" y="278" text-anchor="middle" font-family="Segoe UI,Arial" font-size="15" font-weight="700" fill="#5A1418">${label}</text></svg>`)}`; },
    toast(message, error = false) { const el = document.getElementById('toast'); if (!el) { alert(message); return; } el.textContent = message; el.className = `toast show${error ? ' error' : ''}`; clearTimeout(API._toastTimer); API._toastTimer = setTimeout(() => el.className = 'toast', 3800); }
  };
  window.API = API;

  function mountNav() {
    const root = document.querySelector('[data-navbar]'); if (!root) return;
    const user = API.user();
    const isAdmin = user.rol === 'ADMIN' || root.dataset.navbar === 'admin';
    const homeHref = isAdmin ? '/admin/libros.html' : '/estudiante/catalogo.html';
    const catalogPage = isAdmin ? 'libros.html' : 'catalogo.html';
    const showBookToolbar = !isAdmin || root.dataset.toolbar === 'books' || location.pathname.endsWith('/libros.html');
    const name = user.nombre || (isAdmin ? 'Administrador' : 'Estudiante');
    const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase() || 'US';

    const toolbarHtml = showBookToolbar
      ? `<div class="toolbar"><input id="nav-search" type="search" placeholder="Buscar libros, autores..." aria-label="Buscar libros, autores"><select id="nav-genre" aria-label="Filtrar por género"><option value="">Filtro · Género</option></select>${isAdmin ? '' : '<label class="pill" style="cursor:pointer"><input id="nav-available" type="checkbox" style="margin-right:6px">Disponibles</label>'}</div>`
      : '';

    const navLinks = isAdmin ? '' : `<nav class="navlinks"><a href="/estudiante/catalogo.html">Catálogo</a><a href="/estudiante/mis-solicitudes.html">Mis Solicitudes</a><a href="/estudiante/historial.html">Historial</a><a href="/estudiante/multas.html">Multas</a></nav>`;
    const menuItems = isAdmin
      ? [
          { href: '/admin/usuarios.html', label: 'Usuarios' },
          { href: '/admin/libros.html', label: 'Libros' },
          { href: '/admin/prestamos.html', label: 'Préstamos' },
          { href: '/admin/multas.html', label: 'Multas' }
        ]
      : [
          { href: '/estudiante/historial.html', label: 'Historial Préstamos' },
          { href: '/estudiante/mis-solicitudes.html', label: 'Solicitudes' },
          { href: '/estudiante/multas.html', label: 'Mis Multas' }
        ];

    const menuHtml = menuItems
      .map(item => `<a href="${item.href}" class="${location.pathname === item.href ? 'active' : ''}">${item.label}</a>`)
      .join('');

    const caretSvg = `<span class="profile-caret" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span>`;

    root.innerHTML = `<header class="topbar"><a class="brand" href="${homeHref}" aria-label="AcervoPy, Biblioteca Digital - inicio"><img class="brand-logo" src="/logocompleto.png" alt="AcervoPy Biblioteca Digital"></a>${toolbarHtml}${navLinks}<div class="profile" style="${isAdmin ? 'margin-left:auto' : ''}"><button class="profile-toggle" id="profile-toggle" type="button" aria-expanded="false"><span class="avatar">${API.escape(initials)}</span><span class="profile-name">${API.escape(name)}${caretSvg}</span></button><div class="profile-menu" id="profile-menu">${menuHtml}<button id="logout-button" type="button">Cerrar Sesión</button></div></div></header>`;

    const profile = root.querySelector('.profile');
    const toggle = root.querySelector('#profile-toggle');
    const menu = root.querySelector('#profile-menu');
    toggle.onclick = event => {
      event.stopPropagation();
      const open = menu.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    };
    document.addEventListener('click', event => {
      if (!profile.contains(event.target)) {
        menu.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
    root.querySelector('#logout-button').onclick = API.logout;

    const searchInput = root.querySelector('#nav-search');
    const genreSelect = root.querySelector('#nav-genre');
    const availableCheckbox = root.querySelector('#nav-available');

    async function runSearch() {
      if (!location.pathname.endsWith(catalogPage)) {
        location.href = `${homeHref}?q=${encodeURIComponent(searchInput.value)}&genero=${encodeURIComponent(genreSelect.value)}&disponible=${Boolean(availableCheckbox?.checked)}`;
        return;
      }
      const params = new URLSearchParams();
      const q = searchInput.value;
      const g = genreSelect.value;
      if (q) params.set('q', q);
      if (g) params.set('genero', g);
      if (availableCheckbox?.checked) params.set('disponible', 'true');
      document.dispatchEvent(new CustomEvent('catalog:filter', { detail: params.toString() }));
    }

    API.loadNavGenres = () => {
      const sel = root.querySelector('#nav-genre');
      if (!sel) return Promise.resolve();
      return API.get('/api/libros').then(books => {
        const current = sel.value || new URLSearchParams(location.search).get('genero') || '';
        sel.innerHTML = '<option value="">Filtro · Género</option>';
        [...new Set(books.map(b => b.genero).filter(Boolean))].sort().forEach(g => {
          const option = document.createElement('option');
          option.value = g;
          option.textContent = g;
          sel.append(option);
        });
        if (current) sel.value = current;
      }).catch(() => {});
    };

    if (showBookToolbar) {
      searchInput.oninput = runSearch;
      genreSelect.onchange = runSearch;
      if (availableCheckbox) availableCheckbox.onchange = runSearch;
      API.loadNavGenres();

      const params = new URLSearchParams(location.search);
      if (params.has('q')) searchInput.value = params.get('q');
      if (params.has('genero')) genreSelect.value = params.get('genero');
      if (availableCheckbox && params.get('disponible') === 'true') availableCheckbox.checked = true;
    }
  }
  document.addEventListener('DOMContentLoaded', mountNav);
})();
