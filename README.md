# ShieldVault Store

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fmahek7877-wq%2Fshieldvault-store&project-name=shieldvault-store&repository-name=shieldvault-store)

An international e-commerce storefront for genuine antivirus licenses, built with React, Tailwind CSS and lucide-react icons.

> **Two modes.**
> - **Demo:** with no keys set, data stays in the browser and payments are simulated.
> - **Live:** add the Supabase and Razorpay keys (see [Go live](#go-live-supabase--razorpay)). Products, orders and quotes are then saved in Supabase, admins sign in with email + password, and Razorpay takes real payments.

## Features

- **Storefront:** six sample antivirus products (Quick Heal, Kaspersky, Bitdefender, Norton, McAfee, ESET), filter tabs, live search and stock badges.
- **12 languages, each with its country flag:** English, हिन्दी, मराठी, العربية (right-to-left), 中文, Español, Français, Deutsch, 日本語, Русский, Português, Bahasa Indonesia.
- **USD pricing with a currency converter:** an approximate price beside every product in EUR, GBP, INR, AED, CNY, JPY, RUB, BRL or IDR.
- **Country-aware checkout:** states, provinces or prefectures, postal-code format, phone dialling code and tax rate change with the billing country (US, IN, AE, CN, ES, FR, DE, JP, RU, BR, ID, GB).
- **Corporate bulk offer:** 15% off for companies and offices, shown beside the delivery card.
  - The discount applies at checkout when "Company / office order" is ticked and the quantity reaches the minimum (5 licenses by default).
  - A "Get a bulk quote" form for larger orders.
  - The discount % and minimum quantity are set in Admin → Rates & Offers.
- **International payment gateway (Razorpay):**
  - 🇮🇳 India pays in **INR** by UPI, RuPay / cards or net banking.
  - Other countries pay in their own currency (**USD, EUR, GBP, AED, CNY**, chosen in Admin) or in USD, by international cards with 3-D Secure, PayPal, or Apple Pay / Google Pay.
  - The server computes every price. A webhook confirms a payment even if the shopper closes the browser.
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
api/                       Vercel server functions (Razorpay create / verify / webhook)
supabase/schema.sql        database tables, security rules, sample data
src/index.css              Tailwind directives + small animations
standalone/index.html      prebuilt single-file version
```

## Go live (Supabase + Razorpay)

### 1. Supabase (database + admin login)
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste [`supabase/schema.sql`](supabase/schema.sql) and click **Run**. This creates the tables and security rules (RLS), and adds the sample products.
3. Open **Authentication → Users → Add user**. Enter your email and a strong password, and tick *Auto Confirm*.
4. Back in SQL Editor, make that user an admin:
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'you@example.com';
   ```
5. Open **Authentication → Sign In / Providers** and turn **off** "Allow new users to sign up".
6. Open **Project Settings → API** and copy the Project URL, the `anon` key and the `service_role` key.

### 2. Razorpay (payments)
1. Sign up at [razorpay.com](https://razorpay.com) and finish KYC. To sell abroad, ask Razorpay to activate **International Payments**, then turn on PayPal, Apple Pay and any extra currencies in the dashboard.
2. Open **Settings → API Keys** and generate **Test mode** keys first.
3. Open **Settings → Webhooks → Add**:
   - URL: `https://YOUR-DOMAIN/api/razorpay-webhook`
   - Events: `payment.captured` and `order.paid`
   - Secret: a long random string

### 3. Vercel environment variables
Open **Project → Settings → Environment Variables** and add these (see [`.env.example`](.env.example)):

| Name | Where from | Visible to browser? |
|---|---|---|
| `VITE_SUPABASE_URL` | Supabase Project URL | yes |
| `VITE_SUPABASE_ANON_KEY` | Supabase `anon` key | yes (safe: RLS protects data) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase `service_role` key | **no — server only** |
| `RAZORPAY_KEY_ID` | Razorpay Key ID | no |
| `RAZORPAY_KEY_SECRET` | Razorpay Key Secret | **no — server only** |
| `RAZORPAY_WEBHOOK_SECRET` | the webhook secret you chose | **no — server only** |

Then **Redeploy**. The store switches to live mode automatically. Test a purchase with Razorpay's test cards, then swap in your **Live** keys.

### How payment works
1. The browser sends the product, quantity, address and company details to `/api/create-order`.
2. The server reads the price, tax, corporate discount and exchange rate **from Supabase**, picks the currency (INR for India, otherwise the shopper's currency if you enabled it, else USD), and creates a Razorpay order. It also saves a `Pending` order.
3. Razorpay Checkout collects the payment. `/api/verify-payment` checks the signature with your Key Secret, confirms the payment with Razorpay, and marks the order `Paid`.
4. `/api/razorpay-webhook` does the same if the shopper closed the browser too early.

## Going to production

Search for `PRODUCTION:` in `src/ShieldVaultStore.jsx`. Those comments mark where to plug in:

- **Supabase:** tables for products, orders, FX rates and tax rates, protected by Row Level Security. Replaces `localStorage`.
- **Razorpay Checkout:**
  - your server creates the order;
  - the browser opens `new Razorpay({...})`;
  - the server verifies the signature;
  - international (USD) payments must be enabled on the Razorpay account.
- **Exchange rates:** load live FX rates from your server.

Brand names belong to their respective owners.
