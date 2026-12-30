const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const root = $('#admin');
let token = '', tab = 'orders', data;
try { token = sessionStorage.getItem('token') || ''; } catch {}

async function api(url, body) {
  const r = await fetch(url, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: body && JSON.stringify(body) });
  const j = await r.json();
  if (r.status === 401 && !url.endsWith('login')) { token = ''; login(); }
  if (!r.ok) throw new Error(j.error);
  return j;
}
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); setTimeout(() => t.classList.remove('on'), 2500); };

function login() {
  root.innerHTML = `<form class="panel" style="max-width:360px;margin:15vh auto"><h2>Shop admin</h2><label>Password<input type="password" name="password" required></label><p class="error"></p><button class="btn">Log in</button></form>`;
  $('form').onsubmit = async e => {
    e.preventDefault();
    try {
      token = (await api('/api/admin/login', { password: e.target.password.value })).token;
      try { sessionStorage.setItem('token', token); } catch {}
      load();
    } catch (x) { $('.error').textContent = x.message; }
  };
}
async function load() { try { data = await api('/api/admin/data'); draw(); } catch (e) { if (token) toast(e.message); } }
async function act(body) { try { await api('/api/admin/action', body); toast('Saved'); await load(); } catch (e) { toast(e.message); } }

const views = {
  orders: () => data.orders.map(o => `<div class="panel"><div class="row"><h3>${esc(o.code)}</h3><span class="price">₹${o.total}</span></div>
    <p><b>${esc(o.name)}</b> · <a href="tel:${esc(o.phone)}">${esc(o.phone)}</a></p><p>${esc(o.date)}, ${esc(o.slot)} · ${esc(o.method)}</p><p>${esc(o.address)}</p>
    <ul style="padding-left:18px;margin:8px 0">${o.items.map(i => `<li>${i.qty} × ${esc(i.name)} <small>(${esc(i.detail)})</small></li>`).join('')}</ul>${o.note ? `<p>Note: ${esc(o.note)}</p>` : ''}
    <label>Status<select data-order="${o.id}">${data.statuses.map(s => `<option ${s === o.status ? 'selected' : ''}>${s}</option>`).join('')}</select></label></div>`),
  enquiries: () => data.enquiries.map(q => `<div class="panel"><h3>${esc(q.name)} · ${esc(q.occasion)}</h3><p><a href="tel:${esc(q.phone)}">${esc(q.phone)}</a> · <a href="mailto:${esc(q.email)}">${esc(q.email)}</a></p><p style="margin:10px 0">${esc(q.message)}</p>
    <button class="btn ${q.done ? 'ghost' : ''}" data-act="enquiry" data-id="${q.id}">${q.done ? 'Handled ✓' : 'Mark handled'}</button></div>`),
  reviews: () => data.reviews.map(r => `<div class="panel"><h3>${esc(r.name)} <span class="stars">${'★'.repeat(r.rating)}</span></h3><p style="margin:8px 0">${esc(r.text)}</p>
    <div class="actions"><button class="btn" data-act="review-toggle" data-id="${r.id}">${r.approved ? 'Hide' : 'Approve'}</button><button class="btn ghost" data-act="review-delete" data-id="${r.id}">Delete</button></div></div>`),
  products: () => [{ id: 0, category: 'cakes', active: true }, ...data.products].map(p => `<form class="panel" data-product="${p.id}"><h3>${p.id ? esc(p.name) : '+ New product'}</h3>
    <label>Name<input name="name" value="${esc(p.name)}" required></label>
    <div class="two"><label>Price (₹)<input name="price" type="number" min="1" value="${esc(p.price)}" required></label><label>Size<input name="size" value="${esc(p.size)}" required></label></div>
    <label>Category<select name="category">${['cakes', 'pastries', 'cupcakes'].map(c => `<option ${c === p.category ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
    <label>Description<input name="description" value="${esc(p.description)}" required></label><label>Allergen info<input name="details" value="${esc(p.details)}"></label>
    <label>Real photo (JPG, PNG, WebP, under 2.5 MB)<input type="file" name="photo" accept="image/jpeg,image/png,image/webp"></label>
    <div class="row"><label style="display:flex;align-items:center"><input type="checkbox" name="egg" ${p.egg ? 'checked' : ''} style="width:auto">Contains egg</label><label style="display:flex;align-items:center"><input type="checkbox" name="active" ${p.active ? 'checked' : ''} style="width:auto">On menu</label></div>
    <button class="btn">Save</button></form>`),
};
function draw() {
  const open = data.orders.filter(o => !['delivered', 'cancelled'].includes(o.status)).length;
  root.innerHTML = `<div class="filters"><h2>Shop admin <small>· ${open} open orders</small></h2><div class="pills">${Object.keys(views).map(t => `<button data-tab="${t}" class="${t === tab ? 'on' : ''}">${t}</button>`).join('')}<button id="refresh">↻ Refresh</button></div></div>
    <div class="grid" style="align-items:start">${views[tab]().join('') || '<p>Nothing here yet.</p>'}</div>`;
  $$('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; draw(); });
  $('#refresh').onclick = load;
  $$('[data-order]').forEach(s => s.onchange = () => act({ type: 'order', id: s.dataset.order, status: s.value }));
  $$('[data-act]').forEach(b => b.onclick = () => { if (b.dataset.act !== 'review-delete' || confirm('Delete this review?')) act({ type: b.dataset.act, id: b.dataset.id }); });
  $$('[data-product]').forEach(f => f.onsubmit = async e => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f));
    const file = f.photo.files[0];
    if (file && file.size > 2.5e6) return toast('That photo is over 2.5 MB.');
    v.photo = file ? await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(file); }) : '';
    act({ ...v, type: 'product', id: f.dataset.product, egg: f.egg.checked, active: f.active.checked });
  });
}
token ? load() : login();
