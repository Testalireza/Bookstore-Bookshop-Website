# 📘 مستندات API کوکوبوک (kokobook-php)

نسخهٔ ۱ — همهٔ پاسخ‌ها UTF-8 JSON هستند و پرس‌وجوها با Prepared Statement انجام می‌شوند.

- **آدرس پایه:** `https://YOURDOMAIN/api/` (یا `https://YOURDOMAIN/kokobook/api/` اگر در زیرپوشه نصب شده)
- **قالب موفق:** `{"ok": true, "data": { ... }}`
- **قالب خطا:** `{"ok": false, "error": {"code": "کد_خطا", "message": "پیام فارسی", "fields": {"فیلد": "پیام"}}}` (فیلد `fields` فقط در خطاهای اعتبارسنجی/فیلدها)
- **کدهای وضعیت:** `200` موفق، `201` ساخته شد، `400` درخواست بد (action ناشناخته/JSON خراب)، `401` وارد نشده‌اید، `403` دسترسی ندارید یا مبدأ نامعتبر، `404` پیدا نشد، `405` متد HTTP مجاز نیست (سربرگ `Allow` دارد)، `409` تضاد (تکراری/موجودی ناکافی)، `413` بدنهٔ درخواست بزرگ‌تر از ۲ مگابایت، `422` خطای اعتبارسنجی، `429` تلاش زیاد (با `Retry-After`)، `500` خطای داخلی، `503` هنوز نصب نشده است.

## 🔑 ورود و نشست

- ورود با `POST api/auth.php?action=login` انجام می‌شود و سرور یک کوکی نشست **`KB_SESSION`** با مشخصات `HttpOnly; SameSite=Lax` (روی HTTPS با `Secure`) می‌فرستد. در مرورگر همین کوکی ورود را نگه می‌دارد.
- در `fetch`های فرانت‌اند از گزینهٔ `credentials: 'same-origin'` (برای CORS مجاز: `'include'`) استفاده کنید.
- `remember: true` در ورود/ثبت‌نام، نشست را ۳۰ روزه می‌کند.
- نقش‌ها: `user` (کاربر عادی) و `admin` (مدیر فروشگاه). همهٔ actionهای `api/admin.php` و متدهای POST/PUT/PATCH/DELETE `api/novels.php` و PATCH `api/orders.php` فقط با نشست مدیر کار می‌کنند (در غیر این صورت `401` یا `403`).
- همهٔ درخواست‌های تغییردهنده (POST/PUT/PATCH/DELETE) اگر سربرگ `Origin`/`Referer` دامنهٔ دیگری داشته باشند با `403 bad_origin` رد می‌شوند (محافظت CSRF). `Origin: null`، مبدأ بدون میزبان، یا `Sec-Fetch-Site: cross-site` هم رد می‌شود. کلاینت‌های سروربه‌سرور مثل curl که این سربرگ‌ها را ندارند مشکلی ندارند. اگر روی دامنهٔ دیگری فرانت‌اند دارید، آن را در `config.php → security.cors_origins` اضافه کنید.
- **PATCH روی هاست‌هایی که متد PATCH را محدود می‌کنند:** می‌توانید درخواست را با `POST` و سربرگ `X-HTTP-Method-Override: PATCH` بفرستید.
- ورودی‌ها: برای POST/PUT/PATCH بهتر است JSON با `Content-Type: application/json` بفرستید. فرم‌های معمولی (`application/x-www-form-urlencoded`) هم پذیرفته می‌شوند.
- `action` را می‌توان در query string (`?action=...`) یا در بدنهٔ JSON/فرم فرستاد.

### نمونهٔ سریع (curl)

