const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
let data, C, cart = [];
const money = n => C.currency + Number(n).toLocaleString('en-IN');

async function api(url, body) {
  const r = await fetch(url, body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error);
  return j;
}
let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 2600);
}
const V = '?v=3';
const picture = (p, eager) => p.image ? `<img src="${esc(p.image)}${p.image.startsWith('/img/') ? V : ''}" alt="${esc(p.name)}" ${eager ? '' : 'loading="lazy"'} width="720" height="720">` : cakeArt(p.art, p.name);
const img = (file, cls = '', extra = '') => `<img class="${cls}" src="/img/${file}.webp${V}" alt="" loading="lazy" ${extra}>`;
const byCat = c => data.products.filter(p => p.category === c);
const rule = '<div class="rule" aria-hidden="true"></div>';
const heading = (eyebrow, a, b) => `<div class="heading"><div class="eyebrow reveal">${eyebrow}</div><h2 class="title" data-split>${a}<span class="script">${b}</span></h2></div>`;
const sprig = cls => `<svg class="sprig draw ${cls}" viewBox="0 0 120 220" aria-hidden="true" data-speed="-.08"><path pathLength="1" d="M60 218C58 160 70 110 62 8M61 180Q30 170 20 140Q52 146 61 180M63 148Q96 138 104 108Q70 114 63 148M66 112Q34 100 30 70Q64 80 66 112M65 78Q92 66 94 40Q68 46 65 78M62 40Q44 30 46 10Q64 18 62 40"/></svg>`;
const banner = (title, sub) => `<header class="banner">
  <img class="deco-left" src="/img/bouquet.webp${V}" alt="" data-depth="-18">${sprig('s-right')}
  <div class="wrap"><h1 data-split>${title}</h1>${rule}<p class="reveal">${sub}</p></div></header>`;
const cta = () => `<section class="cta-sec"><div class="wrap"><div class="cta reveal">
  <i class="smoke a"></i><i class="smoke b"></i><i class="smoke c"></i>
  <div><h2 data-split>Let's create<span class="script">something sweet</span></h2></div>
  <div class="cta-cake">${img('tiered', '', 'data-speed="-.06"')}</div>
  <div><p>Handcrafted with love for life's most beautiful moments.</p><a class="btn" href="/design">Create your moment</a></div></div></div></section>`;

