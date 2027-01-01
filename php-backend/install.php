<?php
/**
 * کوکوبوک — نصب‌کنندهٔ یک‌مرحله‌ای (فقط یک بار!)
 * -------------------------------------------------------------
 * کارهایی که انجام می‌دهد:
 *   ۱) ساخت جداول (schema.sql برای MySQL یا schema.sqlite.sql برای SQLite)
 *   ۲) واردکردن ۸۰۰ رمان انگلیسی از data/novels.json
 *   ۳) ساخت ۳ اسلاید و ۶ مقالهٔ اولیه از data/banners.json و data/blog.json
 *   ۴) ذخیرهٔ تنظیمات پیش‌فرض (قیمت سیم‌کشی، هزینه و سقف ارسال رایگان و ...)
 *   ۵) ساخت حساب مدیر اولیه از بخش install در config.php (پیش‌فرض: admin / admin)
 *   ۶) نوشتن فایل قفل installed.lock تا نصب‌کننده دیگر قابل اجرا نباشد
 *
 * اجرا در مرورگر:  https://example.com/install.php   (دکمهٔ «نصب کوکوبوک»)
 * اجرا در ترمینال:  php install.php
 *
 * ⚠ بعد از نصب: رمز مدیر را عوض کنید و همین فایل install.php را حذف کنید.
 */

define('KB_ROOT', __DIR__);
header_remove('X-Powered-By');

require_once KB_ROOT . '/db.php';

$GLOBALS['kb_lock_file'] = KB_ROOT . '/installed.lock';
$GLOBALS['kb_is_cli'] = (PHP_SAPI === 'cli');

/* =====================================================================
   توابع کمکی نصب
   ===================================================================== */

function ih($s)
{
    return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
}

/** تبدیل فایل SQL به آرایهٔ دستورها (هر دستور با ; در پایان خط جدا می‌شود) */
function kb_install_split_sql($sql)
{
    $lines = preg_split("/\r\n|\n|\r/", (string)$sql);
    $clean = [];
    foreach ($lines as $line) {
        $trimmed = ltrim($line);
        if (strpos($trimmed, '--') === 0) {
            continue; // خط کامل کامنت
        }
        $clean[] = $line;
    }
    $joined = implode("\n", $clean);
    $parts = preg_split('/;\s*(?:\r\n|\n|\r|$)/', $joined);
    $out = [];
    foreach ($parts as $p) {
        $p = trim($p);
        if ($p !== '') {
            $out[] = $p;
        }
    }
    return $out;
}

/** تنظیمات پیش‌فرض فروشگاه (هم‌راستا با api/_bootstrap.php) */
function kb_install_default_settings()
{
    return [
        'store_name'   => 'کوکوبوک',
        'store_phone'  => '',
        'store_email'  => '',
        'store_address'=> '',
        'currency'     => 'تومان',
        'spiral_price' => '150000',
        'free_ship_min'=> '1500000',
        'ship_cost'    => '49000',
        'announcement' => '',
    ];
}