```bash
BASE="https://YOURDOMAIN/api"

# ورود مدیر (کوکی در cookies.txt ذخیره می‌شود)
curl -c cookies.txt -H "Content-Type: application/json" \
  -d '{"identifier":"admin","password":"admin","remember":true}' "$BASE/auth.php?action=login"

# ثبت‌نام کاربر جدید
curl -c cookies_user.txt -H "Content-Type: application/json" \
  -d '{"name":"علی رضایی","identifier":"09121234567","password":"secret123","password_confirm":"secret123"}' \
  "$BASE/auth.php?action=register"

# ثبت سفارش (مهمان)
curl -H "Content-Type: application/json" \
  -d '{"customer_name":"علی رضایی","phone":"09121234567","city":"تهران","address":"خیابان آزادی، پلاک ۱۲، واحد ۳","payment_method":"پرداخت آنلاین","items":[{"novel_id":355857,"qty":1,"spiral":true}]}' \
  "$BASE/orders.php"

# فهرست سفارش‌ها برای مدیر
curl -b cookies.txt "$BASE/orders.php?scope=all&per_page=20"

# تغییر وضعیت سفارش و کد رهگیری
curl -b cookies.txt -X PATCH -H "Content-Type: application/json" \
  -d '{"status":"ارسال شده","tracking_code":"POST-123456"}' "$BASE/orders.php?id=1"
```

---

## ۱) `api/auth.php` — احراز هویت

| متد | action | ورودی‌ها | خروجی |
|---|---|---|---|
| GET/POST | `me` (پیش‌فرض GET) | — | `{authenticated, is_admin, user: {id, name, identifier, role, created_at} \| null}` |
| POST | `register` | `name` (۲..۱۰۰ کاراکتر)، `identifier` (موبایل ایرانی یا ایمیل؛ می‌توانید به‌جای آن `email`/`phone`/`who` بفرستید)، `password` (حداقل ۶، حداکثر ۷۲ کاراکتر)، `password_confirm` (اختیاری)، `remember` (اختیاری) | `201` + `{authenticated:true, user, message}` |
| POST | `login` | `identifier` (یا `username`/`who`/`email`/`phone`)، `password`، `remember` (اختیاری) | `200` + `{authenticated:true, is_admin, user, message}` |
| POST | `logout` | — | `{authenticated:false, message}` و حذف کوکی |
| POST/PUT/PATCH | `change_password` | نیازمند ورود؛ `current_password`، `new_password`، `new_password_confirm` (اختیاری) | `{message}` |

جزئیات مهم:

- **نرمال‌سازی شناسه:** موبایل با ارقام فارسی/عربی، `+98` یا `0098` یا `9xxxxxxxxx` به شکل `09xxxxxxxxx` تبدیل می‌شود؛ ایمیل با حروف کوچک ذخیره می‌شود. مثال: `۰۹۱۲۱۲۳۴۵۶۷` و `+98 912 123 4567` هر دو `09121234567` می‌شوند.
- **ثبت‌نام با `admin` یا شناسه‌های رزرو (`administrator`، `root`) ممنوع است** → `422`.
- **شناسهٔ تکراری** → `409 identifier_taken`. اگر آن شماره فقط «پروفایل مهمان CRM» بوده (فقط یادداشت/برچسب مدیر داشته و رمز ندارد)، ثبت‌نام آن را تصاحب می‌کند و یادداشت/برچسب حفظ می‌شود.
- **رمزها** با `password_hash(..., PASSWORD_DEFAULT)` ذخیره و با `password_verify` بررسی می‌شوند؛ رمز هیچ‌گاه برنمی‌گردد.
- **محدودیت تلاش ورود:** پس از ۸ تلاش ناموفق برای هر (IP + شناسه) در ۱۰ دقیقه، پاسخ `429 too_many_attempts` با `Retry-After` می‌آید. سقف ۳۰ تلاش ناموفق برای هر IP در ۱۵ دقیقه هم اعمال می‌شود.
- خطای ورود همیشه `401 invalid_credentials` با پیام «نام کاربری یا رمز عبور اشتباه است.» است (وجود حساب لو نمی‌رود).
- `user` برگشتی برای خود کاربر فقط شامل `id, name, identifier, role, created_at` است.

---

## ۲) `api/novels.php` — کاتالوگ رمان‌ها

### خواندن (عمومی)

| متد | آدرس | توضیح |
|---|---|---|
| GET | `api/novels.php` | فهرست با صفحه‌بندی |
| GET | `api/novels.php?id=355857` | یک رمان با شناسه |
| GET | `api/novels.php?sku=ZM-337510158102` | یک رمان با کد SKU |

پارامترهای فهرست:

| پارامتر | پیش‌فرض | توضیح |
|---|---|---|
| `q` (یا `search`) | — | جست‌وجوی چندکلمه‌ای (همهٔ کلمه‌ها باید در عنوان، نویسنده، SKU، توضیحات یا ژانر باشند). حداکثر ۱۰۰ کاراکتر، ۸ کلمه. «فانتزی» و «عاشقانه» و ... چون برچسب ژانر را هم پوشش می‌دهند کار می‌کنند |
| `cat` (یا `genre`) | `all` | `all` \| `trend` (۶۰ کتاب موجود با بالاترین امتیاز محبوبیت) \| `fantasy` `romance` `mystery` `scifi` `classic` `historical` `adventure` `drama` `other` |
| `sort` | `bestseller` | `bestseller` (امتیاز محبوبیت) \| `cheap` \| `expensive` \| `discount` \| `newest` \| `rating` — دقیقاً هم‌راستا با فرانت‌اند |
| `page` | `1` | شمارهٔ صفحه (۱ تا ۱۰۰٬۰۰۰) |
| `per_page` | `20` | ۱ تا ۱۰۰ |
| `in_stock` | — | با `1` فقط کتاب‌های موجود (`stock > 0`) |

پاسخ فهرست:

```json
{
  "ok": true,
  "data": {
    "items": [ { "id": 355857, "sku": "ZM-337510158102", "title": "Empire of Silence", "...": "..." } ],
    "pagination": { "page": 1, "per_page": 20, "total": 800, "total_pages": 40, "has_more": true, "has_prev": false },
    "query": { "q": "", "genre": "all", "sort": "bestseller", "in_stock": false }
  }
}
```

شکل هر رمان (`novel`):

```json
{
  "id": 355857, "sku": "ZM-337510158102", "title": "Empire of Silence", "author": "Christopher Ruocchio",
  "price": 1000000, "old_price": 2500000, "off_percent": 60,
  "rating": 4.7, "review_count": 31, "stock": 32, "in_stock": true,
  "pages": 648, "genre": ["scifi"], "level": "پیشرفته", "binding": "شومیز", "size": "رقعی",
  "description": "معرفی و خلاصه کتاب ...", "cover_index": 0, "created_at": "2027-01-01 20:07:25"
}
```

- `genre` آرایه‌ای از کلیدهای ژانر است (مثل `["fantasy","adventure"]`).
- `pages` اگر نامشخص باشد `null` است.
- `cover_index` شمارهٔ کاور در اسپرایت‌های `covers-1..7.webp` است (`0..799`؛ مقدار `-1` یعنی کاور تایپوگرافی). فرمول نمایش: `sheet = floor(cover_index / 120) + 1` و `k = cover_index % 120`، `col = k % 12`، `row = floor(k / 12)`.
- `price` قیمت نهایی (تومان) و `old_price` قیمت قبل از تخفیف است؛ `off_percent` درصد تخفیف نمایشی.

### مدیریت کاتالوگ (فقط مدیر)

| متد | آدرس | توضیح |
|---|---|---|
| POST | `api/novels.php` | افزودن رمان → `201 {novel, message}` |
| PUT / PATCH | `api/novels.php?id=355857` | ویرایش جزئی رمان (فقط فیلدهای ارسالی) → `{novel, message}` |
| DELETE | `api/novels.php?id=355857` | حذف رمان → `{deleted:true, id, message}` |

فیلدهای قابل ارسال: `sku` (اختیاری؛ یکتا؛ در صورت نبود خودکار `KB-XXXXXXXX` ساخته می‌شود)، `title` (الزامی در ساخت)، `author`، `price` (الزامی در ساخت)، `old_price`، `off_percent`، `rating` (۰..۵)، `review_count`، `stock`، `pages` (یا `null`)، `genre` (آرایه یا رشته مثل `"fantasy, scifi"` — ژانر نامعتبر `422` می‌دهد؛ خالی = `other`)، `level`، `binding`، `size`، `description`، `cover_index`.

قوانین محاسبه:

- اگر `old_price` کمتر از `price` باشد، برابر `price` می‌شود.
- اگر `off_percent` ارسال نشود، از روی `price` و `old_price` محاسبه می‌شود: `round((1 - price/old_price) * 100)`.
- در ویرایش، اگر فقط `price` یا `old_price` عوض شود، `off_percent` دوباره محاسبه می‌شود مگر خودتان `off_percent` بفرستید.
- `sku` تکراری → `409 sku_taken`. کتاب ناموجود → `404 novel_not_found`.
- حذف رمان به سفارش‌های قبلی آسیبی نمی‌زند (اقلام سفارش عنوان و قیمت زمان خرید را نگه می‌دارند و `novel_id` آن‌ها `null` می‌شود).

