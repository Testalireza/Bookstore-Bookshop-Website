# 📚 Kokobook — English Novel Bookstore · فروشگاه رمان‌های انگلیسی کوکوبوک

> **Live demo → [testalireza.github.io/Bookstore-Bookshop-Website](https://testalireza.github.io/Bookstore-Bookshop-Website/)**

![HTML5](https://img.shields.io/badge/HTML5-static-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-RTL%20%2B%20LTR-1572B6?logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-vanilla%20%C2%B7%20no%20build%20step-F7DF1E?logo=javascript&logoColor=black)
![Books](https://img.shields.io/badge/Catalog-1498%20novels-1c61e7)
![Languages](https://img.shields.io/badge/UI-فارسی%20%7C%20English-e11d48)
![Deploy](https://img.shields.io/badge/Deployed-GitHub%20Pages-0f9d58?logo=github)

Kokobook is a **zero-build, multi-page bookstore front-end** for 1,498 in-stock authentic English novels with real
publisher covers, a WordPress-style CMS/CRM admin panel, a full shopping cart & checkout flow, a journal
(blog), and a **bilingual فارسی / English interface** with live RTL ↔ LTR switching — all running from
plain static files on GitHub Pages.

<p align="center"><img src="assets/logo.webp" alt="Kokobook logo" width="96"></p>

### 📸 Screenshots

| Home — فارسی (RTL) | Home — English (LTR) |
|---|---|
| ![Home page in Persian](docs/home-fa.png) | ![Home page in English](docs/home-en.png) |
| **Product page — English** | **Admin dashboard — English** |
| ![Product page in English](docs/product-en.png) | ![Admin dashboard in English](docs/admin-en.png) |

---

## ✨ Highlights

| | Feature |
|---|---|
| 🛍️ | **1,498 in-stock real English novels** (the full live in-stock catalog of zabanmehrpub.com's English-novels category) (Fantasy, Romance, Mystery & Thriller, Sci-Fi, Classics, Historical, Adventure, Drama, BookTok Trending…) with prices in Toman, discounts, ratings, language level, binding, pages and SKU. |
| 🖼️ | **Fast, crisp covers** — every one of the 1,504 catalog books has its own lightweight **240 × 360 px WebP** thumbnail (`assets/covers/000.webp … 999.webp` + `1000.webp … 1503.webp`, quality 74, **~12 KB average**, ~20 MB for all covers) rendered from the 1024 px source art. Covers are lazy-loaded (`loading="lazy" decoding="async"`, explicit `width`/`height` = no layout shift); only the first above-the-fold row and the product main cover load eagerly with `fetchpriority="high"`. No multi-megabyte sprite sheets are downloaded any more. |
| 🌐 | **Bilingual FA / EN switcher** (`فا | EN` pill in the header of every page, plus inside the admin panel). One click flips `<html lang dir>`, the whole UI, digits & currency (`۱٬۲۵۰٬۰۰۰ تومان` ⇄ `1,250,000 Toman`), the slider direction and the LTR/RTL layout. The choice is remembered in `localStorage` (`kb_lang`). |
| 🔎 | **Shop** with genre filters & chips, search, 6 sort modes, 40 pages of 20 books, smart pagination (`First / Prev / … / Last`, jump-to-page) and shareable URLs (`shop.html?cat=fantasy&page=2`). |
| 🏷️ | **Live Zabanmehr sorting** — every sort mode follows the *exact* live order of [zabanmehrpub.com](https://zabanmehrpub.com/product-category/english-novels/) for the English-novels category (`assets/zm-ranks.js`: `popularity` → پرفروش‌ترین, `rating` → محبوب‌ترین, `price` asc → ارزان‌ترین, `price` desc → گران‌ترین, `date` → جدیدترین). Out-of-stock (ناموجود) books are excluded from all listings, and ratings/review counts are the real Zabanmehr values (unrated books show «بدون امتیاز»). |
| 📖 | **Product page** — sticky cover, discount badge, price box, size & spiral-binding options, quantity picker, live line total, stock status, full spec table and related novels. |
| 🛒 | **Cart, wishlist & checkout** — quantity stepper, free-shipping progress bar (free over 1,500,000 Toman), discount savings, three payment methods (SnappPay instalments / online gateway / card-to-card), form validation, order confirmation with tracking code (`KB-14001` …). |
| 🔐 | **Unified Login / Register** — one page, tabbed, shared between customers and the admin. |
| 🧰 | **Admin panel (CMS + CRM)** — dashboard KPIs & charts, novel CRUD, order pipeline (status + tracking code + detail modal), customer club with notes & tags, hero-slider manager, blog manager, JSON backup export/import and credential settings. Admin credentials are stored as **SHA-256 hashes** (default `admin` / `admin`). |
| 🧹 | **No demo clutter** — no fake orders, no "demo mode" banners; everything you see is stored in your own browser. |

---

## 🗂️ Multi-page structure

| Page | File | What it does |
|---|---|---|
| Home | `index.html` | Hero slider, trust bar, genre cards, bestsellers, editor's picks, new arrivals, box-set packs, journal preview |
| Shop | `shop.html` | Catalog with filters, search, sort, pagination (`?cat=&q=&sort=&page=`) |
| Product | `product.html?id=<novelId>` | Book detail, options, live total, specs, related titles |
| Cart | `cart.html` (`?tab=wishlist`) | Cart + wishlist + checkout form + order confirmation |
| Journal | `blog.html` (`?post=<id>`) | Article list & reader |
| Auth | `auth.html` (`?tab=register`) | Customer sign-in / register / my account (orders list) |
| Admin | `admin.html` | CMS & CRM panel (dashboard, novels, orders, customers, slider, blog, backup, settings) |

### Assets

```
assets/
├── app.js            core: catalog, cart, wishlist, orders, cart/wishlist badges, routing, i18n engine
├── views.js          storefront views (home, shop, product, cart, blog, auth)
├── views-admin.js    admin panel views (dashboard, CMS, CRM, slider, blog, backup, settings)
├── i18n-en.js        English UI dictionary (≈550 strings) + regex rules for composed strings
├── novels-data.js    the 1,504-novel catalog (1,498 in stock + 6 out-of-stock kept), genres, banners and journal posts (live ratings/stock)
├── zm-ranks.js       live zabanmehrpub.com rank arrays for all 5 sort modes (in-stock only, ~32 KB)
├── covers/           per-book lazy-loaded cover thumbnails, 000.webp … 799.webp (240 × 360 WebP q74, ~12 KB avg)
├── hero-*.webp       slider artwork (1493 × 640 WebP q92, ~72 KB each, served as eager/lazy <img>)
├── logo.webp         128 × 128 transparent logo (~7.5 KB) used in the UI; logo.png is a 64 × 64 favicon (~5.4 KB)
├── style.css         RTL-first design + `html[dir="ltr"]` layout overrides
└── fonts/            Vazirmatn (woff 400–900, self-hosted)
docs/                 screenshots used in this README
```

---

## 🌐 How the bilingual UI works

1. **`kb_lang`** in `localStorage` holds `'fa'` (default) or `'en'`.
2. The header pill `فا | EN` calls `KB.toggleLang()` → `KB.setLang('en' | 'fa')`, which
   * writes `kb_lang`,
   * sets `<html lang="en" dir="ltr">` (or `fa` / `rtl`),
   * re-renders the current view in the new direction **without losing your place** (scroll position and
     typed form fields are preserved, the admin panel keeps its active tab),
   * translates page titles too.
3. Strings built in code switch inline (`KB.t('فارسی', 'English')`); strings rendered from the views are
   translated by the tiny DOM pass in `app.js`: every text node / `placeholder` / `title` / `aria-label`
   / `alt` is looked up in `KB_I18N_EN` (plus 21 regex rules such as `صفحهٔ <b>۱</b> از <b>۴۰</b>` ⇄
   `Page 1 of 40`). A `MutationObserver` keeps dynamically rendered parts (toasts, admin tables, modals)
   in sync.
4. Numbers follow the language: `KB.faDigits()`, `KB.num()` and `KB.price()` emit Persian digits + `تومان`
   in FA mode and Latin digits + `Toman` in EN mode; dates use `fa-IR` / `en-US` `Intl` formatters.
5. Persian-only content (publisher synopses, journal articles written in Persian) is marked
   `lang="fa" dir="rtl"` so it stays readable in both modes.

---

## 🔐 A note on authentication (honest)

This site is **100% static** — there is no server. The login screen, the customer accounts and the admin
panel are a **client-side UI gate**:

* Admin credentials are stored in `localStorage` as SHA-256 hashes (`kb_admin_auth`, default `admin` / `admin`).
* Orders, catalog edits, slider & blog changes live in the visitor's own `localStorage`.
* Anyone who opens DevTools can bypass a client-side gate.

That is perfectly fine for a portfolio / demo storefront, but **for a production shop you must plug in a
backend** (sessions, hashed passwords on the server, an orders database, a payment gateway) and keep the
admin panel behind server-side authentication.

---

## 🚀 Run locally

No build step, no dependencies — just serve the folder:

```bash
# from the repository root
python3 -m http.server 8080
# then open http://localhost:8080/index.html
```

Admin panel: `http://localhost:8080/admin.html` → username **admin**, password **admin**
(change it from *Admin Settings*).

## 📦 Deploy to GitHub Pages

1. Push the contents of this folder to the `main` branch of a public repository.
2. **Settings → Pages → Build and deployment → Source: Deploy from a branch → `main` / `/ (root)`**.
3. The included `.nojekyll` file makes GitHub serve the files as-is.
4. Visit `https://<user>.github.io/<repo>/`.

---

## 🧾 Credits & license

* **Font:** [Vazirmatn](https://github.com/rastikerdar/vazirmatn) © Saber Rastikerdar — SIL Open Font
  License 1.1 (self-hosted `woff` files in `assets/fonts/`).
* **Book covers, titles & synopses:** publisher artwork and metadata of [Zabanmehr](https://zabanmehrpub.com/)
  used for demonstration purposes; all book rights belong to their respective publishers and authors.
* **Code & design:** hand-written HTML, CSS and vanilla JavaScript for this project.

---

## 🇮🇷 خلاصهٔ فارسی

**کوکوبوک** یک فروشگاه رمان‌های انگلیسی است که کاملاً با فایل‌های ساکن (HTML/CSS/JS) روی GitHub Pages
اجرا می‌شود — بدون سرور و بدون مرحلهٔ build.

**تازه در این نسخه:**

- 🖼️ **کیفیت کاورها ۲ برابر شد:** هر ۱۴۹۸ کاور از تصویر اصلی ۱۰۲۴ پیکسلی بازسازی و در سلول‌های
  **۳۰۰×۴۵۰** (به‌جای ۱۶۰×۲۴۰) داخل **۷ فایل WebP** با کیفیت ۸۵ و شبکهٔ ۱۲×۱۰۰۰ چیده شدند (۱۷۹۱ کاور
  در هر شیت)، بنابراین روی تبلت و نمایشگر رتینا کاملاً شارپ دیده می‌شوند.
- 🌐 **دو‌زبانهٔ فارسی ↔ English:** دکمهٔ `فا | EN` در هدر همهٔ صفحه‌ها (و داخل پنل مدیریت)؛ با یک کلیک
  جهت صفحه، متن‌ها، اعداد و واحد پول (`۱٬۲۵۰٬۰۰۰ تومان` ⇄ `1,250,000 Toman`)، اسلایدر و چیدمان
  چپ‌به‌راست عوض می‌شود. انتخاب زبان در `kb_lang` (localStorage) می‌ماند.
- 📘 **همین README** با راهنمای اجرا، ساختار صفحه‌ها و توضیح صادقانهٔ محدودیت ورود امن.

> ⚠️ **نکتهٔ امنیتی:** ورود کاربران و مدیر فقط در مرورگر (سمت کاربر) بررسی می‌شود و داده‌ها در
> `localStorage` همان مرورگر ذخیره می‌شوند. برای راه‌اندازی واقعی روی اینترنت، احراز هویت و پرداخت را
> حتماً سمت سرور پیاده کنید.

**اجرای محلی:** در پوشهٔ پروژه `python3 -m http.server 8080` را اجرا کنید و
`http://localhost:8080/index.html` را باز کنید. ورود پنل مدیریت: `admin` / `admin`.
