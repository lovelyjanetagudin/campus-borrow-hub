// ---------- storage (localStorage with in-memory fallback) ----------
const mem = {};
const ls = {
  get(k, d) {
    try {
      const v = localStorage.getItem(k);
      return v ? JSON.parse(v) : (k in mem ? mem[k] : d);
    } catch (e) {
      return k in mem ? mem[k] : d;
    }
  },
  set(k, v) {
    mem[k] = v;
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch (e) {}
  }
};

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[c]));

const fmt = t => new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

// ---------- seed data ----------
if (!ls.get('cbh_users')) ls.set('cbh_users', []);
{
  const u0 = ls.get('cbh_users', []);
  const u1 = u0.filter(x => !(x.id === 'admin' && x.pw === 'admin123' && x.name === 'Administrator'));
  if (u1.length !== u0.length) ls.set('cbh_users', u1);
}

if (!ls.get('cbh_items')) ls.set('cbh_items', [
  { id: 1, name: 'Laptop', emoji: 'laptop', stock: 5 },
  { id: 2, name: 'Digital Camera', emoji: 'camera', stock: 2 },
  { id: 3, name: 'Projector', emoji: 'projector', stock: 2 },
  { id: 4, name: 'USB Microphone', emoji: 'mic', stock: 4 },
  { id: 5, name: 'Camera Tripod', emoji: 'tripod', stock: 3 },
  { id: 7, name: 'Speaker', emoji: 'speaker', stock: 3 },
  { id: 8, name: 'Calculator', emoji: 'calculator', stock: 5 }
]);

if (!ls.get('cbh_requests')) ls.set('cbh_requests', []);
if (!ls.get('cbh_mig_nobooks')) {
  ls.set('cbh_items', ls.get('cbh_items', []).filter(i => i.name !== 'Reference Books'));
  ls.set('cbh_mig_nobooks', 1);
}

const users = () => ls.get('cbh_users', []);
const items = () => ls.get('cbh_items', []);
const reqs = () => ls.get('cbh_requests', []);

// ---------- app state ----------
let view = 'login';
let me = null;
let flash = null;
let query = '';
let tab = 'overview';
let signupPhoto = '';
let forgotFrom = 'login';
let reqFilter = 'All';
let resetTargetId = null;

const sess = ls.get('cbh_session', null);
if (sess) {
  me = users().find(u => u.id === sess);
  if (me) view = me.role === 'admin' ? 'admin' : 'home';
}

const cartKey = () => 'cbh_cart_' + me.id;
const getCart = () => ls.get(cartKey(), []);
const setFlash = (type, text) => { flash = { type, text }; };
const flashHTML = () => {
  if (!flash) return '';
  const f = flash;
  flash = null;
  return `<div class="msg ${f.type}">${f.text}</div>`;
};
const go = v => {
  view = v;
  render();
  window.scrollTo(0, 0);
};
const avatar = (u, cls = 'sm-av') =>
  u.photo ? `<img class="${cls}" src="${u.photo}" alt="">` : `<span class="${cls}">${ic('user', 18)}</span>`;

// ---------- image resize ----------
function readPhoto(file, cb) {
  if (!file) return;
  if (!/^image\//.test(file.type)) {
    alert('Please choose an image file.');
    return;
  }
  const r = new FileReader();
  r.onload = () => {
    const img = new Image();
    img.onload = () => {
      const s = 200;
      const c = document.createElement('canvas');
      c.width = c.height = s;
      const m = Math.min(img.width, img.height);
      c.getContext('2d').drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, s, s);
      cb(c.toDataURL('image/jpeg', 0.8));
    };
    img.src = r.result;
  };
  r.readAsDataURL(file);
}

// ---------- black line icons ----------
const ICONS = {
  laptop: '<rect x="4" y="5" width="16" height="11" rx="1"/><path d="M2 19h20"/>',
  camera: '<path d="M4 8h3l2-2h6l2 2h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  projector: '<rect x="3" y="8" width="18" height="9" rx="2"/><circle cx="14" cy="12.5" r="2.5"/><path d="M6 17v2M18 17v2"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6"/>',
  tripod: '<path d="M12 4v8M12 12l-6 8M12 12l6 8M12 12v8M9 4h6"/>',
  speaker: '<rect x="6" y="3" width="12" height="18" rx="2"/><circle cx="12" cy="15" r="3"/><circle cx="12" cy="7.5" r="1"/>',
  book: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
  calculator: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h2M12 11h1M15 11h1M8 15h2M12 15h1M15 15h1"/>',
  box: '<path d="M4 8l8-4 8 4v9l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v9"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  cart: '<path d="M3 4h3l2.5 11h10l2-8H7"/><circle cx="10" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
  clipboard: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9zM8.5 12l1.5 1.5 2.5-3M14 12h2.5M8.5 17l1.5 1.5 2.5-3M14 17h2.5"/>',
  idcard: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M5.5 16c.5-2 5.5-2 7 0M14 10h4M14 14h4"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>'
};

