'use strict';

// ── State ─────────────────────────────────────────────────────────────────
let currentUser = null;

// ── Boot ──────────────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', async () => {
  await checkLoginStatus();
  showPage('home');
  loadProducts();
  bindForms();
  loadHomeFeatured();
});

// ── Page navigation ───────────────────────────────────────────────────────
function showPage(name) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));

  const target = document.getElementById(name + 'Page');
  if (!target) return;
  target.classList.add('active');

  if (name === 'sell' && !currentUser) { showPage('login'); return; }
  if (name === 'products')  loadProducts();
  if (name === 'dashboard') loadDashboard();
}
window.showPage = showPage;

// ── Toast ─────────────────────────────────────────────────────────────────
function toast(msg, type = 'info') {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3800);
}

// ── Auth helpers ──────────────────────────────────────────────────────────
async function checkLoginStatus() {
  try {
    const res  = await fetch('user.php?action=check');
    const data = await res.json();
    currentUser = data.loggedIn ? data.user : null;
  } catch {
    currentUser = null;
  }
  updateNav();
}
window.checkLoginStatus = checkLoginStatus;

function updateNav() {
  const loggedIn = !!currentUser;
  const isAdmin  = loggedIn && currentUser.user_type === 'admin';

  setVisible('loginBtn',      !loggedIn);
  setVisible('registerBtn',   !loggedIn);
  setVisible('logoutBtn',     loggedIn);
  setVisible('sellLink',      loggedIn && !isAdmin);
  setVisible('dashboardLink', loggedIn && !isAdmin);
  setVisible('adminLink',     isAdmin);
  setVisible('userInfo',      loggedIn);

  if (loggedIn) {
    const el = document.getElementById('userInfo');
    if (el) {
      const initials = currentUser.username.slice(0, 2).toUpperCase();
      el.innerHTML = '<span class="nav-avatar">' + initials + '</span> ' + escHtml(currentUser.username);
    }
  }
}

function setVisible(id, show) {
  const el = document.getElementById(id);
  if (el) el.style.display = show ? '' : 'none';
}

async function logout() {
  await fetch('user.php?action=logout');
  currentUser = null;
  updateNav();
  showPage('home');
  toast('You have been logged out.', 'info');
}
window.logout = logout;

// ── Forms ─────────────────────────────────────────────────────────────────
function bindForms() {

  // Login
  document.getElementById('loginForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const btn      = e.target.querySelector('[type=submit]');
    const email    = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;

    setLoading(btn, true);
    try {
      const res  = await fetch('login.php', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ email, password })
      });
      const data = await res.json();

      if (data.success) {
        currentUser = data.user;
        updateNav();
        e.target.reset();
        toast('Welcome back, ' + currentUser.username + '! 👋', 'success');
        if (currentUser.user_type === 'admin') {
          showPage('admin'); loadAdminStats(); switchAdminTab('pending');
        } else {
          showPage('home');
        }
      } else {
        toast(data.message || 'Login failed.', 'error');
      }
    } catch {
      toast('Network error. Please try again.', 'error');
    }
    setLoading(btn, false);
  });

  // Register
  document.getElementById('registerForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const btn      = e.target.querySelector('[type=submit]');
    const username = document.getElementById('regUsername').value.trim();
    const email    = document.getElementById('regEmail').value.trim();
    const password = document.getElementById('regPassword').value;

    if (password.length < 6) { toast('Password must be at least 6 characters.', 'error'); return; }

    setLoading(btn, true);
    try {
      const res  = await fetch('register.php', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ username, email, password })
      });
      const data = await res.json();

      if (data.success) {
        toast('Account created! Please log in.', 'success');
        e.target.reset();
        showPage('login');
      } else {
        toast(data.message || 'Registration failed.', 'error');
      }
    } catch {
      toast('Network error. Please try again.', 'error');
    }
    setLoading(btn, false);
  });

  // Sell
  document.getElementById('sellForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    if (!currentUser) { showPage('login'); return; }

    const btn = e.target.querySelector('[type=submit]');
    const fd  = new FormData();
    fd.append('title',       document.getElementById('productTitle').value.trim());
    fd.append('description', document.getElementById('productDesc').value.trim());
    fd.append('price',       document.getElementById('productPrice').value);
    fd.append('category',    document.getElementById('productCategory').value);

    const imageFile = document.getElementById('productImage').files[0];
    if (imageFile) fd.append('image', imageFile);

    setLoading(btn, true);
    try {
      const res  = await fetch('products.php?action=add', { method: 'POST', body: fd });
      const data = await res.json();

      if (data.success) {
        toast('Listing submitted! Goes live after admin review. ✅', 'success');
        e.target.reset();
        removePreview();
        showPage('dashboard');
        loadDashboard();
      } else {
        toast(data.message || 'Failed to list product.', 'error');
      }
    } catch {
      toast('Network error. Please try again.', 'error');
    }
    setLoading(btn, false);
  });

  // Image preview
  document.getElementById('productImage')?.addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      let prev = document.getElementById('imagePreview');
      if (!prev) {
        prev = document.createElement('img');
        prev.id = 'imagePreview';
        prev.style.cssText = 'width:100%;max-height:200px;object-fit:cover;border-radius:8px;margin-top:.75rem;border:1px solid var(--border)';
        e.target.parentNode.appendChild(prev);
      }
      prev.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });

  // Live search
  document.getElementById('searchInput')?.addEventListener('input', debounce(loadProducts, 300));
  document.getElementById('categoryFilter')?.addEventListener('change', loadProducts);
}