---

## ۳) `api/orders.php` — سفارش‌ها

### ثبت سفارش — `POST api/orders.php` (مهمان یا واردشده)

بدنهٔ JSON:

```json
{
  "customer_name": "علی رضایی",
  "phone": "09121234567",
  "city": "تهران",
  "address": "خیابان آزادی، پلاک ۱۲، واحد ۳",
  "postal_code": "1234567890",
  "payment_method": "پرداخت آنلاین",
  "note": "توضیح اختیاری",
  "items": [
    { "novel_id": 355857, "qty": 1, "spiral": true },
    { "novel_id": 355839, "qty": 2 }
  ]
}
```

| فیلد | قواعد |
|---|---|
| `customer_name` | ۳ تا ۱۲۰ کاراکتر (الگوی `name` هم پذیرفته می‌شود) |
| `phone` | موبایل ایرانی؛ ارقام فارسی/`+98` نرمال می‌شوند (`09xxxxxxxxx`) |
| `city` | ۲ تا ۱۰۰ کاراکتر |
| `address` | ۱۰ تا ۵۰۰ کاراکتر |
| `postal_code` | اختیاری (الگوی `postal`)؛ اگر باشد باید ۱۰ رقم باشد |
| `payment_method` | `پرداخت آنلاین` \| `کارت‌به‌کارت` \| `اسنپ‌پی اقساطی` (پیش‌فرض `پرداخت آنلاین`؛ الگوی `pay` هم پذیرفته می‌شود) |
| `note` | اختیاری، حداکثر ۱۰۰۰ کاراکتر |
| `items` | ۱ تا ۴۰ ردیف؛ هر ردیف: `novel_id` (یا `id`)، `qty` ۱ تا ۲۰، `spiral` (یا `spiral_bind`) بولین. ردیف‌های یکسان (همان کتاب + وضعیت سیم‌کشی) ادغام می‌شوند؛ مجموع تعداد حداکثر ۶۰ |

**محاسبه روی سرور (همه اعداد از دیتابیس؛ هیچ مبلغی از کلاینت پذیرفته نمی‌شود):**

- قیمت واحد هر ردیف = `price` کتاب + (اگر `spiral` باشد: `spiral_price` تنظیمات)
- `subtotal` = مجموع `قیمت واحد × qty`
- `discount` = مجموع `max(0, old_price - price) × qty` (سود مشتری؛ فقط اطلاع‌رسانی است و از مبلغ کم نمی‌شود)
- `shipping` = اگر `subtotal >= free_ship_min` باشد `0`، وگرنه `ship_cost`
- `total` = `subtotal + shipping`
- مقادیر پیش‌فرض تنظیمات: `spiral_price=150000`، `free_ship_min=1500000`، `ship_cost=49000` (قابل تغییر توسط مدیر)

**موجودی و هم‌زمانی:** کسر موجودی داخل تراکنش با `UPDATE novels SET stock = stock - ? WHERE id = ? AND stock >= ?` انجام می‌شود؛ اگر موجودی کافی نباشد `409 insufficient_stock` برمی‌گردد و هیچ سفارشی ساخته نمی‌شود. در فروش هم‌زمان، تعداد فروش هرگز از موجودی بیشتر نمی‌شود (تست هم‌زمانی با ۱۰ درخواست موازی و موجودی ۳ انجام شده: دقیقاً ۳ موفق و ۷ خطای ۴۰۹).

**کد سفارش:** `KB-14001`، `KB-14002`، ... (بر اساس شناسهٔ داخلی سفارش، یکتا).

**اتصال به حساب:** اگر با نشست واردشده سفارش دهید `user_id` شما ثبت می‌شود؛ اگر مهمان باشید و حسابی با همین شماره موبایل وجود داشته باشد سفارش به آن حساب وصل می‌شود. سفارش‌های مهمانِ قبل از ثبت‌نام هم بعد از ثبت‌نام با همان شماره در «سفارش‌های من» دیده می‌شوند (تطبیق با شماره موبایل).