const ic = (k, sz = 22) =>
  `<svg class="ic" viewBox="0 0 24 24" width="${sz}" height="${sz}" fill="none" stroke="#000" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k] || ICONS.box}</svg>`;

const iconOf = i => {
  if (ICONS[i.emoji]) return i.emoji;
  const n = (i.name || '').toLowerCase();
  return [
    ['laptop', 'laptop'],
    ['camera', 'camera'],
    ['project', 'projector'],
    ['mic', 'mic'],
    ['tripod', 'tripod'],
    ['speaker', 'speaker'],
    ['book', 'book'],
    ['calc', 'calculator']
  ].find(([w]) => n.includes(w))?.[1] || 'box';
};

// ---------- activity log & status helpers ----------
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const LAB = {
  Pending: 'SUBMITTED / PENDING',
  Approved: 'APPROVED',
  Borrowed: 'MARKED AS PICKED UP',
  Returned: 'RETURNED & CHECKED',
  Declined: 'DECLINED',
  Overdue: 'MARKED OVERDUE'
};
const stOf = r => (r.status === 'Borrowed' && r.due < today()) ? 'Overdue' : r.status;

function log(text) {
  const l = ls.get('cbh_log', []);
  l.push({ t: Date.now(), text });
  ls.set('cbh_log', l.slice(-100));
}

function logReq(r, st) {
  log(`Request #${r.no || '—'} — ${r.item.toUpperCase()} → STATUS: ${LAB[st]}`);
}

function syncOverdue() {
  const r = reqs();
  let ch = false;
  r.forEach(x => {
    if (stOf(x) === 'Overdue' && !x.odLogged) {
      x.odLogged = true;
      ch = true;
      logReq(x, 'Overdue');
    }
  });
  if (ch) ls.set('cbh_requests', r);
}

// ---------- views ----------
let loginRole = 'user';

