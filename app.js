/* ──────────────────────────────────────────────
   CAMPUSLANDS INVENTORY — APP LOGIC
   ────────────────────────────────────────────── */

const BASE_URL = 'http://localhost:8080';
let TOKEN        = '';
let currentUser  = null;   // { id, nombre, email, rol }
let currentSection = 'usuarios';
let editingId    = null;
let deletingId   = null;

/* ── AUTH ──────────────────────────────────────── */

async function login() {
  const email    = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  const errEl    = document.getElementById('loginError');
  errEl.classList.add('d-none');

  try {
    const res = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    if (!res.ok) throw new Error('invalid');
    const data = await res.json();
    TOKEN = data.token || data.access_token || Object.values(data)[0] || '';

    // Fetch user list to find logged-in user by email
    try {
      const usuarios = await apiFetch('/api/usuarios');
      currentUser = (usuarios || []).find(u => u.email === email) || { nombre: email };
    } catch {
      currentUser = { nombre: email };
    }

    // Show user name (not token) in the badge
    const badge = document.getElementById('userBadge');
    badge.textContent = currentUser.nombre || email;
    badge.title = currentUser.rol ? `Rol: ${currentUser.rol}` : '';

    document.getElementById('loginScreen').classList.add('d-none');
    const app = document.getElementById('appScreen');
    app.classList.remove('d-none');
    app.style.display = 'flex';
    showSection('usuarios');
  } catch {
    errEl.classList.remove('d-none');
  }
}

function logout() {
  TOKEN = '';
  currentUser = null;
  document.getElementById('appScreen').classList.add('d-none');
  document.getElementById('loginScreen').classList.remove('d-none');
  document.getElementById('loginEmail').value    = '';
  document.getElementById('loginPassword').value = '';
}

document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !document.getElementById('loginScreen').classList.contains('d-none')) {
    login();
  }
});

/* ── NAVIGATION ──────────────────────────────── */

const SECTIONS = {
  usuarios: {
    title: 'Usuarios',
    sub: 'Gestión de usuarios del sistema',
    showNew: true,
    endpoint: '/api/usuarios',
    headers: ['ID', 'Nombre', 'Email', 'Rol', 'Activo', 'Acciones'],
    render: row => `
      <td>${row.id}</td>
      <td>${row.nombre}</td>
      <td>${row.email || '—'}</td>
      <td><span class="badge-pill ${row.rol === 'ADMINISTRADOR' ? 'badge-admin' : 'badge-emp'}">${row.rol || '—'}</span></td>
      <td><span class="badge-pill ${row.activo ? 'badge-active' : 'badge-inactive'}">${row.activo ? 'Activo' : 'Inactivo'}</span></td>
      <td>
        <button class="btn-table-edit" onclick="openEditModal(${row.id})">Editar</button>
        <button class="btn-table-del"  onclick="openDeleteModal(${row.id})">Borrar</button>
      </td>`
  },
  productos: {
    title: 'Productos',
    sub: 'Catálogo de productos',
    showNew: true,
    endpoint: '/api/productos',
    headers: ['ID', 'Nombre', 'Categoría', 'Precio', 'Acciones'],
    render: row => `
      <td>${row.id}</td>
      <td>${row.nombre}</td>
      <td>${row.categoria || '—'}</td>
      <td>${row.precio != null ? '$' + Number(row.precio).toLocaleString('es-CO') : '—'}</td>
      <td>
        <button class="btn-table-edit" onclick="openEditModal(${row.id})">Editar</button>
        <button class="btn-table-del"  onclick="openDeleteModal(${row.id})">Borrar</button>
      </td>`
  },
  bodegas: {
    title: 'Bodegas',
    sub: 'Gestión de bodegas y almacenes',
    showNew: true,
    endpoint: '/api/bodegas',
    headers: ['ID', 'Nombre', 'Ubicación', 'Capacidad', 'Encargado', 'Acciones'],
    render: row => `
      <td>${row.id}</td>
      <td>${row.nombre}</td>
      <td>${row.ubicacion || '—'}</td>
      <td>${row.capacidad != null ? row.capacidad : '—'}</td>
      <td>${row.encargado || '—'}</td>
      <td>
        <button class="btn-table-edit" onclick="openEditModal(${row.id})">Editar</button>
        <button class="btn-table-del"  onclick="openDeleteModal(${row.id})">Borrar</button>
      </td>`
  },
  movimientos: {
    title: 'Movimientos',
    sub: 'Historial de movimientos de inventario',
    showNew: true,
    endpoint: '/api/movimientos',
    headers: ['ID', 'Fecha', 'Tipo', 'Usuario', 'Origen', 'Destino', 'Detalles'],
    render: row => {
      const tipo = row.tipoMovimiento || '';
      const cls  = tipo === 'ENTRADA' ? 'badge-entrada' : tipo === 'SALIDA' ? 'badge-salida' : 'badge-transfer';
      const fecha = row.fecha ? new Date(row.fecha).toLocaleString('es-CO') : '—';
      const detalles = (row.detalles || []).map(d => `${d.producto?.nombre} ×${d.cantidad}`).join(', ') || '—';
      return `
        <td>${row.id}</td>
        <td>${fecha}</td>
        <td><span class="badge-pill ${cls}">${tipo}</span></td>
        <td>${row.usuario?.nombre || '—'}</td>
        <td>${row.bodegaOrigen?.nombre || '—'}</td>
        <td>${row.bodegaDestino?.nombre || '—'}</td>
        <td title="${detalles}">${detalles.length > 45 ? detalles.substring(0, 45) + '…' : detalles}</td>`;
    }
  },
  auditoria: {
    title: 'Auditoría',
    sub: 'Registro de cambios del sistema',
    showNew: false,
    endpoint: '/api/auditoria',
    headers: ['ID', 'Entidad', 'Operación', 'Fecha', 'Usuario', 'Valor anterior', 'Valor nuevo'],
    render: row => `
      <td>${row.id}</td>
      <td>${row.entidad || '—'}</td>
      <td>${row.tipoOperacion || '—'}</td>
      <td>${row.fecha ? new Date(row.fecha).toLocaleString('es-CO') : '—'}</td>
      <td>${row.usuario || '—'}</td>
      <td class="text-truncate" style="max-width:120px" title="${row.valorAnterior || ''}">${row.valorAnterior || '—'}</td>
      <td class="text-truncate" style="max-width:120px" title="${row.valorNuevo || ''}">${row.valorNuevo || '—'}</td>`
  }
};

