const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const config = require('./config');
const { db, dir } = require('./db');

const PORT = process.env.PORT || 3000;
const PASSWORD = process.env.ADMIN_PASSWORD || crypto.randomBytes(6).toString('hex');
const sessions = new Map(); // token -> expiry
const hits = new Map();     // ip:bucket -> [timestamps]
const PUBLIC = path.join(__dirname, 'public');
const UPLOADS = path.join(dir, 'uploads');
const STATUSES = ['received', 'baking', 'out for delivery', 'delivered', 'cancelled'];
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml' };

class Bad extends Error { constructor(msg, code = 400) { super(msg); this.code = code; } }
const str = (v, label, max = 200, required = true) => {
  v = typeof v === 'string' ? v.trim() : '';
  if (required && !v) throw new Bad(`Please enter your ${label}.`);
  if (v.length > max) throw new Bad(`That ${label} is too long.`);
  return v;
};
const phone = v => {
  const p = str(v, 'phone number', 20);
  if (p.replace(/\D/g, '').length < 10) throw new Bad('Please enter a phone number with at least 10 digits.');
  return p;
};
const limit = (req, bucket, max, mins = 10) => {
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';
  const key = ip + bucket, now = Date.now();
  const list = (hits.get(key) || []).filter(t => now - t < mins * 60000);
  if (list.length >= max) throw new Bad('Too many attempts. Please try again in a few minutes.', 429);
  list.push(now); hits.set(key, list);
};
const today = (plus = 0) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(Date.now() + plus * 864e5);
const product = p => ({ ...p, art: JSON.parse(p.art || '{}'), egg: !!p.egg, active: !!p.active });

function readBody(req, max = 20000) {
  return new Promise((resolve, reject) => {
    if (!(req.headers['content-type'] || '').startsWith('application/json')) return reject(new Bad('Send JSON.', 415));
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > max) { reject(new Bad('That upload is too large.', 413)); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      try { const b = JSON.parse(Buffer.concat(chunks)); if (!b || typeof b !== 'object') throw 0; resolve(b); }
      catch { reject(new Bad('Could not read that request.')); }
    });
  });
}

// Prices are always worked out here, never trusted from the browser.
function priceItem(item) {
  if (!item || typeof item !== 'object') throw new Bad('Your cart has an invalid item.');
  const qty = Number(item.qty);
  if (!Number.isInteger(qty) || qty < 1 || qty > 20) throw new Bad('Quantity must be between 1 and 20.');
  if (item.custom) {
    const b = config.builder, c = item.custom, own = (o, k) => Object.hasOwn(o, k);
    if (!own(b.sizes, c.size) || !own(b.flavors, c.flavor) || !own(b.tiers, c.tiers)) throw new Bad('Please redo your custom cake.');
    if (parseFloat(c.size) < b.minSizeForTiers[c.tiers]) throw new Bad('That size is too small for that many tiers.');
    const finish = own(b.finishes, c.finish) ? c.finish : 'Whipped cream';
    const drip = own(b.drips, c.drip) ? c.drip : 'Glossy drip';
    const tops = [...new Set(Array.isArray(c.toppings) ? c.toppings : [])].filter(t => own(b.toppings, t));
    const price = b.sizes[c.size] + b.flavors[c.flavor] + b.tiers[c.tiers] + b.finishes[finish] + b.drips[drip] + tops.reduce((s, t) => s + b.toppings[t], 0);
    const message = str(c.message, 'cake message', 40, false);
    const detail = [c.size, c.flavor, `${c.tiers} tier`, finish, drip, ...tops, message && `"${message}"`].filter(Boolean).join(', ');
    return { name: 'Custom cake', detail, price, qty, custom: true };
  }
  const p = db.prepare('SELECT * FROM products WHERE id=? AND active=1').get(Number(item.id) || 0);
  if (!p) throw new Bad('An item in your cart is no longer available. Please remove it.');
  return { id: p.id, name: p.name, detail: p.size, price: p.price, qty };
}