function loginView() {
  const adm = loginRole === 'admin';
  return `<div class="card auth center">
    <h1 class="logo">Campus Borrow Hub</h1>
    <b>Your School Equipment, Ready When You Need It</b>
    <div class="seg"><button type="button" class="${adm ? '' : 'on'}" data-role="user">${ic('user', 18)} Student</button><button type="button" class="${adm ? 'on' : ''}" data-role="admin">${ic('idcard', 18)} Admin</button></div>
    <h2 style="font-weight:500;margin:20px 0 0">${adm ? 'ADMIN LOGIN' : 'WELCOME BACK!'}</h2>
    ${flashHTML()}
    ${adm ? `<form id="adminLoginForm">
      <input id="aid" placeholder="Admin ID" autocomplete="username" required>
      <input id="apw" type="password" placeholder="Password" autocomplete="current-password" required>
      <div class="right"><button type="button" class="link" data-go="forgot">Forgot password?</button></div>
      <button class="btn" type="submit">Sign in</button>
    </form><p class="tag">Only authorized school staff may access this area</p>
    <p>Need an admin account? <button class="link" data-go="signup">Sign up</button></p>`
    : `<form id="loginForm">
      <input id="lid" placeholder="School ID" autocomplete="username" required>
      <input id="lpw" type="password" placeholder="Password" autocomplete="current-password" required>
      <div class="right"><button type="button" class="link" data-go="forgot">Forgot password?</button></div>
      <button class="btn" type="submit">Log in</button>
    </form><p>Don't have an account? <button class="link" data-go="signup">Sign up</button></p>`}
  </div>`;
}

function signupView() {
  const adm = loginRole === 'admin';
  return `<div class="card auth center">
    <h1 class="logo">Campus Borrow Hub</h1>
    <div class="seg"><button type="button" class="${adm ? '' : 'on'}" data-role="user">${ic('user', 18)} Student</button><button type="button" class="${adm ? 'on' : ''}" data-role="admin">${ic('idcard', 18)} Admin</button></div>
    <b style="display:block;margin-top:14px">${adm ? 'CREATE ADMIN ACCOUNT' : 'CREATE ACCOUNT'}</b>
    ${flashHTML()}
    <form id="signupForm">
      <div class="avatar" id="avBtn" title="Add profile picture">${signupPhoto ? `<img src="${signupPhoto}" alt="">` : ic('camera', 34)}</div>
      <small class="tag">Tap the circle to add a profile picture</small>
      <input type="file" id="photoIn" accept="image/*" hidden>
      <input id="sname" placeholder="Full Name" required>
      <input id="smail" type="email" placeholder="Email Address" required>
      <input id="sphone" placeholder="Phone / Contact #" required>
      <input id="sid" placeholder="${adm ? 'Admin ID' : 'School ID Number'}" required>
      ${adm ? '<input id="scode" type="password" placeholder="Staff access code" required>' + (users().some(x => x.role === 'admin') ? '' : `<p class="tag" style="margin:2px 0 8px">No admin account yet. For the first admin, the staff access code is <b>${esc(ls.get('cbh_cfg', {}).code || 'STAFF2026')}</b>.</p>`) : ''}
      <input id="spw" type="password" placeholder="Password (min. 6 characters)" required>
      <input id="spw2" type="password" placeholder="Confirm password" required>
      <label class="right" style="display:block"><input type="checkbox" id="showpw" style="width:auto;margin:0 6px 0 0"> Show password</label>
      <button class="btn" type="submit">Create Account</button>
    </form>
    <p>Already registered? <button class="link" data-go="login">Log in</button></p>
  </div>`;
}

function forgotView() {
  return `<div class="card auth center">
    <h1 class="logo">Campus Borrow Hub</h1>
    <b style="font-size:1.3rem">RESET PASSWORD</b>
    <p class="tag">Enter your School ID or Admin ID and the email you registered with.</p>
    ${flashHTML()}
    <form id="forgotForm">
      <input id="fid" placeholder="School ID / Admin ID" required>
      <input id="fmail" type="email" placeholder="Registered email address" required>
      <input id="fpw" type="password" placeholder="New password (min. 6 characters)" required>
      <input id="fpw2" type="password" placeholder="Confirm new password" required>
      <button class="btn" type="submit">Change Password</button>
    </form>
    <p><button class="link" data-go="${forgotFrom}">Back to log in</button></p>
  </div>`;
}

function navHTML() {
  const n = getCart().length;
  return `<div class="card nav">
    <h1 class="logo">Campus Borrow Hub</h1>
    <div class="links"><a class="${view === 'home' ? 'on' : ''}" data-go="home">HOME</a><a class="${view === 'pieces' ? 'on' : ''}" data-go="pieces">PIECES</a></div>
    <div class="navr"><form class="search" id="searchForm"><input id="q" placeholder="Search equipment" value="${esc(query)}"><button aria-label="Search">${ic('search')}</button></form>
    <span class="cart" data-go="cart" title="My borrow list">${ic('cart')}${n ? `<b>${n}</b>` : ''}</span>
    <span class="nav-av" data-go="profile" title="My profile">${me.photo ? `<img src="${me.photo}" alt="">` : ic('user', 24)}</span></div>
  </div>`;
}

function noticeHTML() {
  if (!me.notice) return '';
  return `<div class="msg warn"><button class="btn sm" data-act="dismiss">Dismiss</button><b>Your password was changed</b> on ${fmt(me.pwChanged)}. Your account is safe and fully accessible. If this wasn't you, please contact the admin.</div>`;
}

function homeView() {
  return navHTML() + `<div class="card">${noticeHTML()}${flashHTML()}
    <div class="hero"><div class="ico">${['camera', 'laptop', 'projector', 'mic', 'book'].map(k => ic(k)).join('')}</div>
      <h2>Borrow Smart, Learn Better</h2><p>Get what you need, when you need it!</p></div>
    <p class="center"><button class="btn" style="max-width:300px" data-go="pieces">Browse equipment</button></p></div>`;
}

function piecesView() {
  const list = items().filter(i => i.name.toLowerCase().includes(query.toLowerCase()));
  const cart = getCart();
  return navHTML() + `<div class="card">${noticeHTML()}${flashHTML()}<h3>Available Pieces ${query ? `<span class="tag">— results for "${esc(query)}"</span>` : ''}</h3>
    <div class="grid">${list.map(i => `<div class="item"><div class="e">${ic(iconOf(i))}</div><b>${esc(i.name)}</b>
      <div class="tag">${i.stock} available</div>
      <button class="btn sm" data-add="${i.id}" ${(!i.stock || cart.includes(i.id)) ? 'disabled' : ''}>${cart.includes(i.id) ? 'In list' : i.stock ? 'Add to list' : 'Out of stock'}</button></div>`).join('') || '<p>No equipment found.</p>'}</div></div>`;
}