function showSection(name) {
  currentSection = name;
  editingId = null;

  const cfg = SECTIONS[name];
  document.getElementById('sectionTitle').textContent = cfg.title;
  document.getElementById('sectionSub').textContent   = cfg.sub;
  document.getElementById('btnNuevo').classList.toggle('d-none', !cfg.showNew);

  document.querySelectorAll('.nav-link-custom').forEach(el => {
    el.classList.toggle('active', el.getAttribute('onclick')?.includes(`'${name}'`));
  });

  loadTable(name);
}

/* ── API HELPERS ─────────────────────────────── */

function authHeaders() {
  const h = { 'Content-Type': 'application/json' };
  if (TOKEN) h['Authorization'] = `Bearer ${TOKEN}`;
  return h;
}

async function apiFetch(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: authHeaders(),
    ...options
  });
  if (!res.ok) {
    const msg = await res.text().catch(() => res.statusText);
    throw new Error(msg || `HTTP ${res.status}`);
  }
  if (res.status === 204 || res.headers.get('content-length') === '0') return null;
  try { return await res.json(); } catch { return null; }
}

/* ── TABLE ───────────────────────────────────── */

async function loadTable(name) {
  const cfg    = SECTIONS[name];
  const head   = document.getElementById('tableHead');
  const body   = document.getElementById('tableBody');
  const loader = document.getElementById('tableLoader');

  head.innerHTML = `<tr>${cfg.headers.map(h => `<th>${h}</th>`).join('')}</tr>`;
  body.innerHTML = '';
  loader.classList.remove('d-none');

  try {
    const data = await apiFetch(cfg.endpoint);
    loader.classList.add('d-none');
    const list = Array.isArray(data) ? data : (data ? [data] : []);

    if (!list.length) {
      body.innerHTML = `<tr><td colspan="${cfg.headers.length}" class="empty-state">Sin registros</td></tr>`;
      return;
    }
    body.innerHTML = list.map(row => `<tr>${cfg.render(row)}</tr>`).join('');
  } catch (err) {
    loader.classList.add('d-none');
    body.innerHTML = `<tr><td colspan="${cfg.headers.length}" class="empty-state">Error al cargar: ${err.message}</td></tr>`;
  }
}

/* ── STATIC FORMS ────────────────────────────── */

