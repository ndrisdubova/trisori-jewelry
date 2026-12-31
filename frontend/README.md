# Trisori Jewelry: website

A fully responsive online store for Trisori Jewelry (gold and silver jewelry), built with React and Vite.

- In Albanian
- Browse: Home, Collections (filters and sorting), piece pages, About, Contact
- Shop: Add to Bag (with a fly-to-bag animation), Buy Now, bag, checkout with **cash on delivery only** and promo codes, delivery price by country (Kosovo €3, Albania €6, set in `src/lib/delivery.js`)
- Account: sign up / sign in, edit name and profile photo, sign out
- Personalized pieces: name necklaces and bracelets and engraved bars. Customers type their words, pick one of six
  fonts (each font button shows their own words); the words and font follow the piece through the bag,
  checkout, order tracking and order history
- Ring sizes: rings the admin gives sizes to (European sizes 44–70) ask for a size before going in the bag; the size
  follows the piece through bag, checkout, tracking, the admin and the emails. `/ring-size` explains how to measure at
  home (string or a ring that fits), with a calculator and a size chart; it also opens as a pop-up on ring pages
- Orders: animated order confirmation, live tracking timeline, order history, track by order number, cancel before preparation

Visitors can browse, fill a bag and **order without an account** (name, phone, address, optional email). A guest
order gets a private tracking link (`/orders/TR123456?key=…`, also in its emails) to follow or cancel it. Order
history and the account page need signing in (a guest's bag carries over when they do).

## Run it

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
```

To build for publishing:

```bash
cd frontend
npm run build      # outputs the site to frontend/dist/
npm run preview    # check the built site locally
```

To publish on cPanel, use `./deploy.sh https://yourdomain.com` in the main folder instead (see the README there).

`dist/` can be hosted on any static host (Netlify, Vercel, Cloudflare Pages, etc.).
The site uses client-side routing, so configure the host to serve `index.html` for all paths
(cPanel: the included `public/.htaccess` does it; on Netlify, add a `_redirects` file with `/* /index.html 200`).

## Admin

The admin side is at `/admin`. Nothing on the website links to it, it is marked `noindex`, and its code
loads only when that address is opened. The admin is one account: sign in with the admin email
(admin@trisori.com) on `/admin` or on the website's normal sign-in page. Only one person is signed in
on a device at a time: signing in as a customer ends the admin session, and the other way round.

Admin protection (front-end stage, see `src/admin/auth.js`):

- only fingerprints (SHA-256) of the admin and maintenance passwords are in the code;
- an admin session holds a key derived from the password, so it can't be made up by hand;
- **every account** (customers and the admin): 4 wrong passwords in a row lock its sign-in for 5 minutes
  (with the server, counted per account on every device; the maintenance password follows the same rule);
- **everyone is signed out 5 hours after signing in**; the admin also after 30 minutes without activity;
- the admin email can't be registered by anyone else, and the sign-in page only returns to pages on this site.

These checks run in the visitor's browser, so they stop ordinary visitors but not a determined attacker
who studies the code. Real protection comes with the backend: move the checks to the server and use a
long, random admin password.

- **Dashboard:** revenue, orders, products, unread messages, newsletter subscribers, recent activity
- **Products:** add, edit and delete pieces (photo upload or link); switch **Personalizable** on or off
  per piece, with its style, necklace or bracelet, character limit and example text. **Discounts:** give a
  piece a discount (%) or a final price; the website shows the new price, the old one crossed out and
  "−20%", and a **Sale** filter appears in Collections (`/collections/sale`)
- **Coupons** (needs the server, see `../backend/`): codes for everyone, or **personal codes** only chosen
  customers can use (by the email they sign in with). Percent or euros off, minimum order, end date, once
  per customer, switch on or off. **Email a code** to customers in Albanian or English, with your own
  message; the email's "Shop now" button adds the code at checkout (`?promo=CODE`). The list shows who
  was emailed and who used each code
- **Orders:** every order, filter and search, change the status (customers see it on their tracking page)
- **Messages:** contact-form messages, read and unread, reply by email, delete
- **Newsletter:** sign-ups from the website footer, export as CSV
- **Settings:** light or dark admin, maintenance mode (needs the separate maintenance password),
  restore the original products

### Where data is saved

**With the server** (`../backend/`, running locally with `npm run dev`, or online once `VITE_API_URL` is
set): everything is saved in **MySQL**: products (with uploaded photos and videos), orders,
customer accounts, contact messages, newsletter sign-ups, coupons and maintenance mode. Every device
sees the same data. The browser keeps a copy so pages open at once, and refreshes it from the server.
Only the bag, the language choice and the admin's look (theme, sidebar) stay in each browser.

**Without the server** (the live site until `VITE_API_URL` is set): everything is kept in each visitor's
browser, as before.

Code: `src/lib/db.js` (the browser's copy; `ONLINE` and `dataKey`), `src/lib/api.js` (calls to the
server), and the modules on top: `catalog.js`, `media.js`, `messages.js`, `newsletter.js`, `settings.js`,
`src/context/AuthContext.jsx`, `src/context/StoreContext.jsx`, `src/admin/data.js`.

## Language

The website is in **Albanian** only (no language switch). The admin is in English.

- Text is written in English in the code and wrapped in `t('…')`; the Albanian for each sentence is in
  `src/i18n/sq.js`. Add every new sentence there, or it would show in English.
- Product names, materials and descriptions are written in Albanian in the admin product form. The
  original pieces have theirs in `src/i18n/products.sq.js`.
- Emails to customers (coupons) are in Albanian; emails to the store owner too.

## Pages

- **Home** (`/`): hero, collections, latest pieces, signature piece, the Trisori difference, story, contact banner
- **Collections** (`/collections`, `/collections/rings`, …): category filters and sorting by price
- **Personalized** (`/collections/personalized`): pieces with a text box and font picker
- **Piece** (`/piece/:id`): details, "Enquire about this piece" and related pieces
- **About** (`/about`): brand story and how pieces are made
- **Contact** (`/contact`): message form, contact details and opening hours

## Before publishing

- **No backend yet:** accounts, bags and orders are saved in the visitor's browser
  (`localStorage`), so they don't sync between devices. When the admin side exists, connect it in
  `src/context/AuthContext.jsx` (sign up / sign in), `src/context/StoreContext.jsx`
  (`placeOrder`, `cancelOrder`), `src/lib/coupons.js` (`getCoupons`) and `src/lib/orders.js`
  (real order statuses instead of the simulated timeline, which goes from placed to delivered in
  about 10 minutes).
- **Promo codes:** with the server, coupons come from the database (Admin → Coupons). Without it (the live
  site until `VITE_API_URL` is set), the sample codes `WELCOME10` (10% off) and `TRISORI50` (€50 off
  orders over €300) in `src/lib/coupons.js` work instead.

- **Contact details:** replace the placeholder email, phone, address and hours in `src/site.js`.
- **Emails to the store:** new orders and contact-form messages are emailed to the owner in
  Albanian by the API (`../backend/`, see its README). While developing, `npm run dev` passes
  `/api` to the backend on port 4000. On the live site set `VITE_API_URL` to the API's address
  (see `.env.example`); until then nothing is emailed. Contact messages are also kept for
  Admin → Messages (in the browser for now, `trisori:messages`).
- **Personalized pieces:** in `src/data/products.js`, a piece with `personalize` gets the text box, fonts and
  picker (its style, character limit and example name). The fonts are in
  `src/lib/personalize.js`; to offer another, install it from Fontsource and add it to `FONTS` there.
  Their pictures in `public/images/personalized/` are drawings, not photos; replace them with photos of the
  real pieces when you have them (Admin → Products → the piece → Photos & video).
- **Pieces and photos:** edit `src/data/products.js`. Menus, collections, piece pages and the
  footer all update automatically from it. Photos currently load from Unsplash; replace them with
  Trisori's own photography.

## Structure

```
src/
  site.js              store details (email, phone, address, hours)
  context/             AuthContext (accounts), StoreContext (bag, orders), ToastContext
  lib/orders.js        order statuses and simulated tracking
  lib/coupons.js       promo codes
  lib/messages.js      sends contact-form messages (to the admin, once it exists)
  lib/personalize.js   fonts and engraving rules for personalized pieces
  data/products.js     categories, pieces and images
  pages/               Home, Collections, Product, About, Contact, Login, Signup, Bag, Checkout,
                       OrderComplete, Orders, OrderTrack, Account, NotFound
  components/          Header (dropdown menus + mobile menu), Footer, ProductCard, Reveal, Img, WordReveal,
                       PersonalizedPreview (live drawing of a name piece), Engraving, ItemThumb
  index.css            all styles: mobile-first, breakpoints at 640 / 768 / 900 / 1100px
```
