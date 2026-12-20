# Trisori API

Express and MongoDB (through Mongoose). The website in the folder above calls it at `/api`.

## Run it locally

You need Node 22 or later and MongoDB running on this computer
(`brew services start mongodb-community`).

```sh
cd backend
cp .env.example .env   # once; then adjust if needed
npm install
npm run dev            # restarts when a file in src/ changes
```

The API listens on http://localhost:4000. Check it at http://localhost:4000/api/health:
`{"status":"ok","database":"connected"}` means the server and the database are both working.

## Settings (`.env`)

| Name            | What it is                                                     |
| --------------- | -------------------------------------------------------------- |
| `PORT`          | Port the API listens on (default 4000).                        |
| `MONGODB_URI`   | MongoDB connection string. Locally `mongodb://127.0.0.1:27017/trisori`. |
| `CLIENT_ORIGIN` | The website's address, allowed to call the API. Commas for several. |
| `OWNER_EMAIL`   | Who receives the store's emails (new orders, contact messages). |
| `MAIL_FROM`     | Sender shown on the emails.                                     |
| `SMTP_*`        | The account that sends them (Gmail: smtp.gmail.com, 465, an app password). Empty `SMTP_HOST`: emails are saved in `mail-previews/` instead of sent. |
| `ADMIN_ORDERS_URL` | Link in the emails to the admin.                             |
| `STORE_TIMEZONE`   | Time zone for dates in the emails (default Europe/Tirane).   |
| `ADMIN_PASSWORD_HASH` | The admin password, as a hash: run `npm run hash-password`, type the password, paste the line. Needed for coupons. |
| `ADMIN_TOKEN_SECRET`  | Long random value that signs everyone's sign-in (5 hours). Without it, the admin is signed out of the server at each restart. |
| `SITE_URL`         | The website's address, for links in emails to customers (default: the first `CLIENT_ORIGIN`). |

`.env` holds secrets (the email password, the admin password's hash) and is never committed.
When you change the admin password on the website, make a new `ADMIN_PASSWORD_HASH` too.

## What is saved (MongoDB, database `trisori`)

| Collection | What | Routes |
| ---------- | ---- | ------ |
| `products` | the shop's pieces | `GET /api/products`; admin: `POST /api/admin/products`, `PUT`/`DELETE /api/admin/products/:id`, `POST /api/admin/products/init`, `POST /api/admin/products/reset` |
| `media.files`, `media.chunks` | uploaded photos and videos (GridFS) | admin: `POST /api/admin/media`; `GET /api/media/:id` |
| `orders` | orders (prices and stock checked here) | customer: `POST /api/orders`, `GET /api/orders/mine`, `POST /api/orders/:id/cancel`; admin: `GET /api/admin/orders`, `PATCH /api/admin/orders/:id` |
| `users` | customer accounts (scrypt passwords) and the admin's profile | `POST /api/auth/signup`, `POST /api/auth/login`, `GET`/`PATCH /api/auth/me`; admin: `GET /api/admin/customers` |
| `messages` | contact-form messages | `POST /api/messages`; admin: `GET /api/admin/messages`, `PATCH`/`DELETE /api/admin/messages/:id`, `POST /api/admin/messages/read-all` |
| `subscribers` | newsletter sign-ups | `POST /api/newsletter`; admin: `GET /api/admin/newsletter`, `DELETE /api/admin/newsletter/:email` |
| `coupons` | promo codes | see Coupons below |
| `settings` | maintenance mode, whether the product list is set up | `GET /api/settings`; admin: `PATCH /api/admin/settings` |

`POST /api/admin/import` copies what a browser saved before the database (Admin → Settings → Database).

**Signing in:** `/api/auth/login` gives a token (valid 5 hours, for customers and the admin) that the website
sends with each request. The admin's password is `ADMIN_PASSWORD_HASH`; customers' passwords are in
`users`. 4 wrong passwords in a row lock an account for 5 minutes, on every device (`loginguards`
collection); each visitor can also try at most 30 times per 15 minutes.

## Emails (in Albanian, to the owner)

- **New order**: sent when an order is placed (`POST /api/orders`).
- **Contact message**: sent when the contact form is used (`POST /api/messages`). Replying to the
  email writes to the customer. The message is saved first, so it is kept even if the email fails.

## Coupons

Saved in MongoDB (`coupons` collection). The admin manages them in Admin → Coupons.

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
  server.js           connects to MongoDB, then starts the server; shuts down cleanly
  app.js              Express: security headers, CORS, JSON bodies, routes
  config/env.js       reads and checks the settings
  config/db.js        the MongoDB connection
  routes/health.js    GET /api/health
  routes/auth.js       sign up, sign in, profile
  routes/products.js   products
  routes/media.js      photo and video uploads (GridFS)
  routes/orders.js     orders, stock, the new order email
  routes/messages.js   contact messages and their email
  routes/newsletter.js newsletter sign-ups
  routes/settings.js   maintenance mode, the customer list
  routes/import.js     copying a browser's old data into the database
  routes/coupons.js    POST /api/coupons/check: a promo code at checkout
  routes/admin.js      admin sign-in and coupons (create, change, email)
  models/              the collections: Product, Order, User, Message, Subscriber, Setting, Coupon
  auth/                passwords (scrypt) and sign-in tokens
  mail/mailer.js      sends email (SMTP) or saves a preview
  mail/templates/     the emails' content
  middleware/errors.js  404s and error responses as JSON
scripts/hash-password.js  makes ADMIN_PASSWORD_HASH (npm run hash-password)
```
