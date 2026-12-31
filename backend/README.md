# Trisori API

Express and MySQL (works with MariaDB too, which many cPanel hosts use). The website in the folder
above calls it at `/api`.

## Run it locally

You need Node 22 or later and MySQL running on this computer. This Mac uses **MAMP**'s MySQL
(start MAMP first; database `trisori_web`, user `root`, password `root`, socket
`/Applications/MAMP/tmp/mysql/mysql.sock`), so MAMP's phpMyAdmin shows the live data.

```sh
cd backend
cp .env.example .env   # once; then fill in the DB_ settings
npm install
npm run dev            # restarts when a file in src/ changes
```

Create the database and its user once (locally; on cPanel use "MySQL Databases" instead):

```sh
mysql -u root -e "CREATE DATABASE trisori CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  CREATE USER 'trisori'@'localhost' IDENTIFIED BY 'a-long-password';
  GRANT ALL PRIVILEGES ON trisori.* TO 'trisori'@'localhost';"
```

The server creates the tables when it starts (`src/db/schema.sql`; you can also import that file in
phpMyAdmin). The API listens on http://localhost:4000. Check it at http://localhost:4000/api/health:
`{"status":"ok","database":"connected"}` means the server and the database are both working.

## Settings (`.env`)

| Name            | What it is                                                     |
| --------------- | -------------------------------------------------------------- |
| `PORT`          | Port the API listens on (default 4000).                        |
| `DB_HOST`, `DB_PORT` | Where MySQL runs (default `localhost`, `3306`). |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD` | The database and the user that can use it. |
| `DB_SOCKET`     | Optional: MySQL's socket file instead of host and port (MAMP: `/Applications/MAMP/tmp/mysql/mysql.sock`). |
| `CLIENT_ORIGIN` | The website's address, allowed to call the API. Commas for several. |
| `OWNER_EMAIL`   | Who receives the store's emails (new orders, contact messages). |
| `MAIL_FROM`     | Sender shown on the emails.                                     |
| `SMTP_*`        | The account that sends them (Gmail: smtp.gmail.com, 465, an app password). Empty `SMTP_HOST`: emails are saved in `mail-previews/` instead of sent. |
| `ADMIN_ORDERS_URL` | Link in the emails to the admin.                             |
| `STORE_TIMEZONE`   | Time zone for dates in the emails (default Europe/Tirane).   |
| `ADMIN_PASSWORD_HASH` | The admin password, as a hash: run `npm run hash-password`, type the password, paste the line. Needed for coupons. |
| `ADMIN_TOKEN_SECRET`  | Long random value that signs everyone's sign-in (5 hours). Without it, the admin is signed out of the server at each restart. |
| `SITE_URL`         | The website's address, for links in emails to customers (default: the first `CLIENT_ORIGIN`). |
| `PUBLIC_API_URL`   | The API's public address, for Gmail's one-click unsubscribe (default: `SITE_URL` + `/api`). |
| `NEWSLETTER_PAUSE_MS` | Pause between newsletter emails (default 1500, about 40 a minute). |

`.env` holds secrets (the email password, the admin password's hash) and is never committed.
When you change the admin password on the website, make a new `ADMIN_PASSWORD_HASH` too.

## What is saved (MySQL)

| Table | What | Routes |
| ----- | ---- | ------ |
| `products` | the shop's pieces (main fields as columns, the rest in `details` as JSON) | `GET /api/products`; admin: `POST /api/admin/products`, `PUT`/`DELETE /api/admin/products/:id`, `POST /api/admin/products/init`, `POST /api/admin/products/reset` |
| `media`, `media_chunks` | uploaded photos and videos, in 1 MB pieces | admin: `POST /api/admin/media`; `GET /api/media/:id` |
| `orders` | orders (prices, stock, ring sizes and coupons checked here, in one transaction); guest orders have `guest = 1` and a private `access_key` | `POST /api/orders` (signed in, or as a guest with `guest: { email }`), `GET /api/orders/mine`, `GET /api/orders/:id?key=…` (guest tracking), `POST /api/orders/:id/cancel` (signed in, or `?key=…`); admin: `GET /api/admin/orders`, `PATCH /api/admin/orders/:id` |
| `users` | customer accounts (scrypt passwords) and the admin's profile | `POST /api/auth/signup`, `POST /api/auth/login`, `GET`/`PATCH /api/auth/me`, `POST /api/auth/forgot`, `POST /api/auth/reset`; admin: `GET /api/admin/customers` |
| `messages` | contact-form messages | `POST /api/messages`; admin: `GET /api/admin/messages`, `PATCH`/`DELETE /api/admin/messages/:id`, `POST /api/admin/messages/read-all` |
| `subscribers` | newsletter sign-ups, each with its own unsubscribe token | `POST /api/newsletter`, `POST /api/newsletter/unsubscribe`; admin: `GET /api/admin/newsletter`, `DELETE /api/admin/newsletter/:email` |
| `newsletter_campaigns`, `newsletter_deliveries` | newsletter emails (drafts, sending, sent, stopped, who they're for) and who each went to | see Newsletter emails below |
| `email_optouts` | people who unsubscribed from newsletter emails (customers included) | (unsubscribe) |
| `coupons`, `coupon_uses`, `coupon_sends` | promo codes, who used them, who they were emailed to | see Coupons below |
| `settings` | maintenance mode, whether the product list is set up | `GET /api/settings`; admin: `PATCH /api/admin/settings` |
| `login_guards` | wrong-password counts and locks | (sign-in) |

**Signing in:** `/api/auth/login` gives a token (valid 5 hours, for customers and the admin) that the website
sends with each request. The admin's password is `ADMIN_PASSWORD_HASH`; customers' passwords are in
`users`. 4 wrong passwords in a row lock an account for 5 minutes, on every device (`login_guards`
table); each visitor can also try at most 30 times per 15 minutes.

## Emails (in Albanian)

To the owner (`OWNER_EMAIL`):

- **New order**: sent when an order is placed (`POST /api/orders`).
- **Contact message**: sent when the contact form is used (`POST /api/messages`). Replying to the
  email writes to the customer. The message is saved first, so it is kept even if the email fails.

To the customer, about their order (`src/mail/templates/orderStatus.js`):

- **We received your order**: when they place it.
- **Every status change**: each time the admin sets a new status (confirmed, being prepared, out for
  delivery, delivered, cancelled), and when the customer cancels it themselves. Setting the same
  status again sends nothing. The email shows the order's progress, the pieces, the total and a
  link to the order on the website. Replies go to `OWNER_EMAIL`. The admin sees "customer emailed"
  (or that the email failed) after changing a status.

## Delivery prices

The customer picks Kosovo or Albania at checkout. The server sets the delivery price from that
choice (Kosovo €3, Albania €6) and adds it to the total; a price sent by the browser is ignored.
Any other country is refused. To change a price, edit both `src/config/delivery.js` here and
`frontend/src/lib/delivery.js`, which shows the price on the website.

## Newsletter emails

Admin → Newsletter → **Write an email**: a subject, a message (an empty line starts a new paragraph)
and an optional button (a page like `/collections/sale` or a full link). The admin sees a live
preview, can send a test (to `OWNER_EMAIL` or any address, subject starts with "[Provë]"), save a
draft, or send it to every subscriber.

- **Who gets it:** subscribers, customers (everyone with an account, subscribed or not), everyone
  (both, each person once), or chosen emails. Anyone who unsubscribed (`email_optouts`) is left out
  of every group until they sign up for the newsletter again. The footer says why each person got it
  (subscribed / has an account / from Trisori).
- Each person gets their own email (nobody sees the others), one at a time with a pause
  (`NEWSLETTER_PAUSE_MS`), sent by the server in the background. The Newsletter page shows the progress.
- Every email has its own unsubscribe link (`newsletter_deliveries.token`) to `/unsubscribe?token=…` on the website (the visitor confirms
  with a button, so link scanners can't unsubscribe people) and Gmail's one-click unsubscribe header.
  The page works during maintenance mode too.
- **Stop** halts it; **Send the rest** sends to whoever hasn't got it yet and retries the failed ones.
  After 5 failures in a row (e.g. Gmail's daily limit, about 500 emails) it stops by itself.
- Drafts and stopped emails can be edited (the changes reach only those who haven't got it yet).
  An email that went to everyone can't be changed; **Use again** makes an editable copy. Any email
  that isn't sending can be deleted from the list (emails already sent stay in inboxes).
- If the server restarts while sending, it carries on where it stopped.

Routes (admin): `GET /api/admin/newsletter/emails/audience` (how many in each group), `GET/POST /api/admin/newsletter/emails` (POST with `draft: true` saves a draft),
`PUT`/`DELETE /api/admin/newsletter/emails/:id`, `POST …/:id/send` (a draft), `…/:id/stop`,
`…/:id/resume`, `GET …/:id/failed`, `POST /api/admin/newsletter/emails/preview`, `…/test`.

## Coupons

Saved in MySQL (`coupons` table, with `coupon_uses` and `coupon_sends`). The admin manages them in Admin → Coupons.

- `POST /api/admin/login`: the admin password → a token for 5 hours (same lock: 4 wrong passwords → 5 minutes).
  The website gets it when the admin signs in.
- `GET/POST /api/admin/coupons`, `PATCH/DELETE /api/admin/coupons/:id`: list, create, change, delete
  (admin token needed). An empty code gets a random one like `TR-7K3P9Q`.
- `POST /api/admin/coupons/:id/send`: emails the code to customers (one email each, Albanian or English).
  A personal code can only be sent to its own customers.
- `POST /api/coupons/check`: checkout checks a code for the signed-in customer's email and order amount
  (30 tries per 15 minutes per visitor).
- `POST /api/orders` checks the code again and records which customer used it on which order, so a
  once-per-customer code can't be used twice.

## Layout

```
src/
  server.js           connects to MySQL (creating the tables), then starts the server; shuts down cleanly
  app.js              Express: security headers, CORS, JSON bodies, routes
  config/env.js       reads and checks the settings
  config/db.js        the MySQL connection pool, queries and transactions
  db/schema.sql       the tables
  routes/health.js    GET /api/health
  routes/auth.js       sign up, sign in, profile
  routes/products.js   products
  routes/media.js      photo and video uploads (stored in MySQL in 1 MB pieces)
  routes/orders.js     orders, stock, the new order email and the customer's status emails
  routes/messages.js   contact messages and their email
  routes/newsletter.js newsletter sign-ups, unsubscribing, writing and sending newsletter emails
  mail/newsletterSender.js  sends newsletter emails in the background
  routes/settings.js   maintenance mode, the customer list
  routes/coupons.js    POST /api/coupons/check: a promo code at checkout
  routes/admin.js      admin sign-in and coupons (create, change, email)
  models/              reading and writing each table: Product, Order, User, Message, Subscriber, Setting, Coupon
  auth/                passwords (scrypt) and sign-in tokens
  mail/mailer.js      sends email (SMTP) or saves a preview
  mail/templates/     the emails' content
  middleware/errors.js  404s and error responses as JSON