function cartView() {
  const cart = getCart();
  const its = items().filter(i => cart.includes(i.id));
  const min = today();
  const mine = reqs().filter(r => r.uid === me.id).reverse();
  return navHTML() + `<div class="card">${flashHTML()}<h3>My Borrow List</h3>
    ${its.length ? `<table>${its.map(i => `<tr><td>${ic(iconOf(i), 20)} ${esc(i.name)}</td><td class="right"><button class="btn sm red" data-rm="${i.id}">Remove</button></td></tr>`).join('')}</table>
      <label class="tag">Return date</label><input type="date" id="due" min="${min}">
      <button class="btn" data-act="checkout">Submit borrow request</button>` : '<p>Your list is empty. Add items from Pieces.</p>'}
    <h3 style="margin-top:24px">My Requests</h3>
    <div class="tablewrap"><table><tr><th>Item</th><th>Requested</th><th>Return by</th><th>Status</th></tr>
    ${mine.map(r => `<tr><td>${esc(r.item)}</td><td>${fmt(r.at)}</td><td>${esc(r.due)}</td><td><span class="pill ${stOf(r)}">${stOf(r)}</span></td></tr>`).join('') || '<tr><td colspan="4">No requests yet.</td></tr>'}</table></div></div>`;
}

function profileView() {
  return navHTML() + `<div class="card center">${noticeHTML()}${flashHTML()}
    <div class="avatar" id="avBtn2" style="border-style:solid">${me.photo ? `<img src="${me.photo}" alt="">` : ic('user', 24)}</div>
    <input type="file" id="photoIn2" accept="image/*" hidden>
    <small class="tag">Tap the picture to change it</small>
    <h2 style="margin:6px 0">${esc(me.name)}</h2>
    <p>School ID: ${esc(me.id)}<br>${esc(me.email)} · ${esc(me.phone)}</p>
    ${me.pwChanged ? `<p class="tag">Password last changed: ${fmt(me.pwChanged)}</p>` : ''}
    <button class="btn" style="max-width:260px" data-act="logout">Log out</button></div>`;
}

