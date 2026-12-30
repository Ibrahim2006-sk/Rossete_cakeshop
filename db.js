const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const dir = process.env.DATA_DIR || (isServerless ? path.join(os.tmpdir(), 'rosette-data') : path.join(__dirname, 'data'));
fs.mkdirSync(path.join(dir, 'uploads'), { recursive: true });
const db = new DatabaseSync(path.join(dir, 'shop.db'));

db.exec(`
PRAGMA journal_mode = ${isServerless ? 'DELETE' : 'WAL'};
CREATE TABLE IF NOT EXISTS products(
  id INTEGER PRIMARY KEY, name TEXT, category TEXT, price INTEGER, size TEXT,
  description TEXT, details TEXT, egg INTEGER DEFAULT 0, art TEXT, image TEXT, active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS orders(
  id INTEGER PRIMARY KEY, code TEXT UNIQUE, name TEXT, phone TEXT, address TEXT, date TEXT, slot TEXT,
  note TEXT, items TEXT, subtotal INTEGER, delivery INTEGER, total INTEGER, method TEXT,
  status TEXT DEFAULT 'received', created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS enquiries(
  id INTEGER PRIMARY KEY, name TEXT, email TEXT, phone TEXT, occasion TEXT, message TEXT,
  done INTEGER DEFAULT 0, created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS reviews(
  id INTEGER PRIMARY KEY, name TEXT, item TEXT, rating INTEGER, text TEXT,
  approved INTEGER DEFAULT 0, sample INTEGER DEFAULT 0, created TEXT DEFAULT CURRENT_TIMESTAMP);
`);

const art = (shape, sponge, icing, drip, top) => JSON.stringify({ shape, sponge, icing, drip, top });

if (!db.prepare('SELECT COUNT(*) n FROM products').get().n) {
  const add = db.prepare('INSERT INTO products(name,category,price,size,description,details,egg,art) VALUES(?,?,?,?,?,?,?,?)');
  [
    ['Strawberry Blush','cakes',849,'0.5 kg','Vanilla sponge, whipped cream and fresh strawberries.','Contains dairy and gluten.',0,art('cake','#f3d9a4','#ffe9ee','#e8456f','berries')],
    ['Midnight Cocoa','cakes',999,'0.5 kg','Dark chocolate layers under a glossy ganache.','Contains egg, dairy and gluten.',1,art('cake','#5a3322','#7b4a35','#3b1f14','curls')],
    ['Rose Velvet','cakes',1099,'0.5 kg','Red velvet with cream cheese and rose notes.','Contains egg, dairy and gluten.',1,art('cake','#a82340','#fff4ea','#c93458','flowers')],
    ['Lavender Berry','cakes',1199,'1 kg','Blueberry compote with lavender buttercream.','Contains dairy and gluten.',0,art('cake','#e9cfa0','#c9b0e4','#8a63b8','blueberry')],
    ['Golden Butterscotch','cakes',899,'0.5 kg','Butterscotch cream with crunchy praline.','Contains dairy, gluten and nuts.',0,art('cake','#eac27c','#fff0d2','#d28a2c','macarons')],
    ['Pistachio Garden','cakes',1299,'0.5 kg','Pistachio sponge with white chocolate.','Contains dairy, gluten and nuts.',0,art('cake','#b9c27a','#e6efce','#8ea654','flowers')],
    ['Ruby Slice','pastries',179,'1 serve','Berry mousse layered on soft sponge.','Contains dairy and gluten.',0,art('slice','#c2304f','#ffd9e2','#e8456f','berries')],
    ['Toffee Twist','pastries',159,'1 serve','Buttery toffee cream and caramel glaze.','Contains egg, dairy and gluten.',1,art('slice','#d99a4e','#ffecc9','#b86a1f','curls')],
    ['Peach Glow','pastries',169,'1 serve','Juicy peach with light vanilla cream.','Contains dairy and gluten.',0,art('slice','#f4b183','#ffe3cf','#ee8a55','macarons')],
    ['Tiramisu Joy','pastries',199,'1 serve','Coffee-soaked layers and mascarpone.','Contains egg, dairy and gluten.',1,art('slice','#8a5a3b','#f6e6d0','#5a3322','curls')],
    ['Rose Cupcakes','cupcakes',449,'Box of 4','Vanilla cupcakes with piped rose buttercream.','Contains dairy and gluten.',0,art('cupcake','#f0d29b','#ff9dbb','#e8456f','berries')],
    ['Cocoa Cupcakes','cupcakes',479,'Box of 4','Chocolate cupcakes with fudge swirl.','Contains egg, dairy and gluten.',1,art('cupcake','#5a3322','#8a533b','#3b1f14','curls')],
  ].forEach(r => add.run(...r));

  const rev = db.prepare('INSERT INTO reviews(name,item,rating,text,approved,sample) VALUES(?,?,?,?,1,1)');
  rev.run('Sample customer', 'Strawberry Blush', 5, 'This is a placeholder review. Delete it in the admin panel once real customers write in.');
  rev.run('Sample customer 2', 'Midnight Cocoa', 5, 'Another placeholder, here so you can see how the slider looks with more than one review.');
}

// Photos for the starter menu, plus a few extra items. Runs once, also on an older database.
if (db.prepare('PRAGMA user_version').get().user_version < 1) {
  const add = db.prepare('INSERT INTO products(name,category,price,size,description,details,egg,art) VALUES(?,?,?,?,?,?,?,?)');
  const has = db.prepare('SELECT 1 FROM products WHERE name=?');
  [
    ['Lemon Luxe','cakes',949,'0.5 kg','Zesty lemon curd between light vanilla layers.','Contains dairy and gluten.',0,art('cake','#f7e3a1','#fff3cf','#f2b01e','flowers')],
    ['Macaron Dream','cakes',1249,'0.5 kg','Salted caramel cake crowned with macarons.','Contains egg, dairy, gluten and nuts.',1,art('cake','#eac27c','#fff0d2','#d28a2c','macarons')],
    ['Almond Crown','pastries',189,'1 serve','Toasted almond sponge with smooth cream.','Contains dairy, gluten and nuts.',0,art('slice','#e6bd7c','#fff0d8','#e3b25a','macarons')],
    ['Coconut Silk','pastries',149,'1 serve','Tropical coconut with silky cream layers.','Contains dairy and gluten.',0,art('slice','#f1d8a8','#fffaf0','#fbefd6','macarons')],
  ].forEach(r => { if (!has.get(r[0])) add.run(...r); });
  const photo = db.prepare('UPDATE products SET image=? WHERE name=? AND image IS NULL');
  Object.entries({
    'Strawberry Blush':'strawberry-cut', 'Midnight Cocoa':'chocolate-cut', 'Rose Velvet':'rose-cut', 'Lavender Berry':'lavender-cut',
    'Golden Butterscotch':'gold-cut', 'Pistachio Garden':'pistachio-cut', 'Lemon Luxe':'lemon-cut', 'Macaron Dream':'macaron-cut',
    'Ruby Slice':'ruby', 'Toffee Twist':'toffee', 'Peach Glow':'peach', 'Tiramisu Joy':'tiramisu', 'Almond Crown':'almond', 'Coconut Silk':'coconut',
    'Rose Cupcakes':'cup-rose', 'Cocoa Cupcakes':'cup-cocoa',
  }).forEach(([name, file]) => photo.run(`/img/${file}.webp`, name));
  db.exec('PRAGMA user_version = 1');
}

module.exports = { db, dir };