/** بررسی پیش‌نیازها */
function kb_install_checks(array $config)
{
    $checks = [];
    $checks[] = [
        'ok'     => PHP_VERSION_ID >= 80000,
        'label'  => 'نسخهٔ PHP 8.0 یا بالاتر',
        'detail' => PHP_VERSION,
    ];
    $checks[] = [
        'ok'     => extension_loaded('pdo'),
        'label'  => 'افزونهٔ PDO',
        'detail' => extension_loaded('pdo') ? 'فعال' : 'غیرفعال',
    ];

    $driver = strtolower((string)($config['db_driver'] ?? 'sqlite'));
    if ($driver === 'mysql') {
        $m = isset($config['mysql']) && is_array($config['mysql']) ? $config['mysql'] : [];
        $checks[] = [
            'ok'     => extension_loaded('pdo_mysql'),
            'label'  => 'درایور pdo_mysql',
            'detail' => extension_loaded('pdo_mysql') ? 'فعال' : 'غیرفعال (در cPanel/DirectAdmin معمولاً فعال است)',
        ];
        $dbName = (string)($m['database'] ?? '');
        $user = (string)($m['username'] ?? '');
        $pass = (string)($m['password'] ?? '');
        $configured = ($dbName !== '' && $dbName !== 'kokobook_db' && $user !== '' && $user !== 'kokobook_user' && $pass !== '' && $pass !== 'CHANGE_ME');
        $checks[] = [
            'ok'     => $configured,
            'label'  => 'تنظیمات MySQL در config.php',
            'detail' => $configured
                ? ('پایگاه داده: ' . $dbName . ' روی ' . (string)($m['host'] ?? 'localhost'))
                : 'هنوز مقدارهای نمونه در config.php هستند؛ db_driver، database، username و password را تنظیم کنید.',
        ];
    } else {
        $s = isset($config['sqlite']) && is_array($config['sqlite']) ? $config['sqlite'] : [];
        $path = (string)($s['path'] ?? (KB_ROOT . '/data/kokobook.sqlite'));
        $dir = dirname($path);
        $checks[] = [
            'ok'     => extension_loaded('pdo_sqlite'),
            'label'  => 'درایور pdo_sqlite',
            'detail' => extension_loaded('pdo_sqlite') ? 'فعال' : 'غیرفعال',
        ];
        $checks[] = [
            'ok'     => is_dir($dir) && is_writable($dir),
            'label'  => 'قابل‌نوشتن بودن پوشهٔ داده‌های SQLite',
            'detail' => $dir,
        ];
    }

    $checks[] = [
        'ok'     => is_file(KB_ROOT . '/data/novels.json') && is_readable(KB_ROOT . '/data/novels.json'),
        'label'  => 'فایل دادهٔ رمان‌ها (data/novels.json)',
        'detail' => is_file(KB_ROOT . '/data/novels.json') ? 'موجود' : 'پیدا نشد',
    ];
    $checks[] = [
        'ok'     => is_writable(KB_ROOT),
        'label'  => 'قابل‌نوشتن بودن پوشهٔ اصلی (برای installed.lock)',
        'detail' => KB_ROOT,
    ];
    $checks[] = [
        'ok'     => function_exists('password_hash'),
        'label'  => 'تابع password_hash',
        'detail' => function_exists('password_hash') ? 'فعال' : 'غیرفعال',
    ];

    return $checks;
}

/**
 * اجرای کامل نصب
 * @return array ['log'=>string[], 'lock_written'=>bool, 'admin_identifier'=>string, 'admin_password'=>string]
 */
