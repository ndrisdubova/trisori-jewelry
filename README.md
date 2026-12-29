# Trisori Jewelry

```
trisori-web/
  frontend/    the WEBSITE (React + Vite): what customers and the admin see in the browser
  backend/     the SERVER (Node.js + Express + MySQL): saves everything, sends the emails
  deploy.sh    makes the two upload files for cPanel
  vercel.json  tells Vercel to build the website from frontend/
```

The two folders are separate projects, each with its own `package.json`, `node_modules` and README:
[frontend/README.md](frontend/README.md) and [backend/README.md](backend/README.md).

## Work on it (this Mac)

Start MAMP (the database), then in two Terminal windows:

```sh
cd ~/Desktop/trisori-web/backend && npm run dev     # the server, http://localhost:4000
cd ~/Desktop/trisori-web/frontend && npm run dev    # the website, http://localhost:5173
```

## Publish on cPanel

```sh
cd ~/Desktop/trisori-web
./deploy.sh https://yourdomain.com
```

It makes a `deploy/` folder with two files whose names say where they go:

| File | Where it goes in cPanel File Manager | Then |
| ---- | ------------------------------------ | ---- |
| `WEBSITE - extract in public_html.zip` | `public_html` | nothing |
| `BACKEND - extract in trisori-backend.zip` | `trisori-backend` (outside `public_html`) | Setup Node.js App → Restart (Run NPM Install first if packages changed) |

Upload only the one whose folder you changed: `frontend/` → the website zip, `backend/` → the backend zip.
The backend zip never contains `.env` (the server keeps its own) or `node_modules`.
Products, orders, coupons and newsletters live in the database: changing them in the admin needs no upload.

The first setup (database, Node.js app, the server's `.env`) is in [backend/README.md](backend/README.md#hosting-on-cpanel-eg-verpex).