function removePreview() {
  document.getElementById('imagePreview')?.remove();
}

// ── Products listing ──────────────────────────────────────────────────────
async function loadProducts() {
  const category = document.getElementById('categoryFilter')?.value || '';
  const search   = document.getElementById('searchInput')?.value   || '';
  const list     = document.getElementById('productsList');
  if (!list) return;

  list.innerHTML = '<p style="color:var(--ink-soft);padding:1rem 0">Loading products…</p>';

  try {
    const url = 'php/products.php?action=getAll'
      + '&category=' + encodeURIComponent(category)
      + '&search='   + encodeURIComponent(search);
    const res      = await fetch(url);
    const products = await res.json();

    if (!Array.isArray(products) || products.length === 0) {
      list.innerHTML = '<div class="list-empty" style="grid-column:1/-1"><div class="empty-icon">🛍️</div><p>No products found. Be the first to list something!</p></div>';
      return;
    }

    list.innerHTML = products.map(p => productCard(p)).join('');
  } catch {
    list.innerHTML = '<p style="color:var(--danger);padding:1rem 0">Failed to load products. Check server connection.</p>';
  }
}
window.loadProducts = loadProducts;

async function loadHomeFeatured() {
  const list = document.getElementById('homeProductsList');
  if (!list) return;
  try {
    const res      = await fetch('products.php?action=getAll');
    const products = await res.json();
    if (!Array.isArray(products) || products.length === 0) {
      list.innerHTML = '<p style="color:var(--ink-soft)">No listings yet — be the first to sell!</p>';
      return;
    }
    list.innerHTML = products.slice(0, 4).map(p => productCard(p, true)).join('');
  } catch {}
}