/* ---------- Cart ---------- */
function save() {
  try { localStorage.setItem('cart', JSON.stringify(cart)); } catch {}
  $('#count').textContent = cart.reduce((s, i) => s + i.qty, 0);
}
function add(item, from) {
  Motion.fly(from);
  const same = !item.custom && cart.find(i => i.id === item.id);
  if (same) same.qty = Math.min(20, same.qty + 1); else cart.push({ ...item, qty: 1 });
  save(); toast(`${item.name} added to your cart`);
  const b = $('#count'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
}
let checkout = false;
function drawCart() {
  const d = $('#drawer');
  const sub = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const lead = cart.some(i => i.custom) ? C.builder.leadDays : 0;
  const min = new Date(Date.parse(data.today) + lead * 864e5).toISOString().slice(0, 10);
  d.innerHTML = `<div class="row"><h2>${checkout ? 'Checkout' : 'Your cart'}</h2><button data-close aria-label="Close">✕</button></div>
  ${!cart.length ? `<p class="center">Your cart is empty.</p><div class="center"><a class="btn" href="/treats" data-close>See the treats</a></div>` : !checkout ? `
    ${cart.map((i, n) => `<div class="line"><div><b>${esc(i.name)}</b><small>${esc(i.detail)}</small>${money(i.price * i.qty)}</div>
      <div class="qty"><button data-q="${n},-1" aria-label="Remove one">−</button> ${i.qty} <button data-q="${n},1" aria-label="Add one">+</button></div></div>`).join('')}
    <p style="margin-top:16px">${sub >= C.freeDeliveryOver ? 'You get free delivery 🎉' : `Add ${money(C.freeDeliveryOver - sub)} more for free delivery`}</p>
    <div class="meter"><i style="width:${Math.min(100, sub / C.freeDeliveryOver * 100)}%"></i></div>
    <div class="row" style="margin:14px 0"><b>Subtotal</b><span class="price">${money(sub)}</span></div>
    <button class="btn full" data-checkout>Checkout</button>` : `
    <form id="orderForm" style="margin-top:14px">
      <div class="chips">${['delivery', 'pickup'].map((m, i) => `<label><input type="radio" name="method" value="${m}" ${i ? '' : 'checked'}><span>${m === 'delivery' ? 'Delivery' : 'Pick up'}</span></label>`).join('')}</div>
      <label>Name<input name="name" required autocomplete="name"></label>
      <label>Phone<input name="phone" type="tel" required autocomplete="tel"></label>
      <label id="addr">Address<textarea name="address" rows="2" required autocomplete="street-address"></textarea></label>
      <div class="two"><label>Date<input type="date" name="date" min="${min}" value="${min}" required></label>
      <label>Time<select name="slot"><option>10 AM - 1 PM</option><option selected>1 PM - 5 PM</option><option>5 PM - 8 PM</option></select></label></div>
      <label>Note (optional)<input name="note" maxlength="300"></label>
      <div class="row"><span id="sum"></span><span class="price" id="total"></span></div>
      <p class="error" role="alert"></p>
      <button class="btn full">Place order</button>
      <small>Pay by cash or UPI when you receive it.</small>
    </form><button data-back class="center">← Back to cart</button>`}`;
  const f = $('#orderForm', d);
  if (!f) return;
  const update = () => {
    const pickup = f.method.value === 'pickup';
    $('#addr').hidden = pickup; f.address.required = !pickup;
    const fee = pickup || sub >= C.freeDeliveryOver ? 0 : C.deliveryFee;
    $('#sum').textContent = `Total (delivery ${fee ? money(fee) : 'free'})`;
    $('#total').textContent = money(sub + fee);
  };
  f.onchange = update; update();
  onSubmit(f, async v => {
    const r = await api('/api/orders', { ...v, items: cart });
    cart = []; save(); checkout = false;
    setTimeout(() => Motion.confetti(d), 50);
    d.innerHTML = `<div class="center"><h2>Order placed 🎂</h2><p>Your order code is</p><p class="price">${esc(r.code)}</p><p>Total: ${money(r.total)}. Keep this code to track your order.</p><br><a class="btn" href="/track?code=${esc(r.code)}" data-close>Track order</a></div>`;
  });
}
function onSubmit(form, fn) {
  form.onsubmit = async e => {
    e.preventDefault();
    const btn = $('button.btn', form), err = $('.error', form);
    btn.disabled = true; err.textContent = '';
    try { await fn(Object.fromEntries(new FormData(form))); }
    catch (ex) { err.textContent = ex.message === 'Failed to fetch' ? 'No connection. Please try again.' : ex.message; }
    btn.disabled = false;
  };
}

/* ---------- Pages ---------- */
const card = p => `<div class="cell"><article class="card tilt">
  <button class="pic" data-quick="${p.id}" aria-label="Quick view ${esc(p.name)}"><span class="tag ${p.egg ? 'egg' : ''}">${p.egg ? 'Contains egg' : 'Eggless'}</span>${picture(p)}<span class="peek">Quick view</span></button>
  <div class="body"><div class="row"><h3>${esc(p.name)}</h3><span class="price">${money(p.price)}</span></div>
  <p>${esc(p.description)}</p><div class="row meta"><span class="size">${esc(p.size)}</span><button class="more" aria-expanded="false" data-more>View details</button></div>
  <div class="extra"><div>${esc(p.details)}</div></div>
  <button class="btn full" data-add="${p.id}">Order now</button></div></article></div>`;

const cats = [
  ['cakes', 'Fresh cakes', 'Cakes atelier', 'Soft layered cakes baked with good ingredients, perfect for birthdays and special moments.'],
  ['pastries', 'Sweet pastries', 'Pastry delights', 'Delicate layered pastries, made for a perfect bite each and every time.'],
  ['cupcakes', 'Little cupcakes', 'Cupcake corner', 'Boxes of four with hand-piped swirls, made for sharing.']];

const icons = [
  '<path pathLength="1" d="M32 50C10 36 10 18 22 16c6-1 10 4 10 8 0-4 4-9 10-8 12 2 12 20-10 34Z"/>',
  '<path pathLength="1" d="M16 34h32l-5 18H21ZM14 34c-2-8 6-12 10-10 0-12 16-12 16 0 4-2 12 2 10 10M32 15v-5"/>',
  '<path pathLength="1" d="M14 26h36v24q-18 6-36 0ZM10 26h44M24 19q-4-5 0-9M32 19q-4-5 0-9M40 19q-4-5 0-9"/>',
  '<path pathLength="1" d="M32 10a22 22 0 1 0 .1 0ZM23 37q9 10 18 0M24 26v2M40 26v2"/>'];

function home() {
  const hero = ['strawberry', 'chocolate', 'gold', 'lavender', 'lemon'];
  const names = ['Strawberry Blush', 'Midnight Cocoa', 'Golden Butterscotch', 'Lavender Berry', 'Lemon Luxe'];
  const shown = cats.filter(c => byCat(c[0]).length);
  return `
  <div class="hero">
    <div class="window" data-depth="24"></div>
    <div class="wrap hero-text"><h1 data-split>Sweet moments,<span class="script">made special</span></h1>${rule}
      <p class="reveal">Freshly baked cakes and pastries made to make your day extra special.</p>
      <div class="actions reveal"><a class="btn ghost" href="/treats">Explore treats</a><a class="btn" href="/design">Plan a party</a></div></div>
    <div class="scene"><div class="lineup" data-depth="-14">${hero.map((h, i) => `<a href="/treats?q=${encodeURIComponent(names[i])}" style="--i:${i}" aria-label="${names[i]}"><img src="/img/${h}.webp${V}" alt="${names[i]}" width="720" height="720"><span>${names[i]}</span></a>`).join('')}</div><div class="table"></div></div>
  </div>

  <section class="about-sec">${sprig('s-left')}<div class="wrap about">
    <div><div class="eyebrow left reveal">About us</div><h2 data-split>Baked with passion,<span class="script">served with love</span></h2>
      <p class="reveal">At ${esc(C.name)}, we craft fresh cakes, pastries and desserts made to turn every moment into something sweet, warm and truly memorable.</p><a class="btn reveal" href="/contact">Discover more</a></div>
    <div class="arch reveal"><i class="halo"></i>${img('tiered', 'float', 'data-depth="16"')}</div></div>
    <div class="wrap"><div class="facts reveal">
      <div><b data-count="${data.products.length}">0</b><span>Treats on the menu</span></div>
      <div><b data-count="${Object.keys(C.builder.flavors).length}">0</b><span>Custom flavours</span></div>
      <div><b data-count="${C.builder.leadDays}" data-post=" days">0</b><span>Notice for custom cakes</span></div>
      <div><b data-count="${C.freeDeliveryOver}" data-pre="${C.currency}" data-post="+">0</b><span>Free delivery</span></div></div></div></section>

  <section><div class="wrap">${heading('Signature treats', 'Elegant treats', 'for everyone')}
    <div class="stack">${shown.map(([c, name, , text], n) => `<div class="show" data-cat="${c}" style="--n:${n}">
      <div class="stage"><div class="shot">${picture(byCat(c)[0])}</div><button class="order" data-add="${byCat(c)[0].id}">🛒 Order</button></div>
      <div class="thumbs">${byCat(c).slice(0, 3).map((p, i) => `<button data-thumb="${p.id}" class="${i ? '' : 'on'}" aria-label="Show ${esc(p.name)}">${picture(p)}</button>`).join('')}</div>
      <div class="copy"><h3>${name}</h3>${rule}<p>${text}</p><a class="btn" href="/treats?cat=${c}">Explore all</a></div></div>`).join('')}</div></div></section>

  <section class="wash"><div class="wrap">${heading('Why us', 'More than just', 'baked good')}<div class="four" data-stagger>
    ${[['Made with love', 'Crafted with passion, care and dedication.'], ['Good ingredients', 'Real cream, fruit and chocolate.'], ['Freshly baked', 'Made for your date, not for a shelf.'], ['Eggless choices', 'Clearly marked on every item.']].map(([h, p], i) => `<div class="draw"><i><svg viewBox="0 0 64 64">${icons[i]}</svg></i><h4>${h}</h4><p>${p}</p></div>`).join('')}</div></div></section>

  <section><div class="wrap">${heading('Sweet memberships', 'Where every month', 'something special')}<div class="plans" data-stagger>
    ${[['Sweet beginnings', 'cupcake', 499, ['5% member savings', 'Birthday dessert reward', 'A box of cupcakes monthly', 'Member only offers']], ['Signature delights', 'rose', 999, ['10% off every order', 'Priority order placement', 'Monthly sweet surprise', 'A cake every month']], ['Celebration circle', 'tiered', 1999, ['15% off every order', 'Premium handcrafted details', 'Two cakes every month', 'Design consultation']]].map(([n, pic, price, list], i) => `
      <div class="cell"><div class="plan tilt ${i === 1 ? 'hot' : ''}"><div class="plan-pic">${img(pic)}</div><h3>${n}</h3>${rule}<p class="price"><span data-count="${price}" data-pre="${C.currency}">0</span><small>/month</small></p><ul>${list.map(x => `<li>${x}</li>`).join('')}</ul>
      <a class="btn full ${i === 1 ? '' : 'ghost'}" href="/contact?plan=${encodeURIComponent(n)}">Become a member</a></div></div>`).join('')}</div></div></section>

  <section><div class="wrap">${heading('Happy customers', 'Loved by every', 'sweet tooth')}
    <div class="quote-wrap reveal">${img('macarons', 'side l', 'data-depth="30"')}<div class="quote" id="quote"></div>${img('cupcake', 'side r', 'data-depth="-30"')}</div>
    <div class="center"><details class="write"><summary>Write a review</summary><form class="panel" id="reviewForm">
      <div class="two"><label>Name<input name="name" required maxlength="60"></label><label>Rating<select name="rating">${[5, 4, 3, 2, 1].map(n => `<option value="${n}">${'★'.repeat(n)}</option>`).join('')}</select></label></div>
      <label>What did you order?<input name="item" maxlength="60"></label><label>Review<textarea name="text" rows="3" required maxlength="400"></textarea></label>
      <p class="error" role="alert"></p><button class="btn">Send review</button></form></details></div></div></section>

  <section class="wash feed">${img('bouquet', 'corner')}<div class="wrap">${heading('Sweet moments', 'From our kitchen', 'to your feed')}
    <div class="feed-row reveal"><div class="marquee"><div>${[0, 1].map(() => ['rose-cut', 'chocolate-cut', 'gold-cut', 'lavender-cut', 'macaron-cut', 'ruby', 'cup-rose', 'shop'].map((f, i) => `<figure class="t${i % 4}">${img(f)}</figure>`).join('')).join('')}</div></div>
      <div class="follow"><i>◎</i><h3>Stay connected with ${esc(C.name)}</h3><p>Fresh creations, offers, behind the scenes moments and daily dessert inspiration.</p>
      ${C.instagram ? `<a class="btn full" href="${esc(C.instagram)}" target="_blank" rel="noopener">Follow on Instagram</a>` : '<a class="btn full" href="/contact">Say hello</a>'}</div></div></div></section>

  <section><div class="wrap faq">${heading('Good to know', 'Questions,', 'answered')}${img('cupcake', 'faq-deco', 'data-depth="22"')}
    <div data-stagger>${[['How far in advance should I order?', `Menu items can be ordered for today, subject to confirmation. Custom cakes need ${C.builder.leadDays} days' notice.`],
      ['Do you create custom cakes?', 'Yes. Use the Design page to choose size, flavour, tiers, toppings and a message, and see it in 3D.'],
      ['Do you offer delivery?', `Yes. Delivery costs ${money(C.deliveryFee)}, and is free above ${money(C.freeDeliveryOver)}. You can also pick up.`],
      ['Do you have eggless options?', 'Yes. Every item on the menu is marked Eggless or Contains egg.'],
      ['How do I pay?', 'Cash or UPI when you receive your order.']].map(([q, a]) => `<div class="qa"><button aria-expanded="false" data-faq>${q}<i></i></button><div class="extra"><div><p>${a}</p></div></div></div>`).join('')}</div></div></section>
  ${cta()}`;
}
let quoteTimer;
function setupHome() {
  let n = 0;
  const q = $('#quote'), list = data.reviews;
  const show = () => {
    const r = list[n];
    q.innerHTML = r ? `<div class="swap"><div class="avatar">${esc(r.name[0])}</div><blockquote>${esc(r.text)}</blockquote><p class="stars">${'★'.repeat(r.rating)}</p><h4>${esc(r.name)}</h4><small>${esc(r.item)}${r.sample ? ' · Sample review' : ''}</small></div>
      <button class="arrow l" aria-label="Previous review">‹</button><button class="arrow r" aria-label="Next review">›</button>` : '<blockquote>Be the first to leave a review.</blockquote>';
    if (r) { $('.l', q).onclick = () => { n = (n + list.length - 1) % list.length; show(); }; $('.r', q).onclick = () => { n = (n + 1) % list.length; show(); }; }
  };
  show();
  if (list.length > 1) quoteTimer = setInterval(() => { if (!q.matches(':hover,:focus-within')) { n = (n + 1) % list.length; show(); } }, 6000);
  const f = $('#reviewForm');
  onSubmit(f, async v => { await api('/api/reviews', v); f.reset(); toast('Thank you! Your review will appear after approval.'); });
}

function treats(params) {
  const only = params.get('cat');
  return banner('Our creations', 'Crafting cakes and desserts that make every celebration truly special.') +
    cats.filter(c => byCat(c[0]).length && (!only || only === c[0])).map(([c, , title]) => `
    <section class="shelf" data-shelf="${c}"><div class="wrap"><div class="filters"><h2 data-split>${title}</h2>
      <div><input type="search" placeholder="Search ${c}" aria-label="Search ${c}" value="${esc(params.get('q'))}">
      <select aria-label="Filter ${c}"><option value="">All</option><option value="eggless">Eggless</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select></div></div>
      <div class="grid"></div><div class="center"><button class="btn ghost load">Load more</button></div></div></section>`).join('') +
    (only ? '<div class="center"><a class="btn ghost" href="/treats">See the whole menu</a></div>' : '') + cta();
}
function setupTreats() {
  $$('.shelf').forEach(shelf => {
    let shown = 3;
    const search = $('input', shelf), mode = $('select', shelf), grid = $('.grid', shelf), more = $('.load', shelf);
    const draw = append => {
      const q = search.value.trim().toLowerCase();
      let list = byCat(shelf.dataset.shelf).filter(p => (mode.value !== 'eggless' || !p.egg) && (p.name + ' ' + p.description).toLowerCase().includes(q));
      if (mode.value === 'low' || mode.value === 'high') list = [...list].sort((a, b) => (a.price - b.price) * (mode.value === 'low' ? 1 : -1));
      const slice = list.slice(0, shown);
      if (append) grid.insertAdjacentHTML('beforeend', slice.slice(grid.children.length).map(card).join(''));
      else grid.innerHTML = slice.map(card).join('') || '<p>Nothing matches that. Try another search or filter.</p>';
      more.hidden = list.length <= shown;
      $$('.cell', grid).forEach((c, i) => { c.classList.add('reveal'); c.style.setProperty('--d', `${(i % 3) * 110}ms`); });
      Motion.scan();
    };
    search.oninput = mode.onchange = () => draw();
    more.onclick = () => { shown += 3; draw(true); };
    draw();
  });
}

const looks = {
  'Vanilla bean': ['#fbf3e4', '#e86888', true],
  'Strawberry blush': ['#fbd4de', '#d83b66', false],
  'Belgian chocolate': ['#5a2d1b', '#261008', false],
  'Red velvet': ['#fbf0e6', '#a41d3f', false],
  'Lavender berry': ['#d1bce9', '#7747a8', false],
  'Butterscotch praline': ['#f5d497', '#b86a14', false],
  'Pistachio rose': ['#d4e5ab', '#6d8d2d', false],
};
const topKey = {
  Berries: 'berries',
  Macarons: 'macarons',
  'Chocolate curls': 'curls',
  Flowers: 'flowers',
  Candles: 'candles',
  'Chocolate sails': 'sails',
  Topper: 'topper',
};
function design() {
  const b = C.builder;
  const chips = (name, list, type = 'radio', checked = list[0], label = x => x) => `<div class="chips">${list.map(x => `<label><input type="${type}" name="${name}" value="${esc(x)}" ${x === checked ? 'checked' : ''}><span>${esc(label(x))}</span></label>`).join('')}</div>`;
  return banner('Design your cake', 'Choose your real cream texture, piping style and artisan decor, then drag to inspect in 3D.') + `
  <section><div class="wrap split"><div class="panel preview"><div id="view"></div><p class="hint">↻ Drag to rotate</p>
    <div class="studio-controls" aria-label="3D view controls">
      <div class="ctrl-row">
        <button type="button" class="ctrl-pill" id="explodeBtn" aria-pressed="false">✦ Exploded view</button>
        <input type="range" class="ctrl-range" id="explodeRange" min="0" max="100" value="0" aria-label="Exploded view amount">
      </div>
      <div class="ctrl-row">
        <button type="button" class="ctrl-pill on" id="dofBtn" aria-pressed="true">◉ Depth of field</button>
        <input type="range" class="ctrl-range" id="dofRange" min="0" max="100" value="45" aria-label="Depth of field intensity">
      </div>
    </div>
    <p class="price" id="price"></p><p id="summary"></p></div>
  <form class="panel" id="designForm" data-stagger>
    <fieldset><legend>Size</legend>${chips('size', Object.keys(b.sizes), 'radio', '1 kg')}</fieldset>
    <fieldset><legend>Flavour &amp; cream</legend>${chips('flavor', Object.keys(b.flavors))}</fieldset>
    <fieldset><legend>Tiers</legend>${chips('tiers', Object.keys(b.tiers), 'radio', '1', t => `${t} tier${t > 1 ? 's' : ''}`)}<small>2 tiers need 2 kg or more, 3 tiers need 3 kg.</small></fieldset>
    <fieldset><legend>Cream texture &amp; piping</legend>${chips('finish', Object.keys(b.finishes))}</fieldset>
    <fieldset><legend>Glaze &amp; drip</legend>${chips('drip', Object.keys(b.drips))}</fieldset>
    <fieldset><legend>Decor &amp; toppings</legend>${chips('toppings', Object.keys(b.toppings), 'checkbox')}</fieldset>
    <label>Message on the cake<input name="message" maxlength="40" placeholder="Happy birthday, Aisha"></label>
    <button class="btn full">Add to cart</button></form></div></section>`;
}
let studio;
function setupDesign() {
  const f = $('#designForm'), b = C.builder, view = $('#view');
  const explodeBtn = $('#explodeBtn'), explodeRange = $('#explodeRange');
  const dofBtn = $('#dofBtn'), dofRange = $('#dofRange');
  let custom, price, shown = 0;
  let explodeVal = 0, dofVal = 0.45;
  const load = import('./designer3d.js').then(m => m.createStudio(view)).catch(() => null);
  const syncControls = () => {
    explodeBtn.classList.toggle('on', explodeVal > 0.01);
    explodeBtn.setAttribute('aria-pressed', explodeVal > 0.01);
    explodeRange.value = Math.round(explodeVal * 100);
    dofBtn.classList.toggle('on', dofVal > 0.01);
    dofBtn.setAttribute('aria-pressed', dofVal > 0.01);
    dofRange.value = Math.round(dofVal * 100);
    studio?.setExplode(explodeVal);
    studio?.setDof(dofVal);
  };
  explodeBtn.onclick = () => { explodeVal = explodeVal > 0.01 ? 0 : 1; syncControls(); };
  explodeRange.oninput = () => { explodeVal = explodeRange.value / 100; syncControls(); };
  dofBtn.onclick = () => { dofVal = dofVal > 0.01 ? 0 : 0.6; syncControls(); };
  dofRange.oninput = () => { dofVal = dofRange.value / 100; syncControls(); };
  const draw = () => {
    const kg = parseFloat(f.size.value);
    $$('[name=tiers]', f).forEach(t => t.disabled = kg < b.minSizeForTiers[t.value]);
    if (f.querySelector('[name=tiers]:checked').disabled) $('[name=tiers]', f).checked = true;
    custom = {
      size: f.size.value,
      flavor: f.flavor.value,
      tiers: f.tiers.value,
      finish: f.finish.value,
      drip: f.drip.value,
      toppings: $$('[name=toppings]:checked', f).map(x => x.value),
      message: f.message.value.trim(),
    };
    price = b.sizes[custom.size] + b.flavors[custom.flavor] + b.tiers[custom.tiers] + b.finishes[custom.finish] + b.drips[custom.drip] + custom.toppings.reduce((s, t) => s + b.toppings[t], 0);
    const [icing, drip, vanillaSpecks] = looks[custom.flavor] || looks['Vanilla bean'];
    const spec = {
      icing,
      drip,
      vanillaSpecks,
      tiers: +custom.tiers,
      kg,
      finish: custom.finish,
      hasDrip: custom.drip === 'Glossy drip',
      top: custom.toppings.map(t => topKey[t]).filter(Boolean),
      message: custom.message,
    };
    load.then(s => {
      if (!view.isConnected) return s?.destroy();
      if (s) { studio = s; s.setExplode(explodeVal); s.setDof(dofVal); s.update(spec); } else view.innerHTML = cakeArt(spec, 'Your custom cake');
    });
    const from = shown, start = performance.now(), el = $('#price');
    shown = price;
    const tick = now => { const t = Math.min(1, (now - start) / 450); el.textContent = money(Math.round(from + (price - from) * t)); if (t < 1 && shown === price) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    $('#summary').textContent = `${custom.size} · ${custom.flavor} · ${custom.finish}${custom.toppings.length ? ' · ' + custom.toppings.join(', ') : ''}`;
  };
  f.oninput = draw; draw();
  f.onsubmit = e => {
    e.preventDefault();
    add({ name: 'Custom cake', detail: [custom.size, custom.flavor, custom.tiers + ' tier', custom.finish, custom.drip, ...custom.toppings, custom.message && `"${custom.message}"`].filter(Boolean).join(', '), price, custom }, $('canvas,svg', view));
  };
}

function track(params) {
  return banner('Track your order', 'Enter your order code and the phone number you used.') + `
  <section><div class="wrap" style="max-width:560px"><form class="panel" id="trackForm">
    <label>Order code<input name="code" required placeholder="RS-1A2B3C4D" value="${esc(params.get('code'))}"></label>
    <label>Phone<input name="phone" type="tel" required></label><p class="error" role="alert"></p><button class="btn">Check status</button></form>
  <div id="result" aria-live="polite"></div></div></section>`;
}
function setupTrack() {
  onSubmit($('#trackForm'), async v => {
    $('#result').innerHTML = '';
    const o = await api('/api/track', v);
    const steps = ['received', 'baking', o.method === 'pickup' ? 'ready for pick up' : 'out for delivery', o.method === 'pickup' ? 'collected' : 'delivered'];
    const at = ['received', 'baking', 'out for delivery', 'delivered'].indexOf(o.status);
    $('#result').innerHTML = `<div class="panel" style="margin-top:20px"><h3>${esc(o.code)}</h3><p>${esc(o.date)} · ${esc(o.slot)}</p>
      ${at < 0 ? '<p class="error">This order was cancelled.</p>' : `<div class="steps">${steps.map((s, i) => `<div class="${i <= at ? 'on' : ''}">${s}</div>`).join('')}</div>`}
      ${o.items.map(i => `<div class="line"><div><b>${esc(i.name)} × ${i.qty}</b><small>${esc(i.detail)}</small></div>${money(i.price * i.qty)}</div>`).join('')}
      <div class="row" style="margin-top:12px"><b>Total</b><span class="price">${money(o.total)}</span></div></div>`;
  });
}

function contact(params) {
  const plan = params.get('plan');
  return banner('Contact us', "We're here to make your celebrations sweeter and more memorable.") + `
  <section class="wash"><div class="wrap split contact"><form class="panel reveal" id="contactForm">
    <div class="two"><label>Name<input name="name" required autocomplete="name"></label><label>Phone<input name="phone" type="tel" required autocomplete="tel"></label></div>
    <label>Email<input name="email" type="email" required autocomplete="email"></label>
    <label>Occasion<select name="occasion">${['Birthday', 'Wedding', 'Anniversary', 'Corporate', 'Membership', 'Other'].map(o => `<option ${plan && o === 'Membership' ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
    <label>Message<textarea name="message" rows="4" required maxlength="1000">${plan ? `I would like to join the ${esc(plan)} membership.` : ''}</textarea></label>
    <p class="error" role="alert"></p><button class="btn full">Submit</button></form>
  <figure class="polaroid reveal tilt"><div class="seal" aria-hidden="true"><svg viewBox="0 0 100 100"><defs><path id="ring" d="M50 50m-36 0a36 36 0 1 1 72 0a36 36 0 1 1-72 0"/></defs><text><textPath href="#ring">BAKED WITH LOVE • BAKED WITH LOVE • </textPath></text></svg><b>✿</b></div>${img('shop')}<figcaption>Where every bite is made with love</figcaption></figure></div></section>
  <section><div class="wrap">${heading('Visit us', "We'd love to", 'hear from you')}<div class="info" data-stagger>
    <a href="tel:${esc(C.phone.replace(/\s/g, ''))}"><i>☎</i><span><b>${esc(C.phone)}</b>${esc(C.hours)}</span></a><a href="mailto:${esc(C.email)}"><i>✉</i><span><b>${esc(C.email)}</b>Write to us any time</span></a><div><i>⌖</i><span><b>${esc(C.address)}</b>Pick-up counter</span></div></div>
  <iframe class="map reveal" title="Map" loading="lazy" src="https://maps.google.com/maps?q=${encodeURIComponent(C.address.replace(/Your [^,]+,\s*/g, ''))}&output=embed"></iframe></div></section>` + cta();
}
function setupContact() {
  const f = $('#contactForm');
  onSubmit(f, async v => { await api('/api/enquiries', v); f.reset(); toast('Message sent. We will get back to you soon.'); Motion.confetti(); });
}

function quickView(id) {
  const p = data.products.find(x => x.id == id), d = $('#quick');
  d.innerHTML = `<button class="x" data-closeq aria-label="Close">✕</button><div class="qpic">${picture(p, true)}</div>
    <div><span class="eyebrow left">${esc(p.category)}</span><h2>${esc(p.name)}</h2>${rule}<p>${esc(p.description)}</p><p><small>${esc(p.size)} · ${p.egg ? 'Contains egg' : 'Eggless'}<br>${esc(p.details)}</small></p>
    <p class="price">${money(p.price)}</p><button class="btn full" data-add="${p.id}" data-closeq>Add to cart</button></div>`;
  d.showModal();
}

/* ---------- Router ---------- */
const pages = { '/': [home, setupHome], '/treats': [treats, setupTreats], '/design': [design, setupDesign], '/track': [track, setupTrack], '/contact': [contact, setupContact] };
function movePill(a) {
  const pill = $('.nav .pill');
  if (!a || !a.offsetWidth) return pill.style.opacity = 0;
  Object.assign(pill.style, { opacity: 1, width: a.offsetWidth + 'px', height: a.offsetHeight + 'px', transform: `translate(${a.offsetLeft}px,${a.offsetTop}px)` });
}
const current = () => $$('.nav > a:not(.logo)').find(a => a.pathname === location.pathname);
function render() {
  const [view, setup] = pages[location.pathname] || pages['/'];
  const params = new URLSearchParams(location.search);
  clearInterval(quoteTimer); studio?.destroy(); studio = null;
  $('#app').innerHTML = view(params);
  scrollTo({ top: 0, behavior: 'instant' });
  setup?.(params);
  $$('.nav > a:not(.logo)').forEach(a => a.classList.toggle('on', a === current()));
  requestAnimationFrame(() => { Motion.scan(); Motion.onScroll(); movePill(current()); });
}
function go(url) {
  history.pushState(null, '', url);
  if (Motion.reduce) return render();
  const w = $('#wipe'); w.classList.remove('go'); void w.offsetWidth; w.classList.add('go');
  setTimeout(render, 420);
}

document.addEventListener('click', e => {
  const el = e.target.closest('a,button');
  if (!el) return;
  const d = $('#drawer'), q = $('#quick');
  if (el.id === 'cartBtn') { checkout = false; drawCart(); d.showModal(); }
  if (el.id === 'top') scrollTo({ top: 0, behavior: 'smooth' });
  if (el.dataset.close !== undefined) d.close();
  if (el.dataset.checkout !== undefined) { checkout = true; drawCart(); }
  if (el.dataset.back !== undefined) { checkout = false; drawCart(); }
  if (el.dataset.q) {
    const [n, step] = el.dataset.q.split(',').map(Number);
    cart[n].qty = Math.min(20, cart[n].qty + step);
    if (cart[n].qty < 1) cart.splice(n, 1);
    save(); drawCart();
  }
  if (el.dataset.quick) quickView(el.dataset.quick);
  if (el.dataset.add) {
    const p = data.products.find(x => x.id == el.dataset.add);
    const host = el.closest('.card,.show,.quick');
    const from = host && $('.pic img,.pic svg,.shot img,.shot svg,.qpic img,.qpic svg', host);
    add({ id: p.id, name: p.name, detail: p.size, price: p.price }, from);
  }
  if (el.dataset.closeq !== undefined) q.close();
  if (el.dataset.more !== undefined || el.dataset.faq !== undefined) {
    const extra = el.dataset.faq !== undefined ? el.nextElementSibling : el.closest('.body').querySelector('.extra');
    el.setAttribute('aria-expanded', extra.classList.toggle('open'));
  }
  if (el.dataset.thumb) {
    const box = el.closest('.show'), p = data.products.find(x => x.id == el.dataset.thumb);
    $('.shot', box).innerHTML = picture(p, true);
    $('.order', box).dataset.add = p.id;
    $$('[data-thumb]', box).forEach(x => x.classList.toggle('on', x === el));
  }
  if (el.tagName === 'A' && el.origin === location.origin && el.pathname in pages && !e.ctrlKey && !e.metaKey) { e.preventDefault(); d.close(); go(el.pathname + el.search); }
});
$('.nav').addEventListener('pointerover', e => { const a = e.target.closest('.nav > a:not(.logo), .nav > button'); if (a) movePill(a); });
$('.nav').addEventListener('pointerleave', () => movePill(current()));
addEventListener('resize', () => movePill(current()));
addEventListener('popstate', render);

(async () => {
  const started = performance.now();
  try { data = await api('/api/bootstrap'); }
  catch { document.body.classList.remove('loading'); $('#app').innerHTML = '<p class="banner">The shop could not load. Please refresh.</p>'; return; }
  C = data.config;
  try { cart = JSON.parse(localStorage.getItem('cart')) || []; } catch {}
  // Drop items that left the menu and refresh prices
  cart = cart.filter(i => i.custom || data.products.some(p => p.id === i.id)).map(i => i.custom ? i : { ...i, price: data.products.find(p => p.id === i.id).price });
  save();
  $('#footer').innerHTML = `<img class="foot-deco l" src="/img/bouquet.webp${V}" alt="" loading="lazy" data-depth="-20"><img class="foot-deco r" src="/img/slice.webp${V}" alt="" loading="lazy" data-depth="20">
    <div class="wrap"><div class="mark reveal"><span class="badge-logo">${esc(C.name)}</span></div><p class="reveal">${esc(C.tagline)}</p>${rule}<div class="cols" data-stagger>
    <div><h4>Quick links</h4><a href="/treats">Treats</a><a href="/design">Design a cake</a><a href="/contact">Contact</a></div>
    <div><h4>Orders</h4><a href="/track">Track order</a><span>${esc(C.hours)}</span></div>
    <div><h4>Socials</h4>${C.instagram ? `<a href="${esc(C.instagram)}" target="_blank" rel="noopener">Instagram</a>` : '<span>Coming soon</span>'}</div>
    <div><h4>Contact</h4><span>${esc(C.phone)}</span><span>${esc(C.email)}</span><span>${esc(C.address)}</span></div></div></div>`;
  if (C.whatsapp) document.body.insertAdjacentHTML('beforeend', `<a class="wa" target="_blank" rel="noopener" href="https://wa.me/${encodeURIComponent(C.whatsapp)}">WhatsApp</a>`);
  await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]);
  // Keep the intro on screen long enough to be seen, never longer than needed
  setTimeout(() => { render(); document.body.classList.remove('loading'); }, Math.max(0, 900 - (performance.now() - started)));
})();
