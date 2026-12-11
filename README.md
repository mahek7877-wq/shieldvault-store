# ShieldVault Store

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fmahek7877-wq%2Fshieldvault-store&project-name=shieldvault-store&repository-name=shieldvault-store)

An international e-commerce storefront for genuine antivirus licenses, built with React, Tailwind CSS and lucide-react icons.

> Demo project: payments are simulated and no money is charged. Prices, exchange rates and tax rates are sample values that you set in the Admin Panel.

## Features

- **Storefront:** six sample antivirus products (Quick Heal, Kaspersky, Bitdefender, Norton, McAfee, ESET), filter tabs, live search and stock badges.
- **12 languages, each with its country flag:** English, हिन्दी, मराठी, العربية (right-to-left), 中文, Español, Français, Deutsch, 日本語, Русский, Português, Bahasa Indonesia.
- **USD pricing with a currency converter:** an approximate price beside every product in EUR, GBP, INR, AED, CNY, JPY, RUB, BRL or IDR.
- **Country-aware checkout:** states, provinces or prefectures, postal-code format, phone dialling code and tax rate change with the billing country (US, IN, AE, CN, ES, FR, DE, JP, RU, BR, ID, GB).
- **Corporate bulk offer:** 15% off for companies and offices, shown beside the delivery card.
  - The discount applies at checkout when "Company / office order" is ticked and the quantity reaches the minimum (5 licenses by default).
  - A "Get a bulk quote" form for larger orders.
  - The discount % and minimum quantity are set in Admin → Rates & Offers.
- **Payment screen:** UPI and Net Banking for India, card everywhere. All of it is simulated.
- **Order confirmation:** a downloadable receipt.
- **Admin Panel:** a separate page, like a subdomain (demo PIN `1234`).
  - It opens at `/admin`, at `#admin`, or on an `admin.` subdomain.
  - Its sections:
    - add, edit and delete products, with image URL or upload;
    - mark products in stock or out of stock;
    - view orders and export them to CSV;
    - corporate quote requests;
    - exchange rates, the tax rate for each country, and the corporate offer.
- **Responsive:** phone, tablet and desktop.
- **Storage:** all data is kept in the browser's `localStorage`.

## Run locally

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
```

## Deploy on Vercel

1. Open [vercel.com/new](https://vercel.com/new) and import `mahek7877-wq/shieldvault-store`.
2. Vercel detects **Vite**. Keep the defaults:
   - Build command: `npm run build`
   - Output directory: `dist`
3. Click **Deploy**. Every later push to `main` redeploys automatically.

## Admin page and subdomain

| URL | Opens |
|---|---|
| `yourstore.com` | Storefront |
| `yourstore.com/admin` | Admin dashboard (same domain; works right away) |
| `admin.yourstore.com` | Admin dashboard (add this domain to the same Vercel project) |

A real `admin.` subdomain is a different origin, so it has its own browser storage. Connect Supabase (see `PRODUCTION:` comments) before you use the subdomain, so that the admin sees the store's orders and quotes. Until then, use `/admin`.

## Single-file version

`standalone/index.html` is a self-contained build with React, icons and CSS inlined. Open it directly in a browser or host it anywhere.

## Project structure

```
src/ShieldVaultStore.jsx   the whole app (one React component file)
src/main.jsx               entry point
src/index.css              Tailwind directives + small animations
standalone/index.html      prebuilt single-file version
```

## Going to production

Search for `PRODUCTION:` in `src/ShieldVaultStore.jsx`. Those comments mark where to plug in:

- **Supabase:** tables for products, orders, FX rates and tax rates, protected by Row Level Security. Replaces `localStorage`.
- **Razorpay Checkout:**
  - your server creates the order;
  - the browser opens `new Razorpay({...})`;
  - the server verifies the signature;
  - international (USD) payments must be enabled on the Razorpay account.
- **Admin login:** replace the hard-coded PIN with Supabase Auth.
- **Exchange rates:** load live FX rates from your server.

Brand names belong to their respective owners.
