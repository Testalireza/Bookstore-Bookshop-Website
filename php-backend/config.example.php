<?php
/**
 * کوکوبوک — تنظیمات برنامه
 * -------------------------------------------------------------
 * این فایل فقط از طریق PHP خوانده می‌شود و با .htaccess از دسترسی
 * مستقیم مرورگر مسدود شده است. پس از نصب، رمزها را محفوظ نگه دارید.
 *
 * حالت پیش‌فرض: SQLite (بدون نیاز به تنظیم؛ برای تست محلی روی کامپیوتر)
 * برای هاست اشتراکی: db_driver را 'mysql' کنید و بخش mysql را پر کنید.
 * راهنمای کامل: DEPLOY-FA.md
 */

return [

    /* ---------- عمومی ---------- */
    'app_name' => 'کوکوبوک',
    'timezone' => 'Asia/Tehran',

    // در هاست واقعی همیشه false باشد؛ true فقط برای عیب‌یابی موقت است
    // (در حالت true متن خطای پایگاه داده در پاسخ API نمایش داده می‌شود).
    'debug' => false,

    /* ---------- پایگاه داده ---------- */
    // 'mysql'  => هاست اشتراکی (cPanel / DirectAdmin) — پیشنهادشده برای محیط واقعی
    // 'sqlite' => فایل محلی data/kokobook.sqlite — بدون تنظیم، مناسب تست
    'db_driver' => 'sqlite',

    'mysql' => [
        'host'     => 'localhost',      // در بیشتر هاست‌های ایرانی همان localhost است
        'port'     => 3306,
        'database' => 'kokobook_db',    // نام دیتابیسی که در cPanel ساختید (معمولاً با پیشوند کاربر)
        'username' => 'kokobook_user',  // نام کاربری دیتابیس
        'password' => 'CHANGE_ME',      // رمز کاربر دیتابیس
        'charset'  => 'utf8mb4',
    ],

    'sqlite' => [
        'path' => __DIR__ . '/data/kokobook.sqlite',
    ],

    /* ---------- نشست (Session) ---------- */
    'session' => [
        'name'             => 'KB_SESSION',
        'lifetime_minutes' => 120,   // مدت اعتبار نشست بدون «مرا به خاطر بسپار»
        'remember_days'    => 30,    // مدت اعتبار با remember=true
    ],

    /* ---------- امنیت ---------- */
    'security' => [
        // فقط اگر فرانت‌اند روی دامنهٔ دیگری است (مثلاً GitHub Pages) دامنه‌اش را اینجا اضافه کنید.
        // مثال: ['https://alireza4.github.io']
        // توجه: برای ارسال کوکی بین‌دامنه‌ای، هاست باید HTTPS باشد (SameSite=None; Secure).
        'cors_origins'        => [],

        'password_min_length' => 6,
        'login_max_attempts'  => 8,    // حداکثر تلاش ناموفق ورود برای هر (IP + شناسه) در بازهٔ زیر
        'login_window_minutes'=> 10,
        'login_ip_max_attempts' => 30, // سقف تلاش ناموفق هر IP در ۱۵ دقیقه
        'login_ip_window_minutes' => 15,
    ],

    /* ---------- نصب اولیه ---------- */
    // این مقادیر فقط هنگام اجرای install.php استفاده می‌شوند.
    // توصیه: پیش از آپلود روی هاست، admin_password را عوض کنید؛
    // بعد از نصب هم حتماً رمز را از طریق API تغییر دهید (DEPLOY-FA.md).
    'install' => [
        'admin_name'       => 'مدیر کوکوبوک',
        'admin_identifier' => 'admin',
        'admin_password'   => 'admin',
    ],
];