پاسخ `201`:

```json
{
  "ok": true,
  "data": {
    "order": {
      "id": 1, "order_code": "KB-14001", "user_id": null,
      "customer_name": "علی رضایی", "phone": "09121234567", "city": "تهران",
      "address": "خیابان آزادی، پلاک ۱۲، واحد ۳", "postal_code": "1234567890",
      "payment_method": "پرداخت آنلاین", "note": "",
      "subtotal": 1150000, "discount": 1500000, "shipping": 49000, "total": 1199000,
      "status": "جدید", "tracking_code": "",
      "created_at": "2027-01-01 20:10:01", "updated_at": "2027-01-01 20:10:01",
      "items": [
        { "id": 1, "novel_id": 355857, "title": "Empire of Silence", "unit_price": 1150000, "qty": 1, "spiral_bind": true, "line_total": 1150000 }
      ]
    },
    "message": "سفارش شما با موفقیت ثبت شد."
  }
}
```

(اعداد بالا فقط نمونهٔ ساختاری‌اند؛ مبلغ واقعی با قیمت‌های دیتابیس محاسبه می‌شود.)

### فهرست سفارش‌ها — `GET api/orders.php`

| چه کسی | query | نتیجه |
|---|---|---|
| کاربر واردشده | بدون پارامتر یا `scope=own` | سفارش‌های خودش (بر اساس `user_id` یا تطبیق شماره موبایل حساب) به ترتیب جدیدترین + `pagination` |
| مدیر | `scope=all` یا بدون `scope` | همهٔ سفارش‌ها با `items`، `pagination`، `status_counts` (شمارش هر ۵ وضعیت) و `filters` |

پارامترهای مدیر: `status` (یکی از وضعیت‌ها؛ نامعتبر `422`)، `q` (جست‌وجو در `order_code`، نام مشتری، شماره، کد رهگیری)، `page`، `per_page` (۱..۱۰۰، پیش‌فرض ۲۰). کاربر عادی با `scope=all` خطای `403` می‌گیرد.

```json
{
  "ok": true,
  "data": {
    "items": [ { "id": 3, "order_code": "KB-14003", "...": "..." } ],
    "pagination": { "page": 1, "per_page": 20, "total": 3, "total_pages": 1, "has_more": false, "has_prev": false },
    "status_counts": [
      { "status": "جدید", "count": 2 }, { "status": "در حال پردازش", "count": 1 },
      { "status": "ارسال شده", "count": 0 }, { "status": "تحویل شده", "count": 0 }, { "status": "لغو شده", "count": 0 }
    ],
    "filters": { "status": null, "q": "" }
  }
}
```

### به‌روزرسانی سفارش — `PATCH api/orders.php` (فقط مدیر)

- شناسه در query یا بدنه: `id=1` یا `order_code=KB-14001`
- بدنه: `status` (یکی از `جدید`، `در حال پردازش`، `ارسال شده`، `تحویل شده`، `لغو شده`) و/یا `tracking_code` (رشته تا ۶۴ کاراکتر؛ رشتهٔ خالی = پاک‌کردن کد رهگیری). الگوی `tracking` هم پذیرفته می‌شود.
- خروجی: `{order, message}`. هیچ فیلدی نفرستید → `422`. سفارش ناموجود → `404 order_not_found`.

منطق انبار هنگام تغییر وضعیت:

- **لغو سفارش (`لغو شده`):** موجودی همهٔ اقلام به انبار برمی‌گردد.
- **خارج‌کردن از حالت لغو:** موجودی دوباره کم می‌شود؛ اگر موجودی کافی نباشد `409 insufficient_stock` و کل تغییر (از جمله وضعیت) برمی‌گردد (rollback).
- تکرار `لغو شده` روی سفارشِ از قبل لغوشده، موجودی را دوباره برنمی‌گرداند.
- اگر هم‌زمان دو مدیر وضعیت را عوض کنند، تغییر دوم با `409 order_changed` رد می‌شود.

---

## ۴) `api/admin.php` — پنل مدیریت (فقط مدیر)

همهٔ actionها نیازمند نشست با نقش `admin` هستند: بدون ورود `401 unauthenticated`، با کاربر عادی `403 forbidden`.

### داشبورد — `GET api/admin.php?action=dashboard` (بدون action هم همین است)

