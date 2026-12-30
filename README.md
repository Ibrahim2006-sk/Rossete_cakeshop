# Rosette: full-stack bakery website

No packages to install. You need Node.js 22.13 or newer.

    ADMIN_PASSWORD="choose-a-long-password" npm start

On Windows PowerShell:  `$env:ADMIN_PASSWORD="choose-a-long-password"; npm start`

Site: http://localhost:3000   Admin: http://localhost:3000/admin

## Make it yours
- `config.js`: name, phone, WhatsApp number, email, address, prices, delivery fee.
- Admin > products: edit items and upload real photos (they replace the drawings).
- The logo text is in `public/index.html`; colours are at the top of `public/styles.css`.

## Before you go live
- Replace the sample reviews, menu, allergen notes and membership plans with real ones.
- Host somewhere with a persistent disk (a VPS, Railway or Render with a volume). Set `DATA_DIR` to that disk.
  Static-only hosting (Vercel, Netlify) will not keep the database.
- Put it behind HTTPS. Behind a proxy, rate limits apply to the proxy address, so adjust `limit()` in server.js.
- Online payment is not included: orders are cash/UPI on receipt. Memberships are enquiries, not billing.
- Back up `data/shop.db`.

## Design and motion
- Cake images are in `public/img`. They are 3D renders, not photos of your cakes: replace them with real photos (Admin > products) before selling.
- Animations are in `public/motion.js`, the 3D cake designer in `public/designer3d.js` (uses three.js, MIT licence).
- Visitors who turn on "reduce motion" on their device get a calm version.

## Updating from the first version
Copy your old `data` folder into this one to keep orders and products. Your `config.js` edits need copying too.