const FORMS = {
  usuarios: (data = {}) => `
    <div class="mb-3">
      <label class="form-label">Nombre *</label>
      <input type="text" class="form-control" id="f_nombre" value="${data.nombre || ''}" placeholder="Juan García"/>
    </div>
    <div class="mb-3">
      <label class="form-label">Email</label>
      <input type="email" class="form-control" id="f_email" value="${data.email || ''}" placeholder="juan@email.com"/>
    </div>
    ${!data.id ? `<div class="mb-3">
      <label class="form-label">Contraseña *</label>
      <input type="password" class="form-control" id="f_password" placeholder="••••••••"/>
    </div>` : ''}
    <div class="mb-3">
      <label class="form-label">Rol *</label>
      <select class="form-select" id="f_rol">
        <option value="EMPLEADO"      ${data.rol === 'EMPLEADO'      ? 'selected' : ''}>Empleado</option>
        <option value="ADMINISTRADOR" ${data.rol === 'ADMINISTRADOR' ? 'selected' : ''}>Administrador</option>
      </select>
    </div>
    <div class="mb-3">
      <label class="form-label">Estado</label>
      <select class="form-select" id="f_activo">
        <option value="true"  ${data.activo !== false ? 'selected' : ''}>Activo</option>
        <option value="false" ${data.activo === false ? 'selected' : ''}>Inactivo</option>
      </select>
    </div>`,

  productos: (data = {}) => `
    <div class="mb-3">
      <label class="form-label">Nombre *</label>
      <input type="text" class="form-control" id="f_nombre" value="${data.nombre || ''}" placeholder="Laptop Lenovo"/>
    </div>
    <div class="mb-3">
      <label class="form-label">Categoría</label>
      <input type="text" class="form-control" id="f_categoria" value="${data.categoria || ''}" placeholder="Tecnología"/>
    </div>
    <div class="mb-3">
      <label class="form-label">Precio</label>
      <input type="number" class="form-control" id="f_precio" value="${data.precio || ''}" placeholder="2500000"/>
    </div>`,

  bodegas: (data = {}) => `
    <div class="mb-3">
      <label class="form-label">Nombre *</label>
      <input type="text" class="form-control" id="f_nombre" value="${data.nombre || ''}" placeholder="Bodega Central"/>
    </div>
    <div class="mb-3">
      <label class="form-label">Ubicación</label>
      <input type="text" class="form-control" id="f_ubicacion" value="${data.ubicacion || ''}" placeholder="Bogotá"/>
    </div>
    <div class="mb-3">
      <label class="form-label">Capacidad</label>
      <input type="number" class="form-control" id="f_capacidad" value="${data.capacidad || ''}" placeholder="500"/>
    </div>
    <div class="mb-3">
      <label class="form-label">Encargado</label>
      <input type="text" class="form-control" id="f_encargado" value="${data.encargado || ''}" placeholder="Carlos Pérez"/>
    </div>`
};

/* ── MOVIMIENTO FORM (async — loads live data from API) ── */