function adminView() {
  syncOverdue();
  const us = users().filter(u => u.role !== 'admin');
  const rq = reqs();
  const it = items();
  const cfg = { low: 2, ...ls.get('cbh_cfg', {}) };
  const cnt = s => rq.filter(r => stOf(r) === s).length;
  const low = it.filter(i => i.stock <= cfg.low);
  const od = cnt('Overdue');
  const T = (k, l) => `<button class="btn ${tab === k ? 'on' : ''}" data-tab="${k}">${l}</button>`;
  let body = '';

  if (tab === 'overview') {
    const logs = ls.get('cbh_log', []).slice(-6).reverse();
    const cards = [['Pending', 'Pending Requests'], ['Approved', 'Approved'], ['Borrowed', 'Borrowed'], ['Overdue', 'Overdue']];
    body = `<div class="adash"><div><b class="fh">Request Status</b><div class="sgrid" style="margin-top:8px">
        ${cards.map(([k, l]) => `<div class="box scard" data-filter="${k}" title="View ${l}"><h4>${l}</h4><span class="n">${cnt(k)}</span></div>`).join('')}</div></div>
      <div class="side">
        <div class="box"><h4>Recent Activity</h4><ul class="act">${logs.map(l => `<li>• [${new Date(l.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}] ${esc(l.text.replace(/[\u{1F300}-\u{1FAFF}\u2300-\u23FF\u2600-\u27BF\uFE0F]/gu, '').replace(/\s+/g, ' '))}</li>`).join('') || '<li>No activity yet.</li>'}</ul></div>
        <div class="box"><h4>Quick Alerts</h4>
          <div class="alert"><span>Low Stock:</span><b>${low.length ? esc(low.map(i => i.name).join(', ')) : 'All stocked'}</b></div>
          <div class="alert"><span>Overdue:</span><b>${od} Item${od === 1 ? '' : 's'}</b></div></div></div>
      <div class="side"><button class="ibtn" data-tab="requests" title="Requests" aria-label="Requests">${ic('clipboard')}</button><button class="ibtn" data-tab="users" title="Users" aria-label="Users">${ic('idcard')}</button><button class="ibtn" data-tab="items" title="Inventory" aria-label="Inventory">${ic('box')}</button><button class="ibtn" data-tab="settings" title="Settings" aria-label="Settings">${ic('gear')}</button></div></div>`;
  } else if (tab === 'requests') {
    const list = rq.slice().reverse().filter(r => reqFilter === 'All' || stOf(r) === reqFilter);
    body = `<select id="rf" style="max-width:220px">${['All', 'Pending', 'Approved', 'Borrowed', 'Overdue', 'Returned', 'Declined'].map(s => `<option ${s === reqFilter ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <div class="tablewrap"><table><tr><th>#</th><th>Borrower</th><th>Item</th><th>Return by</th><th>Status</th><th>Action</th></tr>
      ${list.map(r => {
        const s = stOf(r);
        return `<tr><td>${r.no || '—'}</td><td>${esc(r.uname)} (${esc(r.uid)})</td><td>${esc(r.item)}</td><td>${esc(r.due)}</td><td><span class="pill ${s}">${s}</span></td><td>${
          s === 'Pending' ? `<button class="btn sm" data-st="${r.id}:Approved">Approve</button><button class="btn sm red" data-st="${r.id}:Declined">Decline</button>`
          : s === 'Approved' ? `<button class="btn sm" data-st="${r.id}:Borrowed">Mark picked up</button><button class="btn sm red" data-st="${r.id}:Declined">Cancel</button>`
          : (s === 'Borrowed' || s === 'Overdue') ? `<button class="btn sm" data-st="${r.id}:Returned">Mark returned</button>` : '—'
        }</td></tr>`;
      }).join('') || '<tr><td colspan="6">No requests.</td></tr>'}</table></div>`;
  } else if (tab === 'users') {
    const targetUser = resetTargetId ? us.find(u => u.id === resetTargetId) : null;
    body = `${targetUser ? `<form id="inlineResetForm" class="row" style="background:var(--field);padding:12px;border-radius:4px;margin-bottom:12px;align-items:center">
        <span>Reset password for <b>${esc(targetUser.name)}</b> (${esc(targetUser.id)}):</span>
        <input id="inlineNewPw" type="password" placeholder="New password (min. 6 chars)" required>
        <button class="btn sm" type="submit">Save</button>
        <button class="btn sm red" type="button" data-act="cancelreset">Cancel</button>
      </form>` : ''}
      <div class="tablewrap"><table><tr><th></th><th>Name</th><th>School ID</th><th>Email</th><th>Phone</th><th>Actions</th></tr>
      ${us.map(u => `<tr><td>${avatar(u)}</td><td>${esc(u.name)}</td><td>${esc(u.id)}</td><td>${esc(u.email)}</td><td>${esc(u.phone)}</td>
      <td><button class="btn sm" data-reset="${esc(u.id)}">Reset password</button><button class="btn sm red" data-del="${esc(u.id)}">Delete</button></td></tr>`).join('') || '<tr><td colspan="6">No registered users yet.</td></tr>'}</table></div>`;
  } else if (tab === 'items') {
    body = `<form id="itemForm" class="row"><input id="iname" placeholder="Equipment name" required><select id="iicon">${['laptop', 'camera', 'projector', 'mic', 'tripod', 'speaker', 'book', 'calculator', 'box'].map(k => `<option>${k}</option>`).join('')}</select><input id="istock" type="number" min="0" placeholder="Stock" required><button class="btn" style="margin:6px 0" type="submit">Add</button></form>
      <div class="tablewrap"><table><tr><th>Item</th><th>Stock</th><th></th></tr>
      ${it.map(i => `<tr><td>${ic(iconOf(i), 20)} ${esc(i.name)}</td><td><button class="btn sm" data-stock="${i.id}:-1">−</button> ${i.stock} <button class="btn sm" data-stock="${i.id}:1">+</button></td><td><button class="btn sm red" data-delitem="${i.id}">Remove</button></td></tr>`).join('')}</table></div>`;
  } else {
    body = `<h3>Low-stock alert</h3>
      <form id="cfgForm" class="row"><input id="lowIn" type="number" min="0" value="${cfg.low}" required><button class="btn" style="margin:6px 0" type="submit">Save</button></form>
      <p class="tag">Equipment with this many or fewer left shows under Quick Alerts.</p>
      <h3>Staff access code</h3>
      <form id="codeForm" class="row"><input id="codeIn" placeholder="New staff access code" required><button class="btn" style="margin:6px 0" type="submit">Save</button></form>
      <p class="tag">Needed to create an admin account. Current code: <b>${esc(cfg.code || 'STAFF2026')}</b></p>
      <h3>Change admin password</h3>
      <form id="adminPwForm" style="max-width:420px"><input id="apw0" type="password" placeholder="Current password" required><input id="apw1" type="password" placeholder="New password (min. 6 characters)" required><input id="apw2" type="password" placeholder="Confirm new password" required><button class="btn" type="submit">Update password</button></form>
      <h3>Activity log</h3><button class="btn red" style="max-width:240px" data-act="clearlog">Clear activity log</button>`;
  }

  const bar = tab === 'overview' ? '' : `<div class="tabs">${T('overview', '← Dashboard')}${T('requests', 'Requests')}${T('users', 'Users')}${T('items', 'Inventory')}${T('settings', 'Settings')}</div>`;
  return `<div class="ahead"><h1 class="logo" data-tab="overview" style="cursor:pointer">Campus Borrow Hub</h1><div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">${avatar(me)}<span>${esc(me.name)}</span><h2>ADMIN PANEL</h2></div></div>
    <div class="card">${noticeHTML()}${flashHTML()}${bar}${body}<div class="right" style="margin-top:14px"><button class="btn sm" data-act="logout">Log out</button></div></div>`;
}

function render() {
  const v = {
    login: loginView,
    signup: signupView,
    forgot: forgotView,
    home: homeView,
    pieces: piecesView,
    cart: cartView,
    profile: profileView,
    admin: adminView
  }[view];
  document.getElementById('app').innerHTML = v();
  bind();
}

// ---------- actions ----------
function saveUsers(u) {
  ls.set('cbh_users', u);
  if (me) me = u.find(x => x.id === me.id) || me;
}

function bind() {
  const $ = id => document.getElementById(id);
  if (view === 'signup') {
    $('avBtn').onclick = () => $('photoIn').click();
    $('photoIn').onchange = e => readPhoto(e.target.files[0], d => {
      signupPhoto = d;
      $('avBtn').innerHTML = `<img src="${d}" alt="">`;
    });
    $('showpw').onchange = e => {
      $('spw').type = $('spw2').type = e.target.checked ? 'text' : 'password';
    };
  }
  if (view === 'profile') {
    $('avBtn2').onclick = () => $('photoIn2').click();
    $('photoIn2').onchange = e => readPhoto(e.target.files[0], d => {
      const u = users();
      u.find(x => x.id === me.id).photo = d;
      saveUsers(u);
      setFlash('ok', 'Profile picture updated.');
      render();
    });
  }
}

document.addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target.id;
  const v = id => (document.getElementById(id)?.value || '').trim();

  if (f === 'adminLoginForm') {
    const u = users().find(x => x.role === 'admin' && x.id.toLowerCase() === v('aid').toLowerCase());
    if (!u || u.pw !== document.getElementById('apw').value) {
      if (!u && users().some(x => x.id.toLowerCase() === v('aid').toLowerCase())) {
        setFlash('warn', 'That ID is a student account. Use the Student tab.');
        return render();
      }
      setFlash('bad', 'Incorrect Admin ID or password.' + ((u && u.pwChanged) ? ` This account's password was changed on ${fmt(u.pwChanged)}. Use the new password.` : ''));
      return render();
    }
    me = u;
    ls.set('cbh_session', u.id);
    tab = 'overview';
    go('admin');
    return;
  }

  if (f === 'codeForm') {
    ls.set('cbh_cfg', { ...ls.get('cbh_cfg', {}), code: v('codeIn') });
    setFlash('ok', 'Staff access code updated.');
    render();
  }

  if (f === 'cfgForm') {
    ls.set('cbh_cfg', { ...ls.get('cbh_cfg', {}), low: Math.max(0, +v('lowIn')) });
    setFlash('ok', 'Low-stock level saved.');
    render();
  }

  if (f === 'inlineResetForm' && resetTargetId) {
    const np = document.getElementById('inlineNewPw').value;
    if (!np || np.length < 6) {
      setFlash('bad', 'Password must be at least 6 characters.');
      return render();
    }
    const u = users();
    const x = u.find(z => z.id === resetTargetId);
    if (x) {
      x.pw = np;
      x.pwChanged = Date.now();
      x.notice = true;
      ls.set('cbh_users', u);
      setFlash('ok', `Password reset for ${esc(x.id)}. They will see a notice on next login.`);
    }
    resetTargetId = null;
    render();
  }

  if (f === 'adminPwForm') {
    const p0 = document.getElementById('apw0').value;
    const p1 = document.getElementById('apw1').value;
    const p2 = document.getElementById('apw2').value;
    const err = p0 !== me.pw ? 'Current password is incorrect.'
      : p1.length < 6 ? 'New password must be at least 6 characters.'
      : p1 !== p2 ? 'Passwords do not match.'
      : p1 === p0 ? 'New password must be different.' : '';
    if (err) {
      setFlash('bad', err);
      return render();
    }
    const u = users();
    const x = u.find(z => z.id === me.id);
    x.pw = p1;
    x.pwChanged = Date.now();
    saveUsers(u);
    setFlash('ok', `Admin password changed on ${fmt(x.pwChanged)}.`);
    render();
  }

  if (f === 'loginForm') {
    const id = v('lid');
    const pw = document.getElementById('lpw').value;
    const u = users().find(x => x.id.toLowerCase() === id.toLowerCase());
    if (!u) {
      setFlash('bad', 'No account found with that School ID.');
      return render();
    }
    if (u.role === 'admin') {
      setFlash('warn', 'Please use the Admin tab to sign in as admin.');
      return render();
    }
    if (u.pw !== pw) {
      setFlash('bad', 'Incorrect password.' + (u.pwChanged ? ` This account's password was changed on ${fmt(u.pwChanged)}. Please use your <b>new</b> password, or reset it again.` : ''));
      return render();
    }
    me = u;
    ls.set('cbh_session', u.id);
    view = u.role === 'admin' ? 'admin' : 'home';
    tab = 'overview';
    if (u.pwChanged && u.notice) setFlash('ok', 'Welcome back! You logged in with your new password.');
    render();
  }

  if (f === 'signupForm') {
    const name = v('sname');
    const mail = v('smail');
    const phone = v('sphone');
    const id = v('sid');
    const pw = document.getElementById('spw').value;
    const pw2 = document.getElementById('spw2').value;
    const adm = loginRole === 'admin';
    const code = ls.get('cbh_cfg', {}).code || 'STAFF2026';
    const err = !/^\S+@\S+\.\S+$/.test(mail) ? 'Please enter a valid email address.'
      : (adm && v('scode') !== code) ? 'Invalid staff access code.'
      : users().some(x => x.id.toLowerCase() === id.toLowerCase()) ? 'That ID is already registered.'
      : pw.length < 6 ? 'Password must be at least 6 characters.'
      : pw !== pw2 ? 'Passwords do not match.' : '';
    if (err) {
      setFlash('bad', err);
      render();
      Object.entries({ sname: name, smail: mail, sphone: phone, sid: id }).forEach(([k, val]) => {
        document.getElementById(k).value = val;
      });
      return;
    }
    const u = users();
    u.push({ id, name, email: mail, phone, pw, role: adm ? 'admin' : 'user', photo: signupPhoto, pwChanged: null, notice: false });
    ls.set('cbh_users', u);
    signupPhoto = '';
    setFlash('ok', 'Account created! You can now log in.');
    go('login');
  }

  if (f === 'forgotForm') {
    const id = v('fid');
    const mail = v('fmail');
    const pw = document.getElementById('fpw').value;
    const pw2 = document.getElementById('fpw2').value;
    const u = users();
    const t = u.find(x => x.id.toLowerCase() === id.toLowerCase() && x.email.toLowerCase() === mail.toLowerCase());
    const err = !t ? 'School ID and email do not match any account.'
      : pw.length < 6 ? 'Password must be at least 6 characters.'
      : pw !== pw2 ? 'Passwords do not match.'
      : t.pw === pw ? 'New password must be different from the old one.' : '';
    if (err) {
      setFlash('bad', err);
      return render();
    }
    t.pw = pw;
    t.pwChanged = Date.now();
    t.notice = true;
    ls.set('cbh_users', u);
    setFlash('ok', `Password changed for <b>${esc(t.id)}</b> on ${fmt(t.pwChanged)}. Your account is still open — log in with your new password.`);
    if (t.role === 'admin') {
      me = t;
      ls.set('cbh_session', t.id);
      tab = 'overview';
      setFlash('ok', 'Password changed. You are now signed in to the admin dashboard.');
      go('admin');
      return;
    }
    go(forgotFrom);
  }

  if (f === 'searchForm') {
    query = v('q');
    go('pieces');
  }

  if (f === 'itemForm') {
    const list = items();
    list.push({ id: Date.now(), name: v('iname'), emoji: v('iicon') || 'box', stock: +v('istock') });
    ls.set('cbh_items', list);
    log(`System Update: Added ${+v('istock')} ${v('iname').toUpperCase()} to inventory`);
    setFlash('ok', 'Equipment added.');
    render();
  }
});