function kb_install_execute(array $config, $lockHandle)
{
    $log = [];
    $tz = (string)($config['timezone'] ?? 'Asia/Tehran');
    if ($tz !== '' && @date_default_timezone_set($tz) === false) {
        date_default_timezone_set('Asia/Tehran');
    }

    $db = db(); // در صورت خطای اتصال RuntimeException پرتاب می‌شود
    $driver = $db->driver();
    $log[] = 'اتصال به پایگاه داده برقرار شد (' . $driver . ').';

    /* ---------- ۱) جداول ---------- */
    $schemaFile = ($driver === 'mysql') ? (KB_ROOT . '/schema.sql') : (KB_ROOT . '/schema.sqlite.sql');
    $sql = @file_get_contents($schemaFile);
    if ($sql === false) {
        throw new RuntimeException('فایل ساختار جداول پیدا نشد: ' . basename($schemaFile));
    }
    $statements = kb_install_split_sql($sql);
    foreach ($statements as $st) {
        $db->pdo()->exec($st);
    }
    $log[] = 'جداول پایگاه داده آماده شد (' . count($statements) . ' دستور).';

    /* ---------- ۲) رمان‌ها ---------- */
    $rawNovels = @file_get_contents(KB_ROOT . '/data/novels.json');
    if ($rawNovels === false) {
        throw new RuntimeException('فایل data/novels.json پیدا نشد.');
    }
    $novels = json_decode($rawNovels, true);
    if (!is_array($novels) || count($novels) === 0) {
        throw new RuntimeException('فایل data/novels.json معتبر نیست یا خالی است.');
    }
    $existingNovels = (int)$db->fetchValue('SELECT COUNT(*) FROM novels');
    $now = date('Y-m-d H:i:s');
    if ($existingNovels === 0) {
        $db->transaction(function ($db) use ($novels, $now) {
            foreach ($novels as $n) {
                $genres = (isset($n['genre']) && is_array($n['genre']) && count($n['genre']) > 0) ? $n['genre'] : ['other'];
                $genreCol = ',' . implode(',', array_values(array_unique(array_map('strval', $genres)))) . ',';
                $db->insert(
                    'INSERT INTO novels (id, sku, title, author, price, old_price, off_percent, rating, review_count, stock, pages, genre, level, binding, size, description, cover_index, created_at)'
                    . ' VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                    [
                        (int)$n['id'],
                        (string)$n['sku'],
                        (string)$n['title'],
                        (string)$n['author'],
                        (int)$n['price'],
                        (int)$n['old_price'],
                        (int)$n['off_percent'],
                        (float)$n['rating'],
                        (int)$n['review_count'],
                        (int)$n['stock'],
                        ($n['pages'] === null ? null : (int)$n['pages']),
                        $genreCol,
                        (string)$n['level'],
                        (string)$n['binding'],
                        (string)$n['size'],
                        (string)$n['description'],
                        (int)$n['cover_index'],
                        $now,
                    ]
                );
            }
        });
        $log[] = 'کاتالوگ: ' . count($novels) . ' رمان انگلیسی وارد شد.';
    } else {
        $log[] = 'کاتالوگ از قبل ' . $existingNovels . ' رمان داشت؛ ورود مجدد انجام نشد.';
    }

    /* ---------- ۳) اسلایدها ---------- */
    if ((int)$db->fetchValue('SELECT COUNT(*) FROM banners') === 0) {
        $banners = json_decode((string)@file_get_contents(KB_ROOT . '/data/banners.json'), true);
        if (is_array($banners) && count($banners) > 0) {
            $db->transaction(function ($db) use ($banners, $now) {
                foreach ($banners as $b) {
                    $db->insert(
                        'INSERT INTO banners (kicker, title, subtitle, btn, link, image, theme, active, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                        [
                            (string)($b['kicker'] ?? ''),
                            (string)($b['title'] ?? ''),
                            (string)($b['subtitle'] ?? ''),
                            (string)($b['btn'] ?? ''),
                            (string)($b['link'] ?? ''),
                            (string)($b['image'] ?? ''),
                            (string)($b['theme'] ?? 'blue'),
                            !empty($b['active']) ? 1 : 0,
                            (int)($b['sort_order'] ?? 0),
                            $now,
                            $now,
                        ]
                    );
                }
            });
            $log[] = 'اسلایدر: ' . count($banners) . ' اسلاید ساخته شد.';
        }
    } else {
        $log[] = 'اسلایدر از قبل داده داشت؛ تغییری نکرد.';
    }

    /* ---------- ۴) مقالات مجله ---------- */
    if ((int)$db->fetchValue('SELECT COUNT(*) FROM blog_posts') === 0) {
        $posts = json_decode((string)@file_get_contents(KB_ROOT . '/data/blog.json'), true);
        if (is_array($posts) && count($posts) > 0) {
            $db->transaction(function ($db) use ($posts, $now) {
                foreach ($posts as $p) {
                    $body = (isset($p['body']) && is_array($p['body'])) ? array_values($p['body']) : [];
                    $db->insert(
                        'INSERT INTO blog_posts (slug, title, cat, date_label, read_time, grad, excerpt, body, published, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                        [
                            (string)($p['slug'] ?? ''),
                            (string)($p['title'] ?? ''),
                            (string)($p['cat'] ?? ''),
                            (string)($p['date'] ?? ''),
                            (string)($p['readTime'] ?? ''),
                            (string)($p['grad'] ?? ''),
                            (string)($p['excerpt'] ?? ''),
                            json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                            !empty($p['published']) ? 1 : 0,
                            $now,
                            $now,
                        ]
                    );
                }
            });
            $log[] = 'مجله: ' . count($posts) . ' مقاله ساخته شد.';
        }
    } else {
        $log[] = 'مقالات مجله از قبل داده داشتند؛ تغییری نکرد.';
    }

    /* ---------- ۵) تنظیمات پیش‌فرض ---------- */
    $settingsAdded = 0;
    foreach (kb_install_default_settings() as $name => $value) {
        $exists = $db->fetch('SELECT name FROM settings WHERE name = ? LIMIT 1', [$name]);
        if (!$exists) {
            $db->insert('INSERT INTO settings (name, value, updated_at) VALUES (?, ?, ?)', [$name, $value, $now]);
            $settingsAdded++;
        }
    }
    $log[] = 'تنظیمات: ' . $settingsAdded . ' کلید پیش‌فرض ذخیره شد (قیمت سیم‌کشی ۱۵۰٬۰۰۰، ارسال ۴۹٬۰۰۰، سقف ارسال رایگان ۱٬۵۰۰٬۰۰۰ تومان).';

    /* ---------- ۶) حساب مدیر اولیه ---------- */
    $inst = isset($config['install']) && is_array($config['install']) ? $config['install'] : [];
    $adminId = trim((string)($inst['admin_identifier'] ?? 'admin'));
    if ($adminId === '') {
        $adminId = 'admin';
    }
    $adminPass = (string)($inst['admin_password'] ?? 'admin');
    if ($adminPass === '') {
        $adminPass = 'admin';
    }
    $adminName = trim((string)($inst['admin_name'] ?? 'مدیر کوکوبوک'));
    if ($adminName === '') {
        $adminName = 'مدیر کوکوبوک';
    }

    $admin = $db->fetch('SELECT id, role FROM users WHERE identifier = ? LIMIT 1', [$adminId]);
    if (!$admin) {
        $db->insert(
            "INSERT INTO users (name, identifier, password_hash, role, tag, note, created_at) VALUES (?, ?, ?, 'admin', NULL, NULL, ?)",
            [$adminName, $adminId, password_hash($adminPass, PASSWORD_DEFAULT), $now]
        );
        $log[] = 'حساب مدیر اولیه ساخته شد: ' . $adminId;
    } elseif ((string)$admin['role'] !== 'admin') {
        throw new RuntimeException('شناسهٔ مدیر («' . $adminId . '») از قبل برای یک کاربر عادی ثبت شده است؛ در بخش install همین config.php شناسهٔ دیگری بگذارید.');
    } else {
        $log[] = 'حساب مدیر از قبل وجود داشت؛ رمز آن تغییر نکرد.';
    }

    /* ---------- ۷) قفل نصب ---------- */
    $lockData = json_encode([
        'installed_at' => date('c'),
        'driver'       => $driver,
        'novels'       => (int)$db->fetchValue('SELECT COUNT(*) FROM novels'),
        'app'          => 'kokobook-php',
        'version'      => 1,
    ], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    $lockWritten = (@fwrite($lockHandle, (string)$lockData) !== false);
    @fflush($lockHandle);
    @fclose($lockHandle);
    if ($lockWritten) {
        $log[] = 'فایل قفل installed.lock نوشته شد؛ نصب‌کننده دیگر اجرا نمی‌شود.';
    }

    return [
        'log'              => $log,
        'lock_written'     => $lockWritten,
        'admin_identifier' => $adminId,
        'admin_password'   => $adminPass,
    ];
}