```json
{
  "kpis": {
    "novels_total": 800, "novels_in_stock": 794, "novels_out_of_stock": 6, "avg_off_percent": 53,
    "orders_total": 4, "orders_new": 2, "revenue": 0, "customers_total": 3, "registered_users": 3
  },
  "genre_counts": [ { "key": "drama", "label": "درام و اجتماعی", "color": "#4338ca", "count": 113 } ],
  "genre_membership_counts": [ { "key": "fantasy", "label": "فانتزی", "color": "#6d28d9", "count": 107 } ],
  "status_counts": [ { "status": "جدید", "count": 2 }, "...": "..." ],
  "recent_orders": [ { "id": 4, "order_code": "KB-14004", "...": "..." } ]
}
```

- `revenue` = مجموع `total` سفارش‌های **غیرلغوشده**.
- `genre_counts` بر اساس ژانر اصلی هر رمان است (اولین ژانر غیر از `other`) و جمع آن برابر `novels_total` است.
- `genre_membership_counts` تعداد رمان‌ها در هر ژانر است (یک رمان می‌تواند در چند ژانر باشد).
- `recent_orders` ۶ سفارش آخر با اقلام کامل.

### باشگاه مشتریان (CRM)

مشتریان به‌صورت خودکار از سفارش‌ها بر اساس شماره موبایل ساخته می‌شوند. برچسب‌های خودکار مثل فرانت‌اند:

| برچسب | شرط |
|---|---|
| `vip` — VIP | مجموع خرید `total >= 3,000,000` تومان |
| `loyal` — وفادار | تعداد سفارش `>= 3` |
| `new` — جدید | دقیقاً ۱ سفارش |
| `follow` — پیگیری | حداقل یک سفارش با وضعیت `جدید`، `در حال پردازش` یا `ارسال شده` |

| متد | action | ورودی | خروجی |
|---|---|---|---|
| GET | `customers` | `q` (جست‌وجو در نام/شماره/شهر)، `page`، `per_page` (۱..۲۰۰، پیش‌فرض ۵۰) | `{items: [customer], pagination, filters}` مرتب بر اساس مجموع خرید نزولی |
| POST/PUT/PATCH | `customer_update` | `key` (یا `phone`) شمارهٔ موبایل مشتری + `tag` (اختیاری، تا ۱۰۰ کاراکتر، `""` = پاک‌کردن) و/یا `note` (اختیاری، تا ۲۰۰۰ کاراکتر) | `{customer, message}` |

شکل `customer`:

```json
{
  "key": "09350001122", "name": "خریدار دوم", "phone": "09350001122", "city": "تهران", "address": "...",
  "orders": 2, "total": 3909000, "items": 4, "last": "2027-01-01 20:10:29", "open": true,
  "tags": [ {"k":"vip","t":"VIP","cls":"tag-vip"}, {"k":"follow","t":"پیگیری","cls":"tag-follow"} ],
  "tag": "مشتری ویژه", "note": "علاقه‌مند به فانتزی", "user_id": 4
}
```

- `tag` و `note` (دست‌نویس مدیر) در جدول `users` ذخیره می‌شوند. اگر مشتری حساب کاربری نداشته باشد یک «پروفایل مهمان» با `password_hash` خالی ساخته می‌شود که **امکان ورود ندارد**؛ وقتی همان شخص با همان شماره ثبت‌نام کند، حساب واقعی می‌شود و یادداشت/برچسب حفظ می‌شود.
- `tag` برچسب خودکار نیست؛ برچسب سفارشی مدیر است (کنار `tags` خودکار برمی‌گردد).
- شماره‌ای که هیچ سفارشی ندارد → `404 customer_not_found`. شماره نامعتبر → `422`.

### اسلایدر (بنرها)