async function buildMovimientoForm(existingData = {}) {
  const [productos, usuarios, bodegas] = await Promise.all([
    apiFetch('/api/productos').catch(() => []),
    apiFetch('/api/usuarios').catch(() => []),
    apiFetch('/api/bodegas').catch(() => [])
  ]);

  const optProductos = (productos || []).map(p =>
    `<option value="${p.id}">${p.nombre}${p.categoria ? ' — ' + p.categoria : ''}${p.precio ? ' ($' + Number(p.precio).toLocaleString('es-CO') + ')' : ''}</option>`
  ).join('');

  // Pre-select logged-in user if creating new
  const defaultUserId = existingData.usuarioId || currentUser?.id || '';
  const optUsuarios = (usuarios || []).map(u =>
    `<option value="${u.id}" ${u.id == defaultUserId ? 'selected' : ''}>${u.nombre}${u.rol ? ' [' + u.rol + ']' : ''}</option>`
  ).join('');

  const optBodegas = b => (b || []).map(x =>
    `<option value="${x.id}">${x.nombre}${x.ubicacion ? ' — ' + x.ubicacion : ''}</option>`
  ).join('');

  const selOrigenId  = existingData.bodegaOrigen?.id  || '';
  const selDestinoId = existingData.bodegaDestino?.id || '';

  return `
    <div class="mb-3">
      <label class="form-label">Tipo de movimiento *</label>
      <select class="form-select" id="f_tipo">
        <option value="ENTRADA"       ${existingData.tipoMovimiento === 'ENTRADA'       ? 'selected' : ''}>📥 Entrada</option>
        <option value="SALIDA"        ${existingData.tipoMovimiento === 'SALIDA'        ? 'selected' : ''}>📤 Salida</option>
        <option value="TRANSFERENCIA" ${existingData.tipoMovimiento === 'TRANSFERENCIA' ? 'selected' : ''}>🔄 Transferencia</option>
      </select>
    </div>

    <div class="row g-2 mb-3">
      <div class="col">
        <label class="form-label">Usuario *</label>
        <select class="form-select" id="f_usuarioId">${optUsuarios}</select>
      </div>
      <div class="col">
        <label class="form-label">Fecha</label>
        <input type="datetime-local" class="form-control" id="f_fecha"
          value="${existingData.fecha ? existingData.fecha.substring(0,16) : new Date().toISOString().substring(0,16)}"/>
      </div>
    </div>

    <div class="row g-2 mb-3">
      <div class="col">
        <label class="form-label">Bodega Origen</label>
        <select class="form-select" id="f_bodegaOrigenId">
          <option value="">— Ninguna —</option>
          ${optBodegas(bodegas).replace(`value="${selOrigenId}"`, `value="${selOrigenId}" selected`)}
        </select>
      </div>
      <div class="col">
        <label class="form-label">Bodega Destino</label>
        <select class="form-select" id="f_bodegaDestinoId">
          <option value="">— Ninguna —</option>
          ${optBodegas(bodegas).replace(`value="${selDestinoId}"`, `value="${selDestinoId}" selected`)}
        </select>
      </div>
    </div>

    <div class="mb-2 d-flex align-items-center justify-content-between">
      <label class="form-label mb-0">Productos del movimiento</label>
      <button type="button" class="btn-add-producto" onclick="addProductoRow()">+ Agregar producto</button>
    </div>

    <div id="productosContainer" class="productos-container"></div>

    <template id="productoRowTpl">
      <div class="producto-row">
        <select class="form-select prod-select">
          <option value="">Selecciona un producto…</option>
          ${optProductos}
        </select>
        <input type="number" class="form-control prod-qty" min="1" value="1" placeholder="Cant."/>
        <button type="button" class="btn-remove-prod" onclick="this.closest('.producto-row').remove()">✕</button>
      </div>
    </template>
  `;
}

function addProductoRow() {
  const tpl       = document.getElementById('productoRowTpl');
  const container = document.getElementById('productosContainer');
  if (!tpl || !container) return;
  container.appendChild(tpl.content.cloneNode(true));
}

/* ── GETTERS ─────────────────────────────────── */

const GETTERS = {
  usuarios: (editing) => {
    const body = {
      nombre: document.getElementById('f_nombre')?.value,
      email:  document.getElementById('f_email')?.value,
      rol:    document.getElementById('f_rol')?.value,
      activo: document.getElementById('f_activo')?.value === 'true'
    };
    if (!editing) body.password = document.getElementById('f_password')?.value;
    return body;
  },
  productos: () => ({
    nombre:    document.getElementById('f_nombre')?.value,
    categoria: document.getElementById('f_categoria')?.value,
    precio:    parseFloat(document.getElementById('f_precio')?.value) || null
  }),
  bodegas: () => ({
    nombre:    document.getElementById('f_nombre')?.value,
    ubicacion: document.getElementById('f_ubicacion')?.value,
    capacidad: parseInt(document.getElementById('f_capacidad')?.value) || null,
    encargado: document.getElementById('f_encargado')?.value
  }),
  movimientos: () => {
    const rows     = document.querySelectorAll('#productosContainer .producto-row');
    const detalles = [];
    rows.forEach(row => {
      const pid = parseInt(row.querySelector('.prod-select')?.value);
      const qty = parseInt(row.querySelector('.prod-qty')?.value) || 1;
      if (pid) detalles.push({ productoId: pid, cantidad: qty });
    });
    return {
      tipoMovimiento:  document.getElementById('f_tipo')?.value,
      usuarioId:       parseInt(document.getElementById('f_usuarioId')?.value),
      bodegaOrigenId:  parseInt(document.getElementById('f_bodegaOrigenId')?.value) || null,
      bodegaDestinoId: parseInt(document.getElementById('f_bodegaDestinoId')?.value) || null,
      fecha:           document.getElementById('f_fecha')?.value || new Date().toISOString(),
      detalles
    };
  }
};

/* ── MODALS ──────────────────────────────────── */