/**
 * اجرای کامل نصب؛ فایل قفل را به‌صورت اتمیک تصاحب می‌کند تا دو درخواست هم‌زمان
 * نتوانند هر دو نصب را اجرا کنند.
 */
function kb_install_run(array $config)
{
    $lockFile = $GLOBALS['kb_lock_file'];
    $already = 'این برنامه قبلاً نصب شده است (فایل installed.lock وجود دارد). برای نصب مجدد ابتدا installed.lock را حذف کنید.';
    if (is_file($lockFile)) {
        throw new RuntimeException($already);
    }
    $lockHandle = @fopen($lockFile, 'x');
    if ($lockHandle === false) {
        throw new RuntimeException($already);
    }
    try {
        return kb_install_execute($config, $lockHandle);
    } catch (Throwable $e) {
        @fclose($lockHandle);
        if (is_file($lockFile) && @filesize($lockFile) === 0) {
            @unlink($lockFile);
        }
        throw $e;
    }
}

/* =====================================================================
   حالت خط فرمان (CLI): php install.php
   ===================================================================== */

if ($GLOBALS['kb_is_cli']) {
    if (is_file($GLOBALS['kb_lock_file'])) {
        fwrite(STDOUT, "Already installed: installed.lock exists.\nTo reinstall, delete installed.lock and the database first.\n");
        exit(1);
    }
    try {
        $config = kb_config();
        $checks = kb_install_checks($config);
        foreach ($checks as $c) {
            if (!$c['ok']) {
                fwrite(STDERR, 'CHECK FAILED: ' . $c['label'] . ' — ' . $c['detail'] . "\n");
                exit(1);
            }
        }
        $result = kb_install_run($config);
        foreach ($result['log'] as $line) {
            fwrite(STDOUT, '- ' . $line . "\n");
        }
        fwrite(STDOUT, "DONE. Admin: " . $result['admin_identifier'] . " / " . $result['admin_password'] . "\n");
        fwrite(STDOUT, "Delete install.php after setup.\n");
        exit(0);
    } catch (Throwable $e) {
        fwrite(STDERR, 'INSTALL FAILED: ' . $e->getMessage() . "\n");
        exit(1);
    }
}