function productCard(p, isHome = false) {
  const imgHtml = p.image && p.image !== 'placeholder.png'
    ? '<img src="uploads/' + escHtml(p.image) + '" alt="' + escHtml(p.title) + '" loading="lazy">'
    : '<div class="product-img-placeholder">📦</div>';

  let action = '';
  if (isHome) {
    action = '<button class="btn btn-ghost btn-sm" onclick="showPage(\'products\')">Browse</button>';
  } else if (!currentUser) {
    action = '<button class="btn btn-ghost btn-sm" onclick="showPage(\'login\')">Log in to Buy</button>';
  } else if (parseInt(p.seller_id) !== currentUser.id) {
    action = '<button class="btn btn-success btn-sm" onclick="buyProduct(' + p.id + ', \'' + escAttr(p.title) + '\')">Buy Now</button>';
  }

  return '<div class="product-card">'
    + imgHtml
    + '<div class="product-body">'
    + '<div class="product-category">' + escHtml(p.category) + '</div>'
    + '<div class="product-title">' + escHtml(p.title) + '</div>'
    + '<div class="product-desc">' + escHtml((p.description || '').slice(0, 90)) + (p.description && p.description.length > 90 ? '…' : '') + '</div>'
    + '<div class="product-footer"><div>'
    + '<div class="product-price">R ' + parseFloat(p.price).toFixed(2) + '</div>'
    + '<div class="product-seller">by ' + escHtml(p.seller_username) + '</div>'
    + '</div>' + action + '</div>'
    + '</div></div>';
}

// ── Buy ───────────────────────────────────────────────────────────────────
async function buyProduct(productId, title) {
  if (!currentUser) { showPage('login'); return; }
  if (!confirm('Buy "' + title + '" now?\n\nYou will need to contact the seller to arrange payment and collection.')) return;

  try {
    const res  = await fetch('products.php?action=buy', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ product_id: productId })
    });
    const data = await res.json();
    if (data.success) {
      toast('Purchase recorded! 🎉 Contact the seller to arrange collection.', 'success');
      loadProducts();
    } else {
      toast(data.message || 'Purchase failed.', 'error');
    }
  } catch {
    toast('Network error. Please try again.', 'error');
  }
}
window.buyProduct = buyProduct;

// ── Dashboard ─────────────────────────────────────────────────────────────
async function loadDashboard() {
  if (!currentUser) return;
  loadMyListings();
  loadMyOrders();
}
window.loadDashboard = loadDashboard;

async function loadMyListings() {
  const list = document.getElementById('myListingsList');
  if (!list) return;
  list.innerHTML = '<p style="color:var(--ink-soft)">Loading…</p>';

  try {
    const res      = await fetch('user.php?action=mylistings');
    const products = await res.json();

    if (!Array.isArray(products) || products.length === 0) {
      list.innerHTML = '<div class="list-empty"><div class="empty-icon">📭</div><p>You haven\'t listed anything yet. <a href="#" onclick="showPage(\'sell\');return false;">List your first item →</a></p></div>';
      return;
    }

    list.innerHTML = products.map(p => {
      const imgEl = (p.image && p.image !== 'placeholder.png')
        ? '<img class="item-row-img" src="uploads/' + escHtml(p.image) + '" alt="">'
        : '<div class="item-row-img" style="background:var(--brand-lt);display:flex;align-items:center;justify-content:center;font-size:1.5rem;">📦</div>';

      const deleteBtn = (p.status !== 'sold')
        ? '<button class="btn btn-danger btn-sm" onclick="deleteMyProduct(' + p.id + ')">Delete</button>'
        : '';

      return '<div class="item-row">'
        + imgEl
        + '<div class="item-row-body">'
        + '<div class="item-row-title">' + escHtml(p.title) + '</div>'
        + '<div class="item-row-meta">R ' + parseFloat(p.price).toFixed(2) + ' &nbsp;·&nbsp; ' + escHtml(p.category) + '</div>'
        + '<div style="margin-top:.35rem"><span class="badge badge-' + p.status + '">' + p.status + '</span></div>'
        + '<div class="item-row-actions">' + deleteBtn + '</div>'
        + '</div></div>';
    }).join('');
  } catch {
    list.innerHTML = '<p style="color:var(--danger)">Failed to load listings.</p>';
  }
}
window.loadMyListings = loadMyListings;