| متد | action | ورودی |
|---|---|---|
| GET | `banners` | — → `{items: [banner]}` (همه، حتی غیرفعال‌ها) |
| POST | `banner_create` | `title` (الزامی، ≤۲۰۰)، `kicker` ≤۲۰۰، `subtitle` ≤۵۰۰، `btn` ≤۱۰۰، `link` ≤۲۵۵ (فقط `#...`، مسیر نسبی یا http/https)، `image` ≤۲۵۵ (فقط مسیر نسبی یا http/https)، `theme` (پیش‌فرض `blue`؛ حروف کوچک/عدد/`-`/`_`)، `active` (پیش‌فرض `true`)، `sort_order` (عدد صحیح، پیش‌فرض ۰) → `201 {banner, message}` |
| PUT/PATCH | `banner_update&id=1` (یا `id` در بدنه) | فقط فیلدهای ارسالی → `{banner, message}` |
| DELETE | `banner_delete&id=1` (یا `id` در بدنه) | → `{deleted:true, id, message}` |

شکل `banner`: `{id, kicker, title, subtitle, btn, link, image, theme, active: true, sort_order, created_at, updated_at}`. اسلایدها در خروجی عمومی با `sort_order` صعودی سپس `id` مرتب می‌شوند (اسلاید جدید با `sort_order=0` اول می‌آید).

### مجله (وبلاگ)

| متد | action | ورودی |
|---|---|---|
| GET | `blog_posts` | → `{items: [post]}` (همه، شامل منتشرنشده‌ها) |
| GET | `blog_post&id=1` یا `blog_post&slug=booktok-guide` | → `{post}`؛ ناموجود `404` |
| POST | `blog_create` | `title` (الزامی)، `slug` (اختیاری؛ فقط `a-z0-9-`، ۲..۹۰؛ اگر ندهید خودکار `post-YYYYMMDD-HHMMSS-xxxx`)، `cat`، `date` (تاریخ نمایشی؛ پیش‌فرض تاریخ شمسی امروز مثل `۱۱ دی ۱۴۰۵`)، `readTime` (یا `read_time`)، `grad` (گرادیان رنگ)، `excerpt`، `body` (آرایهٔ پاراگراف‌ها **یا** رشته با خط جدید بین پاراگراف‌ها)، `published` (پیش‌فرض `true`) → `201 {post, message}` |
| PUT/PATCH | `blog_update&id=1` (یا `slug=...` در query) | فقط فیلدهای ارسالی → `{post, message}` |
| DELETE | `blog_delete&id=1` (یا `slug=...`) | → `{deleted, id, slug, message}` |

شکل `post`: `{id, slug, title, cat, date, readTime, grad, excerpt, body: ["پاراگراف ۱", "..."], published: true, created_at, updated_at}`. `slug` تکراری → `409 slug_taken`.

### تنظیمات

| متد | action | توضیح |
|---|---|---|
| GET | `settings` | `{settings: {...}}` |
| PUT/PATCH | `settings_update` | فیلدها را می‌توان مستقیم در بدنه یا داخل `{settings:{...}}` فرستاد → `{settings, message}` |

کلیدهای مجاز (کلید ناشناخته → `422`):

| کلید | نوع | پیش‌فرض | توضیح |
|---|---|---|---|
| `spiral_price` | عدد صحیح ≥۰ | `150000` | هزینهٔ سیم‌کشی کتاب |
| `ship_cost` | عدد صحیح ≥۰ | `49000` | هزینهٔ ارسال |
| `free_ship_min` | عدد صحیح ≥۰ | `1500000` | سقف ارسال رایگان |
| `currency` | متن | `تومان` | واحد پول نمایشی |
| `store_name` | متن ≤۲۰۰ | `کوکوبوک` | نام فروشگاه |
| `store_phone` | متن ≤۲۰۰ | `""` | تلفن فروشگاه |
| `store_email` | متن ≤۲۰۰ | `""` | ایمیل فروشگاه |
| `store_address` | متن ≤۵۰۰ | `""` | نشانی فروشگاه |
| `announcement` | متن ≤۵۰۰ | `""` | پیام اعلان (اختیاری) |

### خروجی پشتیبان — `GET api/admin.php?action=export`

پاسخ، **خودِ فایل JSON** است (نه قالب پوشش‌دار) با سربرگ `Content-Disposition: attachment; filename="kokobook-backup-YYYY-MM-DD.json"`:

```json
{
  "app": "kokobook-php", "version": 1, "exported_at": "2027-01-01T16:50:00+00:00",
  "counts": { "novels": 800, "orders": 6, "customers": 4, "banners": 3, "blog_posts": 6, "settings": 9 },
  "tables": { "novels": [...], "orders": [...], "customers": [...], "banners": [...], "blog_posts": [...], "settings": {...} }
}
```