/* =====================================================================
   حالت وب: صفحهٔ نصب
   ===================================================================== */

header('Content-Type: text/html; charset=utf-8');
header('X-Frame-Options: DENY');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store, no-cache, must-revalidate');
header('Referrer-Policy: same-origin');

$locked = is_file($GLOBALS['kb_lock_file']);
if ($locked) {
    http_response_code(403);
}
$result = null;
$error = null;
$checks = [];
$config = null;
$failedChecks = 0;

if (!$locked) {
    try {
        $config = kb_config();
        $checks = kb_install_checks($config);
        $allOk = true;
        foreach ($checks as $c) {
            if (!$c['ok']) {
                $allOk = false;
                $failedChecks++;
            }
        }
        if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST' && $allOk) {
            @set_time_limit(120);
            @ignore_user_abort(true);
            try {
                $result = kb_install_run($config);
            } catch (Throwable $e) {
                $error = $e->getMessage();
                http_response_code(500);
            }
        }
    } catch (Throwable $e) {
        $error = $e->getMessage();
    }
}

$driver = $config ? strtolower((string)($config['db_driver'] ?? 'sqlite')) : '';
$adminIdShown = ($config && isset($config['install']['admin_identifier'])) ? (string)$config['install']['admin_identifier'] : 'admin';
$adminPassRaw = ($config && isset($config['install']['admin_password'])) ? (string)$config['install']['admin_password'] : 'admin';
/* رمز واقعی فقط وقتی نمایش داده می‌شود که همان پیش‌فرض «admin» باشد؛ رمز دلخواه config.php از دید بازدیدکننده پنهان می‌ماند */
$adminPassShown = ($adminPassRaw === 'admin') ? 'admin' : '•••••• (مقدار config.php)';
?>
<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>نصب کوکوبوک</title>
<style>
  :root { --ink:#13203c; --muted:#5b6880; --line:#dfe6f2; --bg:#f2f6fd; --blue:#1c61e7; --green:#0f8a4b; --red:#c62828; --amber:#a15c00; }
  * { box-sizing: border-box; }
  body { margin:0; padding:28px 14px; background:linear-gradient(180deg,#e9f0fc,#f7f9fe); color:var(--ink);
         font-family: Tahoma, "Segoe UI", "Vazirmatn", Arial, sans-serif; line-height:1.9; font-size:14px; }
  .card { max-width:760px; margin:0 auto; background:#fff; border:1px solid var(--line); border-radius:20px;
          box-shadow:0 18px 50px rgba(19,32,60,.10); padding:26px 24px; }
  .brand { display:flex; align-items:center; gap:10px; margin-bottom:4px; }
  .brand .dot { width:42px; height:42px; border-radius:13px; background:linear-gradient(135deg,#1c61e7,#7db0ff); color:#fff;
                display:flex; align-items:center; justify-content:center; font-size:22px; font-weight:900; }
  h1 { font-size:21px; margin:0; }
  .sub { color:var(--muted); font-size:12.5px; margin:2px 0 18px; }
  table { width:100%; border-collapse:collapse; margin:10px 0 16px; font-size:13px; }
  th, td { text-align:right; padding:8px 10px; border-bottom:1px solid var(--line); vertical-align:top; }
  th { color:var(--muted); font-weight:700; font-size:12px; width:36%; }
  .ok { color:var(--green); font-weight:800; }
  .bad { color:var(--red); font-weight:800; }
  .msg { border-radius:14px; padding:12px 14px; margin:12px 0; font-size:13px; }
  .msg.err { background:#fdeeee; border:1px solid #f3c4c4; color:#8e1b1b; }
  .msg.ok { background:#eafaf1; border:1px solid #b9e5cc; color:#0c5f36; }
  .msg.warn { background:#fff6e6; border:1px solid #f3d7a4; color:#7a4a00; }
  .msg.info { background:#eef4ff; border:1px solid #cbdcff; color:#1b3f8f; }
  code, .en { direction:ltr; unicode-bidi:embed; font-family: Consolas, Menlo, monospace; font-size:12.5px; }
  code { background:#f1f4fa; padding:1px 6px; border-radius:6px; }
  .btn { display:inline-block; border:0; cursor:pointer; background:linear-gradient(135deg,#1c61e7,#3c7bf0); color:#fff;
         font-family:inherit; font-size:15px; font-weight:800; padding:13px 30px; border-radius:14px; box-shadow:0 10px 22px rgba(28,97,231,.28); }
  .btn:disabled { opacity:.5; cursor:not-allowed; box-shadow:none; }
  ul { margin:8px 0; padding-right:20px; }
  li { margin:3px 0; }
  .kbd { background:#13203c; color:#fff; border-radius:8px; padding:2px 9px; font-family:Consolas,monospace; direction:ltr; display:inline-block; }
  .cred { display:flex; gap:10px; flex-wrap:wrap; margin:10px 0; }
  .cred span { background:#13203c; color:#fff; border-radius:10px; padding:6px 14px; font-family:Consolas,monospace; direction:ltr; }
  .step { font-weight:800; color:var(--blue); margin-top:14px; }
  .foot { color:var(--muted); font-size:11.5px; margin-top:18px; text-align:center; }
</style>
</head>
<body>
<div class="card">

<?php if ($locked): ?>

  <div class="brand"><span class="dot">ک</span><div><h1>کوکوبوک نصب شده است</h1></div></div>
  <p class="sub">این نصب‌کننده قفل است</p>
  <div class="msg warn">
    فایل <code>installed.lock</code> در پوشهٔ برنامه وجود دارد؛ بنابراین <code>install.php</code> دیگر اجرا نمی‌شود
    و داده‌های فروشگاه شما محفوظ است.
  </div>
  <div class="step">✅ کار بعدی چیست؟</div>
  <ul>
    <li>اگر هنوز نصب را کامل نکرده‌اید، فایل <code>install.php</code> را از هاست <b>حذف کنید</b>.</li>
    <li>از مسیر <code>api/novels.php?per_page=1</code> سلامت API را بررسی کنید.</li>
    <li>با <code>api/auth.php?action=login</code> وارد شوید و رمز مدیر را عوض کنید (راهنما در <code>DEPLOY-FA.md</code>).</li>
  </ul>
  <div class="msg info">برای نصب مجدد (پایگاه دادهٔ خالی و حذف داده‌های فعلی): ابتدا <code>installed.lock</code> و جداول پایگاه داده را پاک کنید، سپس <code>install.php</code> را دوباره اجرا کنید.</div>

<?php elseif ($result !== null): ?>

  <div class="brand"><span class="dot">ک</span><div><h1>🎉 نصب کوکوبوک کامل شد</h1></div></div>
  <p class="sub">فروشگاه شما آماده است</p>

  <div class="msg ok">
    <b>گزارش نصب:</b>
    <ul>
      <?php foreach ($result['log'] as $line): ?><li><?= ih($line) ?></li><?php endforeach; ?>
    </ul>
  </div>

  <?php if (!$result['lock_written']): ?>
    <div class="msg err">
      نصب انجام شد اما فایل <code>installed.lock</code> نوشته نشد (پوشهٔ اصلی قابل نوشتن نیست).
      <b>همین حالا فایل <code>install.php</code> را حذف کنید</b> تا کسی نتواند نصب را تکرار کند.
    </div>
  <?php endif; ?>

  <div class="msg warn">
    <b>⚠ مهم — رمز مدیر:</b> حساب مدیر با این مشخصات ساخته شد:
    <div class="cred"><span>username: <?= ih($result['admin_identifier']) ?></span><span>password: <?= ih($result['admin_password'] === 'admin' ? 'admin' : '•••••• (همان مقدار config.php)') ?></span></div>
    <?php if ($result['admin_password'] === 'admin'): ?>
      رمز فعلی همان رمز پیش‌فرض <code>admin</code> است؛ <b>فوراً</b> آن را عوض کنید.
    <?php else: ?>
      رمز همان مقدار <code>admin_password</code> است که پیش از نصب در <code>config.php</code> گذاشته بودید.
    <?php endif; ?>
  </div>

  <div class="step">۱) رمز مدیر را فوراً عوض کنید</div>
  <p>
    با مرورگر یا <code>curl</code> وارد شوید و سپس رمز را تغییر دهید (نمونهٔ کامل در <code>DEPLOY-FA.md</code>):
  </p>
  <ul>
    <li><code>POST api/auth.php?action=login</code> با بدنهٔ <code>{"identifier":"<?= ih($result['admin_identifier']) ?>","password":"..."}</code></li>
    <li><code>POST api/auth.php?action=change_password</code> با بدنهٔ <code>{"current_password":"...","new_password":"..."}</code></li>
  </ul>

  <div class="step">۲) فایل install.php را حذف کنید</div>
  <p>در File Manager هاست (cPanel یا DirectAdmin) همین فایل <code>install.php</code> را پاک کنید. فایل <code>installed.lock</code> را نگه دارید؛ قفل امنیتی نصب است.</p>

  <div class="step">۳) تست کنید</div>
  <p>این آدرس‌ها را در مرورگر باز کنید: <code>api/novels.php?per_page=2</code> و <code>api/content.php</code></p>

  <div class="foot">کوکوبوک — نسخهٔ PHP • برای راهنمای گام‌به‌گام فایل DEPLOY-FA.md را ببینید</div>

<?php else: ?>

  <div class="brand"><span class="dot">ک</span><div><h1>نصب کوکوبوک</h1></div><div class="sub" style="margin:0">فروشگاه رمان‌های انگلیسی</div></div>
  <p class="sub">این صفحه فقط یک بار جداول پایگاه داده را می‌سازد، ۸۰۰ رمان را وارد می‌کند، اسلایدها و مقالات اولیه را می‌سازد و حساب مدیر را ایجاد می‌کند.</p>

  <?php if ($error !== null): ?>
    <div class="msg err"><b>خطا:</b> <?= ih($error) ?></div>
  <?php endif; ?>

  <table>
    <thead><tr><th>پیش‌نیاز</th><th>وضعیت</th></tr></thead>
    <tbody>
      <?php foreach ($checks as $c): ?>
        <tr>
          <td><?= ih($c['label']) ?></td>
          <td>
            <span class="<?= $c['ok'] ? 'ok' : 'bad' ?>"><?= $c['ok'] ? '✔ آماده' : '✖ نیاز به اصلاح' ?></span>
            <div style="color:var(--muted);font-size:12px"><?= ih($c['detail']) ?></div>
          </td>
        </tr>
      <?php endforeach; ?>
      <tr>
        <td>درایور پایگاه داده</td>
        <td>
          <span class="en"><?= ih($driver === '' ? '?' : $driver) ?></span>
          <?php if ($driver === 'sqlite'): ?>
            <div style="color:var(--amber);font-size:12px">حالت پیش‌فرض/آزمایشی. برای هاست واقعی در <code>config.php</code> مقدار <code>db_driver</code> را <code>mysql</code> بگذارید و مشخصات دیتابیس را وارد کنید (DEPLOY-FA.md).</div>
          <?php else: ?>
            <div style="color:var(--green);font-size:12px">حالت MySQL — مناسب هاست اشتراکی</div>
          <?php endif; ?>
        </td>
      </tr>
      <tr>
        <td>حساب مدیر اولیه</td>
        <td><span class="en"><?= ih($adminIdShown) ?></span> / <span class="en"><?= ih($adminPassShown) ?></span></td>
      </tr>
    </tbody>
  </table>

  <?php if ($adminPassRaw === 'admin'): ?>
    <div class="msg warn">
      ⚠ رمز مدیر اولیه همان <code>admin</code> پیش‌فرض است. می‌توانید قبل از نصب، مقدار <code>admin_password</code> را در بخش <code>install</code> فایل <code>config.php</code> عوض کنید؛ بعد از نصب هم حتماً رمز را تغییر دهید.
    </div>
  <?php endif; ?>

  <form method="post" action="">
    <button type="submit" class="btn"<?= $failedChecks > 0 ? ' disabled' : '' ?>>🚀 نصب کوکوبوک</button>
  </form>

  <?php if ($failedChecks > 0): ?>
    <div class="msg err">ابتدا موارد قرمزرنگ بالا را اصلاح کنید و این صفحه را دوباره باز کنید.</div>
  <?php endif; ?>

  <div class="msg info">
    بعد از پایان نصب: رمز مدیر را عوض کنید و فایل <code>install.php</code> را حذف کنید. راهنمای کامل: <code>DEPLOY-FA.md</code>
  </div>

  <div class="foot">کوکوبوک — نصب‌کنندهٔ یک‌مرحله‌ای • پس از نصب فایل installed.lock ساخته می‌شود</div>

<?php endif; ?>

</div>
</body>
</html>