const routes = {
  'GET /api/bootstrap': () => ({
    config, today: today(),
    products: db.prepare('SELECT * FROM products WHERE active=1 ORDER BY id').all().map(product),
    reviews: db.prepare('SELECT name,item,rating,text,sample FROM reviews WHERE approved=1 ORDER BY id DESC LIMIT 12').all(),
  }),

  'POST /api/orders': async req => {
    limit(req, 'order', 10);
    const b = await readBody(req);
    if (!Array.isArray(b.items) || !b.items.length || b.items.length > 30) throw new Bad('Your cart is empty.');
    const items = b.items.map(priceItem);
    const method = b.method === 'pickup' ? 'pickup' : 'delivery';
    const date = str(b.date, 'delivery date', 10);
    const lead = items.some(i => i.custom) ? config.builder.leadDays : 0;
    if (!/^\d{4}-\d\d-\d\d$/.test(date) || isNaN(Date.parse(date)) || date < today(lead) || date > today(90))
      throw new Bad(lead ? `Custom cakes need ${lead} days' notice. Pick a later date.` : 'Pick a date within the next 90 days.');
    const slot = ['10 AM - 1 PM', '1 PM - 5 PM', '5 PM - 8 PM'].includes(b.slot) ? b.slot : '1 PM - 5 PM';
    const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
    const delivery = method === 'pickup' || subtotal >= config.freeDeliveryOver ? 0 : config.deliveryFee;
    const code = 'RS-' + crypto.randomBytes(4).toString('hex').toUpperCase();
    db.prepare('INSERT INTO orders(code,name,phone,address,date,slot,note,items,subtotal,delivery,total,method) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(code, str(b.name, 'name', 80), phone(b.phone), str(b.address, 'address', 300, method === 'delivery'), date, slot,
        str(b.note, 'note', 300, false), JSON.stringify(items), subtotal, delivery, subtotal + delivery, method);
    return { code, total: subtotal + delivery };
  },

  'POST /api/track': async req => {
    limit(req, 'track', 30);
    const b = await readBody(req);
    const o = db.prepare('SELECT * FROM orders WHERE code=?').get(str(b.code, 'order code', 20).toUpperCase());
    const last = s => String(s).replace(/\D/g, '').slice(-10);
    if (!o || last(o.phone) !== last(phone(b.phone))) throw new Bad('No order matches that code and phone number.', 404);
    return { code: o.code, status: o.status, date: o.date, slot: o.slot, method: o.method, total: o.total, items: JSON.parse(o.items) };
  },

  'POST /api/enquiries': async req => {
    limit(req, 'enquiry', 6);
    const b = await readBody(req);
    const email = str(b.email, 'email', 120);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Bad('Please check your email address.');
    db.prepare('INSERT INTO enquiries(name,email,phone,occasion,message) VALUES(?,?,?,?,?)')
      .run(str(b.name, 'name', 80), email, phone(b.phone), str(b.occasion, 'occasion', 40, false), str(b.message, 'message', 1000));
    return { ok: true };
  },

  'POST /api/reviews': async req => {
    limit(req, 'review', 4);
    const b = await readBody(req), rating = Number(b.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new Bad('Pick a rating from 1 to 5.');
    db.prepare('INSERT INTO reviews(name,item,rating,text) VALUES(?,?,?,?)')
      .run(str(b.name, 'name', 60), str(b.item, 'item', 60, false), rating, str(b.text, 'review', 400));
    return { ok: true };
  },

  'POST /api/admin/login': async req => {
    limit(req, 'login', 8);
    const b = await readBody(req);
    const hash = v => crypto.createHash('sha256').update(String(v)).digest();
    if (!crypto.timingSafeEqual(hash(b.password), hash(PASSWORD))) throw new Bad('Wrong password.', 401);
    const token = crypto.randomBytes(24).toString('hex');
    sessions.set(token, Date.now() + 12 * 36e5);
    return { token };
  },

  'GET /api/admin/data': () => ({
    statuses: STATUSES,
    orders: db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 200').all().map(o => ({ ...o, items: JSON.parse(o.items) })),
    enquiries: db.prepare('SELECT * FROM enquiries ORDER BY id DESC LIMIT 200').all(),
    reviews: db.prepare('SELECT * FROM reviews ORDER BY id DESC LIMIT 200').all(),
    products: db.prepare('SELECT * FROM products ORDER BY id').all().map(product),
  }),

  'POST /api/admin/action': async req => {
    const b = await readBody(req, 4e6), id = Number(b.id) || 0;
    const run = (sql, ...a) => db.prepare(sql).run(...a);
    if (b.type === 'order' && STATUSES.includes(b.status)) run('UPDATE orders SET status=? WHERE id=?', b.status, id);
    else if (b.type === 'enquiry') run('UPDATE enquiries SET done=1-done WHERE id=?', id);
    else if (b.type === 'review-toggle') run('UPDATE reviews SET approved=1-approved WHERE id=?', id);
    else if (b.type === 'review-delete') run('DELETE FROM reviews WHERE id=?', id);
    else if (b.type === 'product') {
      const price = Number(b.price);
      if (!Number.isInteger(price) || price < 1) throw new Bad('Price must be a whole number above 0.');
      const category = ['cakes', 'pastries', 'cupcakes'].includes(b.category) ? b.category : 'cakes';
      const fields = [str(b.name, 'product name', 60), category, price, str(b.size, 'size', 30), str(b.description, 'description', 200),
        str(b.details, 'allergen info', 200, false), b.egg ? 1 : 0, b.active ? 1 : 0];
      let image = null;
      if (b.photo) {
        const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(b.photo);
        if (!m) throw new Bad('Photo must be a JPG, PNG or WebP image.');
        const file = crypto.randomBytes(8).toString('hex') + '.' + (m[1] === 'jpeg' ? 'jpg' : m[1]);
        fs.writeFileSync(path.join(UPLOADS, file), Buffer.from(m[2], 'base64'));
        image = '/uploads/' + file;
      }
      if (id) run('UPDATE products SET name=?,category=?,price=?,size=?,description=?,details=?,egg=?,active=?,image=COALESCE(?,image) WHERE id=?', ...fields, image, id);
      else run('INSERT INTO products(name,category,price,size,description,details,egg,active,image,art) VALUES(?,?,?,?,?,?,?,?,?,?)', ...fields, image,
        JSON.stringify({ shape: { cakes: 'cake', pastries: 'slice', cupcakes: 'cupcake' }[category], sponge: '#f3d9a4', icing: '#ffe9ee', drip: '#e8456f', top: 'berries' }));
    } else throw new Bad('Unknown action.');
    return { ok: true };
  },
};

function serveFile(res, root, rel) {
  const file = path.join(root, path.normalize('/' + rel));
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': /woff2|three/.test(file) ? 'max-age=86400' : 'no-cache' });
    res.end(data);
  });
}

