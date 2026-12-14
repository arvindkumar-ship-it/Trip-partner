# Tourism website and control panel

A public website (home, tours, offers, contact) and a control panel where the team adds tours, uploads photos from their phones, and runs offers. Every change is live on the website the moment it is saved.

## Stack

- **Next.js 15 (App Router) + TypeScript**: one app for the website, the control panel and the API. Public pages are rendered on the server on every request, so they are SEO-friendly and always current.
- **SQLite (Node's built-in `node:sqlite`)**: one database file, no separate database server and no native package to compile, so `npm install` works the same on Windows, macOS and Linux. Node prints a one-line "SQLite is an experimental feature" notice at start; it is harmless. The schema is in `src/lib/db.ts`, and moving to Postgres later only touches `src/lib/content.ts`.
- **Photos**: phones shrink photos to at most 2400 px before uploading (fast on mobile data). The server checks each file is a real image, applies the camera's rotation and saves three WebP sizes (480, 960 and 1600 px). The website serves the right size for each screen.
- **Sign-in**: email and password (scrypt hashes), an httpOnly session cookie, 30-day sessions, and a pause on sign-in after 5 wrong passwords.

## Run it locally

Needs Node.js 22.13 or newer (22 LTS or 24 LTS).

```bash
npm install
cp .env.example .env.local     # on Windows: copy .env.example .env.local
# set ADMIN_EMAIL and ADMIN_PASSWORD in .env.local
npm run dev
```

- Website: http://localhost:3000
- Control panel: http://localhost:3000/admin (or "Team sign-in" in the footer)

On first start the app creates the database in `data/`, the owner account from `.env.local`, and four sample tours and three offers (one of them already ended, to show how ended offers work). The sample content has no photos, so the cards show a neutral "photo coming soon" panel. Set `SEED_SAMPLE_CONTENT=0` before first start to begin empty.

If `ADMIN_PASSWORD` is empty, a password is generated, printed in the terminal once, and saved in `data/FIRST-LOGIN.txt`.

## What the team can do

| Task | Where |
| --- | --- |
| Add a tour with name, places, days, price, summary, description, photos and departure dates | Tours → Add a tour |
| Upload many photos at once from the phone gallery or camera, see progress, retry failed ones | Tour editor → Photos |
| Choose the cover photo, reorder (menu on phones, drag on computers), replace, caption or remove a photo | ⋯ on each photo |
| Hide a tour while it is being prepared, or feature it on the home page | Tour editor → On the website |
| Delete a tour (restorable for 30 days, with Undo) | Tour editor → Delete this tour |
| Create an offer, set its dates, link it to one tour or all tours, preview it | Offers → Add an offer |
| Offers appear on their first day and hide themselves after their last day | Automatic |
| Clear all ended offers in one go (with Undo) | Offers → Ended |
| See enquiries from the website, call or WhatsApp back, mark them handled | Enquiries |
| Change company name, tagline, intro, phone, WhatsApp, email, address, hours | Settings |
| Add or remove team members, change password | Settings |

Safety nets: unsaved-changes warning before leaving an editor, confirmation before anything is deleted, Undo after deleting, 30-day "Recently deleted" lists, and plain-language messages that say what went wrong and whether anything was saved.

## Deploying

The app is one Node process plus one folder of data (`DATA_DIR`) holding `site.db` and `uploads/`. **That folder must be on a persistent disk**, or the database and photos are lost when the server restarts.

```bash
npm ci
npm run build
npm start            # listens on port 3000; set PORT to change it
```

Works on a VPS or EC2 (behind Nginx or Caddy for HTTPS), Railway (attach a volume and point `DATA_DIR` at it) or Render (paid plan with a persistent disk). Free tiers that wipe the disk on restart are not suitable.

Environment variables are listed in `.env.example`. In production, serve the site over HTTPS: the sign-in cookie is marked `Secure`. To test a production build on plain HTTP (for example on a LAN), set `ALLOW_HTTP_COOKIES=1`.

**Backups**: copy `DATA_DIR` daily (for example with a cron job to S3). For a live copy of the database, use `sqlite3 data/site.db ".backup backup.db"`.

## Project layout

```
src/app/(site)/          public pages: home, tours, tour page, offers, contact
src/app/admin/           sign-in and the control panel pages
src/app/api/             JSON API used by the control panel and the enquiry form
src/app/media/[file]     serves uploaded photos (cached for a year; names never repeat)
src/components/site/     website components (cards, gallery, enquiry form)
src/components/admin/    control panel components (editors, photo manager, toasts, dialogs)
src/lib/                 database, content queries and validation, auth, images, dates
src/app/globals.css      design tokens and shared controls
src/app/site.css         website styles
src/app/admin.css        control panel styles
```

## Before handing over to the client

- Replace the placeholder company name and contact details in Settings (they are stored in the database, not in code).
- Replace the mark in `src/components/site/BrandMark.tsx` and `src/app/icon.svg` with the client's logo.
- Delete the sample tours and offers, or start with `SEED_SAMPLE_CONTENT=0`.