async function loadMyOrders() {
  const list = document.getElementById('myOrdersList');
  if (!list) return;
  list.innerHTML = '<p style="color:var(--ink-soft)">Loading…</p>';

  try {
    const res    = await fetch('user.php?action=orders');
    const orders = await res.json();

    if (!Array.isArray(orders) || orders.length === 0) {
      list.innerHTML = '<div class="list-empty"><div class="empty-icon">🛒</div><p>No purchases yet — <a href="#" onclick="showPage(\'products\');return false;">go explore!</a></p></div>';
      return;
    }

    list.innerHTML = orders.map(o => {
      const imgEl = (o.image && o.image !== 'placeholder.png')
        ? '<img class="item-row-img" src="uploads/' + escHtml(o.image) + '" alt="">'
        : '<div class="item-row-img" style="background:var(--brand-lt);display:flex;align-items:center;justify-content:center;font-size:1.5rem;">📦</div>';

      const date = new Date(o.order_date).toLocaleDateString('en-ZA', { dateStyle: 'medium' });
      return '<div class="item-row">'
        + imgEl
        + '<div class="item-row-body">'
        + '<div class="item-row-title">' + escHtml(o.title) + '</div>'
        + '<div class="item-row-meta">R ' + parseFloat(o.price).toFixed(2)
        + ' &nbsp;·&nbsp; Sold by ' + escHtml(o.seller_name)
        + ' &nbsp;·&nbsp; ' + date + '</div>'
        + '<div style="margin-top:.35rem"><span class="badge badge-' + o.order_status + '">' + o.order_status + '</span></div>'
        + '</div></div>';
    }).join('');
  } catch {
    list.innerHTML = '<p style="color:var(--danger)">Failed to load purchases.</p>';
  }
}

async function deleteMyProduct(id) {
  if (!confirm('Delete this listing permanently?')) return;
  try {
    const res  = await fetch('products.php?action=delete&id=' + id);
    const data = await res.json();
    if (data.success) { toast('Listing deleted.', 'info'); loadMyListings(); }
    else              { toast(data.message || 'Delete failed.', 'error'); }
  } catch {
    toast('Network error.', 'error');
  }
}
window.deleteMyProduct = deleteMyProduct;

// ── Tab switchers ─────────────────────────────────────────────────────────
function switchTab(name) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));
  document.getElementById('tab-' + name)?.classList.add('active');
  document.getElementById('panel-' + name)?.classList.remove('hidden');
}
window.switchTab = switchTab;

function switchAdminTab(name) {
  document.querySelectorAll('.admin-tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.admin-tab-panel').forEach(p => p.classList.add('hidden'));
  document.getElementById('atab-' + name)?.classList.add('active');
  document.getElementById('apanel-' + name)?.classList.remove('hidden');
  if (name === 'pending') loadAdminPending();
  if (name === 'users')   loadAdminUsers();
}
window.switchAdminTab = switchAdminTab;

// ── Admin ─────────────────────────────────────────────────────────────────
async function loadAdminStats() {
  try {
    const res  = await fetch('adminproducts.php?action=stats');
    const data = await res.json();
    if (data.users == null) return;
    document.getElementById('stat-users')?.    textContent && (document.getElementById('stat-users').textContent     = data.users);
    document.getElementById('stat-products')?.textContent && (document.getElementById('stat-products').textContent = data.products);
    document.getElementById('stat-orders')?.  textContent && (document.getElementById('stat-orders').textContent   = data.orders);
    document.getElementById('stat-pending')?.  textContent && (document.getElementById('stat-pending').textContent  = data.pending);

    // Simpler: just set directly
    ['users','products','orders','pending'].forEach(k => {
      const el = document.getElementById('stat-' + k);
      if (el) el.textContent = data[k];
    });
  } catch {}
}
window.loadAdminStats = loadAdminStats;