async function handler(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  try {
    const url = new URL(req.url, 'http://x');
    const p = decodeURIComponent(url.pathname);
    if (p.startsWith('/api/')) {
      const route = routes[`${req.method} ${p}`];
      if (!route) throw new Bad('Not found.', 404);
      if (p.startsWith('/api/admin/') && p !== '/api/admin/login') {
        const token = (req.headers.authorization || '').replace('Bearer ', '');
        if (!(sessions.get(token) > Date.now())) throw new Bad('Please log in again.', 401);
      }
      const out = await route(req);
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      return res.end(JSON.stringify(out));
    }
    if (p.startsWith('/uploads/')) return serveFile(res, UPLOADS, p.slice(9));
    if (p === '/admin') return serveFile(res, PUBLIC, 'admin.html');
    serveFile(res, PUBLIC, path.extname(p) ? p : 'index.html');
  } catch (e) {
    if (!(e instanceof Bad)) console.error(e);
    if (!res.headersSent) res.writeHead(e instanceof Bad ? e.code : 500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: e instanceof Bad ? e.message : 'Something went wrong. Please try again.' }));
  }
}

if (require.main === module) {
  http.createServer(handler).listen(PORT, () => {
    console.log(`\n  ${config.name} is running:  http://localhost:${PORT}\n  Admin panel:  http://localhost:${PORT}/admin`);
    if (!process.env.ADMIN_PASSWORD) console.log(`  Admin password for this run:  ${PASSWORD}\n  (set ADMIN_PASSWORD to choose your own)\n`);
  });
}

module.exports = handler;
