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
    patch: (path, body) => API.request(path, { method: 'PATCH', ...(body ? { body: JSON.stringify(body) } : {}) }),
    requireStudent() {
      if (!API.token()) { location.href = '/index.html'; return false; }
      return true;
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
    const user = API.user(); const name = user.nombre || 'Estudiante'; const initials = name.split(/\s+/).slice(0,2).map(x => x[0]).join('').toUpperCase();
    root.innerHTML = `<header class="topbar"><a class="brand" href="/estudiante/catalogo.html"><span class="brand-mark">📖</span><span>BibliotecAL</span></a><div class="toolbar"><input id="nav-search" type="search" placeholder="Buscar libros, autores..." aria-label="Buscar libros, autores"><select id="nav-genre" aria-label="Filtrar por género"><option value="">Filtro · Género</option></select><label class="pill" style="cursor:pointer"><input id="nav-available" type="checkbox" style="margin-right:6px">Disponibles</label></div><nav class="navlinks"><a href="/estudiante/catalogo.html">Catálogo</a><a href="/estudiante/mis-solicitudes.html">Mis Solicitudes</a><a href="/estudiante/historial.html">Historial</a><a href="/estudiante/multas.html">Multas</a></nav><div class="profile"><button class="profile-toggle" id="profile-toggle"><span class="avatar">${API.escape(initials)}</span><span class="profile-name">${API.escape(name)}⌄</span></button><div class="profile-menu" id="profile-menu"><a href="/estudiante/historial.html">Historial Préstamos</a><a href="/estudiante/mis-solicitudes.html">Solicitudes</a><a href="/estudiante/multas.html">Mis Multas</a><button id="logout-button">Cerrar Sesión</button></div></div></header>`;
    root.querySelector('#profile-toggle').onclick = () => root.querySelector('#profile-menu').classList.toggle('open');
    root.querySelector('#logout-button').onclick = API.logout;
    root.querySelector('#nav-search').oninput = runSearch;
    root.querySelector('#nav-genre').onchange = runSearch;
    root.querySelector('#nav-available').onchange = runSearch;
    async function runSearch() {
      if (!location.pathname.endsWith('catalogo.html')) { location.href = `/estudiante/catalogo.html?q=${encodeURIComponent(root.querySelector('#nav-search').value)}&genero=${encodeURIComponent(root.querySelector('#nav-genre').value)}&disponible=${root.querySelector('#nav-available').checked}`; return; }
      const params = new URLSearchParams(); const q = root.querySelector('#nav-search').value; const g = root.querySelector('#nav-genre').value;
      if (q) params.set('q', q); if (g) params.set('genero', g); if (root.querySelector('#nav-available').checked) params.set('disponible','true');
      document.dispatchEvent(new CustomEvent('catalog:filter', {detail: params.toString()}));
    }
    API.get('/api/libros').then(books => [...new Set(books.map(b => b.genero).filter(Boolean))].sort().forEach(g => { const option = document.createElement('option'); option.value = g; option.textContent = g; root.querySelector('#nav-genre').append(option); })).catch(() => {});
    const params = new URLSearchParams(location.search); if (params.has('q')) root.querySelector('#nav-search').value = params.get('q'); if (params.has('genero')) root.querySelector('#nav-genre').value = params.get('genero'); if (params.get('disponible') === 'true') root.querySelector('#nav-available').checked = true;
  }
  document.addEventListener('DOMContentLoaded', mountNav);
})();
