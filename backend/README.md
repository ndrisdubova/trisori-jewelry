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
| `ADMIN_TOKEN_SECRET`  | Long random value that signs the admin's sign-in (8 hours). Without it, the admin is signed out of the server at each restart. |
| `SITE_URL`         | The website's address, for links in emails to customers (default: the first `CLIENT_ORIGIN`). |

`.env` holds secrets (the email password, the admin password's hash) and is never committed.
When you change the admin password on the website, make a new `ADMIN_PASSWORD_HASH` too.

## Emails (in Albanian, to the owner)

- **New order**: `POST /api/orders/notify`, sent by the website right after an order is placed.
- **Contact message**: `POST /api/messages`, sent by the contact form. Replying to the email
  writes to the customer.

Both check what they receive, and each visitor can send at most 5 every 15 minutes.

## Coupons

Saved in MongoDB (`coupons` collection). The admin manages them in Admin → Coupons.

- `POST /api/admin/login`: the admin password → a token for 8 hours (5 wrong tries per 15 minutes).
  The website gets it when the admin signs in.
- `GET/POST /api/admin/coupons`, `PATCH/DELETE /api/admin/coupons/:id`: list, create, change, delete
  (admin token needed). An empty code gets a random one like `TR-7K3P9Q`.
- `POST /api/admin/coupons/:id/send`: emails the code to customers (one email each, Albanian or English).
  A personal code can only be sent to its own customers.
- `POST /api/coupons/check`: checkout checks a code for the signed-in customer's email and order amount
  (30 tries per 15 minutes per visitor).
- `POST /api/orders/notify` records which customer used which code on which order, so a
  once-per-customer code can't be used twice.

## Layout

```
src/
  server.js           connects to MongoDB, then starts the server; shuts down cleanly
  app.js              Express: security headers, CORS, JSON bodies, routes
  config/env.js       reads and checks the settings
  config/db.js        the MongoDB connection
  routes/health.js    GET /api/health
  routes/orders.js    POST /api/orders/notify: new order email
  routes/messages.js  POST /api/messages: contact message email
  routes/coupons.js   POST /api/coupons/check: a promo code at checkout
  routes/admin.js     admin sign-in and coupons (create, change, email)
  models/Coupon.js    a coupon and its rules
  auth/               admin password check and sign-in tokens
  mail/mailer.js      sends email (SMTP) or saves a preview
  mail/templates/     the emails' content
  middleware/errors.js  404s and error responses as JSON
scripts/hash-password.js  makes ADMIN_PASSWORD_HASH (npm run hash-password)
```
