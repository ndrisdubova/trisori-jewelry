# Trisori Jewelry: website

A fully responsive online store for Trisori Jewelry (gold and silver jewelry), built with React and Vite.

- Browse: Home, Collections (filters and sorting), piece pages, About, Contact
- Shop: Add to Bag (with a fly-to-bag animation), Buy Now, bag, checkout with **cash on delivery only** and promo codes
- Account: sign up / sign in, edit name and profile photo, sign out
- Personalized pieces: name necklaces and bracelets and engraved bars. Customers type their words, pick one of six
  fonts (each font button shows their own words); the words and font follow the piece through the bag,
  checkout, order tracking and order history
- Orders: animated order confirmation, live tracking timeline, order history, track by order number, cancel before preparation

Visitors can browse and fill a bag without an account; checkout, orders and the account page ask them to sign in
(and a guest's bag carries over when they do).

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
```

To build for publishing:

```bash
npm run build      # outputs the site to dist/
npm run preview    # check the built site locally
```

`dist/` can be hosted on any static host (Netlify, Vercel, Cloudflare Pages, etc.).
The site uses client-side routing, so configure the host to serve `index.html` for all paths
(on Netlify, add a `_redirects` file with `/* /index.html 200`).

## Admin

The admin side is at `/admin`. Nothing on the website links to it, it is marked `noindex`, and its code
loads only when that address is opened. The admin is one account: sign in with the admin email
(admin@trisori.com) on `/admin` or on the website's normal sign-in page. Only one person is signed in
on a device at a time: signing in as a customer ends the admin session, and the other way round.

Admin protection (front-end stage, see `src/admin/auth.js`):

- only fingerprints (SHA-256) of the admin and maintenance passwords are in the code;
- an admin session holds a key derived from the password, so it can't be made up by hand;
- 5 wrong passwords lock the admin sign-in (and the maintenance password) for 15 minutes;
- admin sessions end after 30 minutes without activity and after 8 hours at most;
- the admin email can't be registered by anyone else, and the sign-in page only returns to pages on this site.

These checks run in the visitor's browser, so they stop ordinary visitors but not a determined attacker
who studies the code. Real protection comes with the backend: move the checks to the server and use a
long, random admin password.

- **Dashboard:** revenue, orders, products, unread messages, newsletter subscribers, recent activity
- **Products:** add, edit and delete pieces (photo upload or link); switch **Personalizable** on or off
  per piece, with its style, necklace or bracelet, character limit and example text
- **Orders:** every order, filter and search, change the status (customers see it on their tracking page)
- **Messages:** contact-form messages, read and unread, reply by email, delete
- **Newsletter:** sign-ups from the website footer, export as CSV
- **Settings:** light or dark admin, maintenance mode (needs the separate maintenance password),
  restore the original products

### Front end first, then backend, then database

Everything is saved in the browser for now (`localStorage`), through `src/lib/db.js` and the modules
built on it: `catalog.js` (products), `orders.js`, `messages.js`, `newsletter.js`, `settings.js` and
`src/admin/data.js`. That means, until the backend exists:

- the admin only sees orders, messages and sign-ups made **in the same browser**, and its changes
  (products, maintenance mode) only show **in that browser**;
- the admin and maintenance passwords are checked in the browser (only their SHA-256 hashes are in
  the code, in `src/admin/auth.js`). With the backend, move these checks to the server.

When the backend is ready, those modules are the only places that change.

## Languages

The website is in **English** (default) and **Albanian**. Visitors switch with **EN | SQ** in the header (or the
phone menu); the choice is remembered. The admin is always in English.

- Text is written in English in the code and wrapped in `t('…')`; the Albanian for each sentence is in
  `src/i18n/sq.js`. A sentence missing there simply shows in English.
- Albanian product names, materials and descriptions: for the original pieces in `src/i18n/products.sq.js`;
  for any piece, in the admin product form under **Albanian (Shqip)**.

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
- **Sample promo codes:** `WELCOME10` (10% off) and `TRISORI50` ($50 off orders over $300) in
  `src/lib/coupons.js`, until the admin manages coupons.

- **Contact details:** replace the placeholder email, phone, address and hours in `src/site.js`.
- **Contact form → admin:** messages are sent by `src/lib/messages.js`. Once the admin side
  exists, copy `.env.example` to `.env` and set `VITE_CONTACT_ENDPOINT` to its address; each
  message is then POSTed there as JSON:
  `{ name, email, phone, reason, piece, message, sentAt, page }`.
  Until then, messages sent while running `npm run dev` are kept in the browser
  (localStorage key `trisori:messages`) for testing. A published build with no endpoint shows
  visitors an honest "couldn't send" message with the phone and email instead.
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