به دلایل امنیتی `password_hash` کاربران در خروجی نیست. برای پشتیبان کامل (شامل رمزها) از phpMyAdmin خروجی SQL بگیرید.

---

## ۵) `api/content.php` — محتوای عمومی (بدون ورود، فقط GET)

| action | خروجی |
|---|---|
| بدون action / `all` | `{banners (فعال‌ها), blog (منتشرشده‌ها), settings (عمومی), genres}` |
| `banners` | `{items: [banner]}` فقط اسلایدهای فعال با ترتیب `sort_order` |
| `blog` | `{items: [post]}` فقط مقالات منتشرشده (ترتیب `id` صعودی = ترتیب اولیهٔ مجله) |
| `post&slug=booktok-guide` | `{post}` فقط اگر منتشر شده باشد؛ در غیر این صورت `404 post_not_found` |
| `settings` | `{settings: {store_name, store_phone, store_email, store_address, currency, spiral_price, free_ship_min, ship_cost, announcement}}` (سه قیمت عدد صحیح‌اند) |
| `genres` | `{items: [{key, label, short, icon, color, soft, desc}]}` |

متن متد غیر GET → `405`.

---

## 📎 جدول جمع‌بندی کدهای خطا

| کد | HTTP | معنی |
|---|---|---|
| `validation_failed` | 422 | خطای اعتبارسنجی فیلدها؛ جزئیات در `error.fields` |
| `invalid_json` | 400 | بدنهٔ JSON معتبر نبود |
| `missing_action` / `unknown_action` | 400 | action ارسال نشده یا ناشناخته است |
| `unauthenticated` | 401 | ورود لازم است |
| `invalid_credentials` | 401 | شناسه یا رمز اشتباه است |
| `forbidden` | 403 | نقش کافی نیست (مثلاً کاربر عادی برای پنل مدیریت) |
| `bad_origin` | 403 | درخواست تغییردهنده از دامنهٔ دیگر بدون مجوز CORS |
| `not_found`ها | 404 | `novel_not_found`، `order_not_found`، `post_not_found`، `banner_not_found`، `customer_not_found` |
| `method_not_allowed` | 405 | متد HTTP مجاز نیست (سربرگ `Allow` را ببینید) |
| `identifier_taken` / `sku_taken` / `slug_taken` / `order_changed` | 409 | تضاد داده |
| `insufficient_stock` | 409 | موجودی کافی نیست (در ثبت سفارش یا فعال‌سازی مجدد سفارش لغوشده) |
| `too_many_attempts` | 429 | تلاش ناموفق زیاد؛ `Retry-After` (ثانیه) |
| `not_installed` | 503 | `install.php` اجرا نشده است |
| `server_error` | 500 | خطای داخلی (جزئیات در لاگ سرور؛ با `debug=true` در پاسخ هم می‌آید) |

## 📝 نکته‌های یکپارچه‌سازی با فرانت‌اند فعلی

نگاشت سریع کلیدهای کوتاه فروشگاه استاتیک به پاسخ API:

| فرانت‌اند استاتیک | API |
|---|---|
| `n.id` | `novel.id` |
| `n.t` / `n.a` | `title` / `author` |
| `n.p` / `n.o` / `n.off` | `price` / `old_price` / `off_percent` |
| `n.r` / `n.rv` | `rating` / `review_count` |
| `n.st` | `stock` (`in_stock`) |
| `n.pg` | `pages` (عدد یا `null`) |
| `n.g` | `genre` (آرایه) |
| `n.lv` / `n.b` / `n.sz` / `n.d` | `level` / `binding` / `size` / `description` |
| `n.i` | `cover_index` |
| سفارش: `id/code` | `order_code` |
| `name` / `pay` / `count` | `customer_name` / `payment_method` / مجموع `qty` اقلام |
| `o.items[].t/i/price` | `items[].title` / `novel_id` / `unit_price` |
| وضعیت‌ها | همان ۵ مقدار فارسی (`جدید`, `در حال پردازش`, `ارسال شده`, `تحویل شده`, `لغو شده`) |
| برچسب‌های مشتری | همان `tags` با `k/t/cls` (`tag-vip`, `tag-loyal`, `tag-new`, `tag-follow`) |
