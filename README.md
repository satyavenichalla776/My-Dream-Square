# My Dream Square

A real estate website for open plots and villas in Hyderabad, built as a learning project.

**Live site:** https://my-dream-square-frontend.vercel.app

> **Demo project:** the properties, prices and approvals on the site are sample data.

## What it does

**For buyers and sellers**
- Browse properties, filter by location, budget and type, and see an interactive layout plan.
- Book a free site visit.
- Get a property brochure (PDF) through a secure link that expires after 10 minutes.
- Submit a property to sell.
- Chat on WhatsApp.

**For the admin**
- Password-protected admin page.
- Add, edit and delete properties, with photo and brochure uploads.
- See all leads (site visits, brochure requests, sellers) with a one-tap Call button.
- Get an email alert for every new lead.

## Tech stack (all free tiers)

| Part | Tool |
|---|---|
| Frontend | HTML, CSS, vanilla JavaScript, hosted on **Vercel** |
| Backend | **Node.js** + **Express**, hosted on **Render** |
| Database and files | **Supabase** (PostgreSQL + Storage) |
| Spam protection | **Cloudflare Turnstile** |
| Email alerts | **Resend** |

## Security

- Admin password stored as a **bcrypt** hash; login uses a **JWT** in an httpOnly, secure cookie.
- Login is rate-limited (5 tries per 15 minutes); lead forms are limited to 5 per hour.
- **Row Level Security** in Supabase: the leads table cannot be read publicly.
- Brochures are in a **private** bucket and shared only through short-lived signed URLs.
- CORS allows only the website's own address; security headers are added on Vercel and Express.
- All secret keys live in environment variables, never in the code.
- A Privacy Policy page follows India's DPDP Act, 2023.

## Project structure

```
my-dream-square/
├── frontend/          Website (Vercel)
│   ├── index.html     Home page
│   ├── script.js      Listings, filters, forms
│   ├── style.css      Design
│   ├── admin.html     Admin page
│   ├── admin.js       Admin logic
│   ├── privacy.html   Privacy Policy
│   └── vercel.json    Sends /api calls to Render, adds security headers
└── backend/           Server (Render)
    ├── server.js      All API routes
    ├── make-hash.js   Creates the admin password hash
    └── package.json   Dependencies
```

## Run it on your computer

1. Install **Node.js** (version 22 or newer).
2. In the `backend` folder, run `npm install`.
3. Create `backend/.env` with these names (use your own values):

```
SUPABASE_URL=
SUPABASE_SECRET_KEY=
PORT=3000
ADMIN_PASSWORD_HASH=
JWT_SECRET=
TURNSTILE_SITE_KEY=
TURNSTILE_SECRET=
RESEND_API_KEY=
ADMIN_EMAIL=
```

4. Run `node server.js` and open http://localhost:3000

## Author

Built by **Satyaveni** as a step-by-step learning project (8 weeks), from a static page to a live, secure full-stack website.