async function loadAdminPending() {
  const tbody = document.getElementById('adminPendingList');
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="5" style="padding:1rem;color:var(--ink-soft)">Loading…</td></tr>';

  try {
    const res  = await fetch('adminproducts.php?action=pending');
    const rows = await res.json();

    if (!Array.isArray(rows) || rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" style="padding:1rem;color:var(--ink-soft)">No pending listings 🎉</td></tr>';
      return;
    }

    tbody.innerHTML = rows.map(p => '<tr>'
      + '<td><strong>' + escHtml(p.title) + '</strong><br><small style="color:var(--ink-soft)">' + escHtml((p.description || '').slice(0,60)) + '…</small></td>'
      + '<td>' + escHtml(p.seller_username) + '</td>'
      + '<td>' + escHtml(p.category) + '</td>'
      + '<td>R ' + parseFloat(p.price).toFixed(2) + '</td>'
      + '<td style="white-space:nowrap">'
      + '<button class="btn btn-success btn-sm" onclick="adminApprove(' + p.id + ')">✓ Approve</button> '
      + '<button class="btn btn-danger btn-sm"  onclick="adminReject('  + p.id + ')">✗ Reject</button>'
      + '</td></tr>'
    ).join('');
  } catch {
    tbody.innerHTML = '<tr><td colspan="5" style="color:var(--danger)">Failed to load.</td></tr>';
  }
}
window.loadAdminPending = loadAdminPending;

async function adminApprove(id) {
  try {
    await fetch('adminproducts.php?action=approve&id=' + id);
    toast('Product approved and live! ✅', 'success');
    loadAdminPending(); loadAdminStats();
  } catch { toast('Error approving product.', 'error'); }
}
window.adminApprove = adminApprove;

async function adminReject(id) {
  if (!confirm('Reject and permanently delete this product?')) return;
  try {
    await fetch('adminproducts.php?action=reject&id=' + id);
    toast('Product rejected and removed.', 'info');
    loadAdminPending(); loadAdminStats();
  } catch { toast('Error rejecting product.', 'error'); }
}
window.adminReject = adminReject;

async function loadAdminUsers() {
  const tbody = document.getElementById('adminUsersList');
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="5" style="padding:1rem;color:var(--ink-soft)">Loading…</td></tr>';

  try {
    const res   = await fetch('adminproducts.php?action=users');
    const users = await res.json();

    tbody.innerHTML = users.map(u => '<tr>'
      + '<td>' + u.id + '</td>'
      + '<td>' + escHtml(u.username) + '</td>'
      + '<td>' + escHtml(u.email) + '</td>'
      + '<td><span class="badge badge-' + u.user_type + '">' + u.user_type + '</span></td>'
      + '<td style="white-space:nowrap">'
      + (u.user_type !== 'admin'
          ? '<button class="btn btn-primary btn-sm" onclick="makeAdmin(' + u.id + ')">Make Admin</button> '
          + '<button class="btn btn-danger btn-sm"  onclick="deleteUser(' + u.id + ')">Delete</button>'
          : '—')
      + '</td></tr>'
    ).join('');
  } catch {
    tbody.innerHTML = '<tr><td colspan="5" style="color:var(--danger)">Failed to load.</td></tr>';
  }
}
window.loadAdminUsers = loadAdminUsers;

async function makeAdmin(id) {
  if (!confirm('Grant admin access to this user?')) return;
  await fetch('adminproducts.php?action=makeAdmin&id=' + id);
  toast('User promoted to admin.', 'success');
  loadAdminUsers();
}
window.makeAdmin = makeAdmin;

async function deleteUser(id) {
  if (!confirm('Permanently delete this user and all their listings?')) return;
  await fetch('adminproducts.php?action=deleteUser&id=' + id);
  toast('User deleted.', 'info');
  loadAdminUsers(); loadAdminStats();
}
window.deleteUser = deleteUser;

// ── Utilities ─────────────────────────────────────────────────────────────
function escHtml(s) {
  return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function escAttr(s) {
  return String(s ?? '').replace(/'/g, "\\'").replace(/"/g, '&quot;');
}
function setLoading(btn, loading) {
  if (!btn) return;
  if (loading) { btn._txt = btn.innerHTML; btn.innerHTML = '<span class="spinner"></span>'; btn.disabled = true; }
  else         { btn.innerHTML = btn._txt || 'Submit'; btn.disabled = false; }
}
function debounce(fn, ms) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}