scripts/hash-password.js  makes ADMIN_PASSWORD_HASH (npm run hash-password)
```

## Hosting on cPanel (e.g. Verpex)

The website and the API share one domain: the website's files in `public_html`, the API as a
Node.js app at `yourdomain.com/api` (its routes already start with `/api`; `src/app.js` also accepts
requests with `/api` taken off). `app.cjs` is the startup file (it loads `src/server.js`).

1. **Database:** cPanel → MySQL Database Wizard: a database, a user with ALL PRIVILEGES. Then
   MAMP's phpMyAdmin → `trisori_web` → Export (SQL), and cPanel's phpMyAdmin → the new database →
   Import that file.
2. **Files:** in the main folder run `./deploy.sh https://yourdomain.com`. Extract
   `deploy/WEBSITE - extract in public_html.zip` in `public_html` (it includes `.htaccess`).
3. **API:** extract `deploy/BACKEND - extract in trisori-backend.zip` in a folder outside
   `public_html` called `trisori-backend` (it has no `node_modules` or `.env`). cPanel → Setup Node.js App → Create: Node 22 or newer,
   Production, application root `trisori-backend`, URL `yourdomain.com` + `api`, startup file
   `app.cjs`. Run NPM Install. Create `.env` there (DB_ settings from step 1, `DB_HOST=localhost`,
   no `DB_SOCKET`, `CLIENT_ORIGIN`, `SITE_URL` and `ADMIN_ORDERS_URL` with `https://yourdomain.com`,
   the email and admin settings), then Restart.
4. Open `https://yourdomain.com/api/health`: `{"status":"ok","database":"connected"}`.

If the host blocks Gmail's SMTP, send through an email account made in cPanel (Email Accounts;
`SMTP_HOST=mail.yourdomain.com`, port 465, that address and its password; `MAIL_FROM` the same address).