document.addEventListener('click', e => {
  const t = e.target.closest('[data-go],[data-act],[data-add],[data-rm],[data-tab],[data-reset],[data-del],[data-stock],[data-delitem],[data-st],[data-filter],[data-role]');
  if (!t) return;
  const d = t.dataset;

  if (d.go) {
    if (d.go === 'forgot') forgotFrom = view;
    go(d.go);
  }
  if (d.role) {
    loginRole = d.role;
    render();
  }
  if (d.filter) {
    reqFilter = d.filter;
    tab = 'requests';
    render();
  }
  if (d.tab) {
    tab = d.tab;
    resetTargetId = null;
    render();
  }
  if (d.act === 'logout') {
    const adm = me.role === 'admin';
    ls.set('cbh_session', null);
    me = null;
    loginRole = adm ? 'admin' : 'user';
    setFlash('ok', 'You have been logged out.');
    go('login');
  }
  if (d.act === 'clearlog') {
    ls.set('cbh_log', []);
    setFlash('ok', 'Activity log cleared.');
    render();
  }
  if (d.act === 'dismiss') {
    const u = users();
    u.find(x => x.id === me.id).notice = false;
    saveUsers(u);
    render();
  }
  if (d.act === 'cancelreset') {
    resetTargetId = null;
    render();
  }
  if (d.add) {
    const c = getCart();
    if (!c.includes(+d.add)) {
      c.push(+d.add);
      ls.set(cartKey(), c);
    }
    render();
  }
  if (d.rm) {
    ls.set(cartKey(), getCart().filter(i => i !== +d.rm));
    render();
  }
  if (d.act === 'checkout') {
    const due = document.getElementById('due').value;
    if (!due) {
      setFlash('bad', 'Please choose a return date.');
      return render();
    }
    if (due < today()) {
      setFlash('bad', 'Return date cannot be in the past.');
      return render();
    }
    const r = reqs();
    const its = items();
    let seq = ls.get('cbh_seq', 411);
    getCart().forEach(id => {
      const it = its.find(i => i.id === id);
      if (it) {
        const q = { id: Date.now() + '-' + id, no: ++seq, uid: me.id, uname: me.name, item: it.name, itemId: id, due, at: Date.now(), status: 'Pending', stockReserved: false };
        r.push(q);
        logReq(q, 'Pending');
      }
    });
    ls.set('cbh_seq', seq);
    ls.set('cbh_requests', r);
    ls.set(cartKey(), []);
    setFlash('ok', 'Request submitted! Wait for the admin to approve it.');
    render();
  }
  if (d.reset) {
    resetTargetId = d.reset;
    render();
  }
  if (d.del && confirm('Delete account ' + d.del + '?')) {
    ls.set('cbh_users', users().filter(u => u.id !== d.del));
    if (resetTargetId === d.del) resetTargetId = null;
    setFlash('ok', 'Account deleted.');
    render();
  }
  if (d.stock) {
    const [id, n] = d.stock.split(':');
    const l = items();
    const x = l.find(i => i.id === +id);
    x.stock = Math.max(0, x.stock + +n);
    if (+n > 0) log(`System Update: Added 1 ${x.name.toUpperCase()} to inventory`);
    ls.set('cbh_items', l);
    render();
  }
  if (d.delitem) {
    const itemId = +d.delitem;
    const hasActive = reqs().some(r => r.itemId === itemId && ['Pending', 'Approved', 'Borrowed', 'Overdue'].includes(stOf(r)));
    if (hasActive) {
      setFlash('bad', 'Cannot remove equipment while it has active or pending borrow requests.');
      return render();
    }
    if (confirm('Remove this equipment?')) {
      ls.set('cbh_items', items().filter(i => i.id !== itemId));
      render();
    }
  }
  if (d.st) {
    const [id, st] = d.st.split(':');
    const r = reqs();
    const q = r.find(x => x.id === id);
    const l = items();
    const it = l.find(i => i.id === q.itemId);
    const prev = stOf(q);

    if (st === 'Approved') {
      if (!it || it.stock < 1) {
        setFlash('bad', 'Not enough stock to approve.');
        return render();
      }
      it.stock--;
      q.stockReserved = true;
    } else if (st === 'Declined' && (q.stockReserved || prev === 'Approved')) {
      if (it) it.stock++;
      q.stockReserved = false;
    } else if (st === 'Returned' && (q.stockReserved || prev === 'Borrowed' || prev === 'Overdue')) {
      if (it) it.stock++;
      q.stockReserved = false;
    }

    q.status = st;
    logReq(q, st);
    ls.set('cbh_requests', r);
    ls.set('cbh_items', l);
    render();
  }
});

document.addEventListener('change', e => {
  if (e.target.id === 'rf') {
    reqFilter = e.target.value;
    render();
  }
});

render();