async function openCreateModal() {
  editingId = null;
  const cfg = SECTIONS[currentSection];
  document.getElementById('modalTitle').textContent = `Nuevo ${cfg.title.replace(/s$/, '')}`;

  if (currentSection === 'movimientos') {
    document.getElementById('modalBody').innerHTML =
      '<div class="loader-wrap"><div class="loader-dot"></div><div class="loader-dot"></div><div class="loader-dot"></div></div>';
    const modal = new bootstrap.Modal(document.getElementById('mainModal'));
    modal.show();
    try {
      const html = await buildMovimientoForm();
      document.getElementById('modalBody').innerHTML = html;
      addProductoRow(); // start with one empty row
    } catch (err) {
      document.getElementById('modalBody').innerHTML =
        `<p style="color:var(--danger);font-family:var(--font-mono);font-size:.82rem">Error cargando datos: ${err.message}</p>`;
    }
  } else {
    document.getElementById('modalBody').innerHTML = FORMS[currentSection]?.() || '<p>No disponible</p>';
    new bootstrap.Modal(document.getElementById('mainModal')).show();
  }
}

async function openEditModal(id) {
  editingId = id;
  const cfg = SECTIONS[currentSection];
  document.getElementById('modalTitle').textContent = `Editar ${cfg.title.replace(/s$/, '')} #${id}`;
  document.getElementById('modalBody').innerHTML =
    '<div class="loader-wrap"><div class="loader-dot"></div><div class="loader-dot"></div><div class="loader-dot"></div></div>';
  const modal = new bootstrap.Modal(document.getElementById('mainModal'));
  modal.show();

  try {
    const data = await apiFetch(`${cfg.endpoint}/${id}`);

    if (currentSection === 'movimientos') {
      const html = await buildMovimientoForm(data);
      document.getElementById('modalBody').innerHTML = html;

      // Restore producto rows
      const detalles = data.detalles || [];
      if (detalles.length) {
        detalles.forEach(d => {
          addProductoRow();
          const container = document.getElementById('productosContainer');
          const lastRow   = container.lastElementChild;
          if (lastRow) {
            lastRow.querySelector('.prod-select').value = d.producto?.id || '';
            lastRow.querySelector('.prod-qty').value    = d.cantidad || 1;
          }
        });
      } else {
        addProductoRow();
      }
    } else {
      document.getElementById('modalBody').innerHTML = FORMS[currentSection]?.(data) || '<p>No disponible</p>';
    }
  } catch (err) {
    document.getElementById('modalBody').innerHTML =
      `<p style="color:var(--danger);font-family:var(--font-mono);font-size:.82rem">Error: ${err.message}</p>`;
  }
}

async function saveModal() {
  const cfg    = SECTIONS[currentSection];
  const getter = GETTERS[currentSection];
  if (!getter) return;

  const body   = getter(!!editingId);
  const method = editingId ? 'PUT' : 'POST';
  const path   = editingId ? `${cfg.endpoint}/${editingId}` : cfg.endpoint;

  try {
    await apiFetch(path, { method, body: JSON.stringify(body) });
    bootstrap.Modal.getInstance(document.getElementById('mainModal'))?.hide();
    showAlert(editingId ? 'Registro actualizado ✓' : 'Registro creado ✓', 'success');
    loadTable(currentSection);
  } catch (err) {
    showAlert(`Error: ${err.message}`, 'error');
  }
}

/* ── DELETE ──────────────────────────────────── */

function openDeleteModal(id) {
  deletingId = id;
  const modal = new bootstrap.Modal(document.getElementById('deleteModal'));
  modal.show();
  document.getElementById('confirmDeleteBtn').onclick = async () => {
    const cfg = SECTIONS[currentSection];
    try {
      await apiFetch(`${cfg.endpoint}/${deletingId}`, { method: 'DELETE' });
      bootstrap.Modal.getInstance(document.getElementById('deleteModal'))?.hide();
      showAlert('Registro eliminado ✓', 'success');
      loadTable(currentSection);
    } catch (err) {
      bootstrap.Modal.getInstance(document.getElementById('deleteModal'))?.hide();
      showAlert(`Error al eliminar: ${err.message}`, 'error');
    }
  };
}

/* ── ALERT ───────────────────────────────────── */

function showAlert(msg, type = 'success') {
  const el = document.getElementById('globalAlert');
  el.textContent = msg;
  el.className = `global-alert ${type}`;
  el.classList.remove('d-none');
  setTimeout(() => el.classList.add('d-none'), 3500);
}
