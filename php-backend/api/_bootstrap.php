<?php
/**
 * کوکوبوک — بوت‌استرپ مشترک API
 * -------------------------------------------------------------
 * این فایل با .htaccess از دسترسی مستقیم مسدود است و فقط توسط فایل‌های
 * داخل پوشهٔ api/ صدا زده می‌شود. وظایف:
 *   - بارگذاری config و لایهٔ پایگاه داده (db.php)
 *   - سربرگ‌های امنیتی، CORS اختیاری، مدیریت خطای یکسان با JSON
 *   - نشست امن HttpOnly / SameSite=Lax
 *   - اعتبارسنجی ورودی، احراز هویت و نقش مدیر
 */

if (!defined('KB_ROOT')) {
    define('KB_ROOT', dirname(__DIR__));
}

require_once KB_ROOT . '/db.php';

error_reporting(E_ALL);
ini_set('display_errors', '0');
ini_set('log_errors', '1');
mb_internal_encoding('UTF-8');
date_default_timezone_set((string)kb_config('timezone', 'Asia/Tehran'));

/* =====================================================================
   خطاها و پاسخ‌ها
   ===================================================================== */

class ApiError extends Exception
{
    /** @var int */
    public $status;
    /** @var string */
    public $errorCode;
    /** @var array */
    public $fields;
    /** @var array */
    public $headers;

    public function __construct($status, $errorCode, $message, array $fields = [], array $headers = [])
    {
        parent::__construct($message);
        $this->status = (int)$status;
        $this->errorCode = (string)$errorCode;
        $this->fields = $fields;
        $this->headers = $headers;
    }
}

/** پرتاب خطای API با ساختار یکسان */
function kb_fail($status, $code, $message, array $fields = [], array $headers = [])
{
    throw new ApiError($status, $code, $message, $fields, $headers);
}

/** ارسال پاسخ موفق و پایان اجرا: {"ok":true,"data":...} */
function kb_ok($data = null, $status = 200)
{
    http_response_code($status);
    if (!headers_sent()) {
        header('Content-Type: application/json; charset=utf-8');
    }
    echo kb_json_encode(['ok' => true, 'data' => $data]);
    exit;
}

/** ارسال پاسخ خطا و پایان اجرا: {"ok":false,"error":{...}} */
function kb_error_response($status, $code, $message, array $fields = [])
{
    http_response_code($status);
    if (!headers_sent()) {
        header('Content-Type: application/json; charset=utf-8');
    }
    $error = ['code' => (string)$code, 'message' => (string)$message];
    if (!empty($fields)) {
        $error['fields'] = $fields;
    }
    echo kb_json_encode(['ok' => false, 'error' => $error]);
    exit;
}

function kb_json_encode($value)
{
    return json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
}

/**
 * اجرای هندلر endpoint با مدیریت کامل خطاها.
 * هر endpoint در انتها این را صدا می‌زند: kb_run(function () { ... });
 */
function kb_run($handler)
{
    try {
        if (!is_file(KB_ROOT . '/installed.lock')) {
            kb_fail(503, 'not_installed', 'سیستم هنوز نصب نشده است. ابتدا install.php را در مرورگر اجرا کنید.');
        }
        kb_guard_origin();
        call_user_func($handler);
        // اگر هندلر چیزی برنگرداند و خروجی نداشته باشد، خطای داخلی تلقی می‌شود
        if (!headers_sent()) {
            kb_fail(500, 'empty_response', 'پاسخ سرور خالی بود.');
        }
    } catch (ApiError $e) {
        foreach ($e->headers as $h) {
            if (!headers_sent()) {
                header($h);
            }
        }
        kb_error_response($e->status, $e->errorCode, $e->getMessage(), $e->fields);
    } catch (PDOException $e) {
        error_log('[kokobook] PDOException: ' . $e->getMessage());
        $msg = kb_config('debug', false) ? 'خطای پایگاه داده: ' . $e->getMessage() : 'خطای داخلی سرور رخ داد؛ لطفاً دوباره تلاش کنید.';
        kb_error_response(500, 'server_error', $msg);
    } catch (Throwable $e) {
        error_log('[kokobook] ' . get_class($e) . ': ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
        $msg = kb_config('debug', false) ? $e->getMessage() . ' @ ' . basename($e->getFile()) . ':' . $e->getLine() : 'خطای داخلی سرور رخ داد؛ لطفاً دوباره تلاش کنید.';
        kb_error_response(500, 'server_error', $msg);
    }
}

/* =====================================================================
   HTTP: متد، ورودی، مبدأ، CORS
   ===================================================================== */

function kb_is_https()
{
    if (!empty($_SERVER['HTTPS']) && strtolower((string)$_SERVER['HTTPS']) !== 'off') {
        return true;
    }
    if ((int)($_SERVER['SERVER_PORT'] ?? 0) === 443) {
        return true;
    }
    if (strtolower((string)($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https') {
        return true;
    }
    return false;
}

function kb_method()
{
    $m = strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET'));
    $override = strtoupper((string)($_SERVER['HTTP_X_HTTP_METHOD_OVERRIDE'] ?? ''));
    if ($m === 'POST' && in_array($override, ['PUT', 'PATCH', 'DELETE'], true)) {
        return $override;
    }
    return $m;
}

function kb_require_method($allowed)
{
    $allowed = is_array($allowed) ? $allowed : [$allowed];
    $m = kb_method();
    if (!in_array($m, $allowed, true)) {
        kb_fail(405, 'method_not_allowed', 'این متد HTTP برای این آدرس مجاز نیست.', [], ['Allow: ' . implode(', ', $allowed)]);
    }
}

/** بدنهٔ درخواست به‌صورت آرایه (JSON یا فرم) */
function kb_body()
{
    static $body = null;
    if ($body !== null) {
        return $body;
    }
    $body = [];
    $method = strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET'));
    $raw = file_get_contents('php://input');
    if ($raw !== false && strlen($raw) > 2097152) {
        kb_fail(413, 'payload_too_large', 'حجم بدنهٔ درخواست بیش از حد مجاز است.');
    }
    $ct = strtolower((string)($_SERVER['CONTENT_TYPE'] ?? ''));

    if ($raw !== false && $raw !== '' && (strpos($ct, 'application/json') !== false || strpos($ct, '+json') !== false)) {
        $decoded = json_decode($raw, true);
        if (!is_array($decoded)) {
            kb_fail(400, 'invalid_json', 'بدنهٔ درخواست باید یک شیء JSON معتبر باشد.');
        }
        $body = $decoded;
        return $body;
    }
    if ($raw !== false && $raw !== '' && in_array($method, ['PUT', 'PATCH', 'DELETE'], true)) {
        if (strpos($ct, 'application/x-www-form-urlencoded') !== false) {
            $parsed = [];
            parse_str($raw, $parsed);
            $body = is_array($parsed) ? $parsed : [];
            return $body;
        }
        // بعضی کلاینت‌ها بدون Content-Type درست، JSON می‌فرستند
        $decoded = json_decode($raw, true);
        if (is_array($decoded)) {
            $body = $decoded;
            return $body;
        }
    }
    if (!empty($_POST) && is_array($_POST)) {
        $body = $_POST;
    }
    return $body;
}

/** مقدار از بدنهٔ درخواست */
function kb_in($key, $default = null)
{
    $b = kb_body();
    return array_key_exists($key, $b) ? $b[$key] : $default;
}

/** آیا کلید در بدنهٔ درخواست آمده است؟ */
function kb_has_in($key)
{
    $b = kb_body();
    return array_key_exists($key, $b);
}

/** مقدار از query string */
function kb_get($key, $default = null)
{
    return array_key_exists($key, $_GET) ? $_GET[$key] : $default;
}

/** اولین مقدار موجود: بدنه (به ترتیب کلیدها) سپس query string */
function kb_first(array $keys, $default = null)
{
    $b = kb_body();
    foreach ($keys as $k) {
        if (array_key_exists($k, $b) && $b[$k] !== null) {
            return $b[$k];
        }
    }
    foreach ($keys as $k) {
        if (array_key_exists($k, $_GET) && $_GET[$k] !== null) {
            return $_GET[$k];
        }
    }
    return $default;
}

/** مبدأ درخواست اگر در لیست مجاز CORS باشد */
function kb_cors_origin()
{
    $origin = (string)($_SERVER['HTTP_ORIGIN'] ?? '');
    if ($origin === '') {
        return null;
    }
    $sec = kb_config('security', []);
    $list = isset($sec['cors_origins']) && is_array($sec['cors_origins']) ? $sec['cors_origins'] : [];
    $norm = strtolower(rtrim(trim($origin), '/'));
    foreach ($list as $allowed) {
        if ($allowed !== '' && strtolower(rtrim(trim((string)$allowed), '/')) === $norm) {
            return $origin;
        }
    }
    return null;
}

/** SameSite کوکی نشست: Lax به‌صورت پیش‌فرض؛ فقط برای CORS مجاز روی HTTPS مقدار None */
function kb_samesite()
{
    if (kb_cors_origin() !== null && kb_is_https()) {
        return 'None';
    }
    return 'Lax';
}

/**
 * محافظت CSRF: درخواست‌های تغییردهنده (POST/PUT/PATCH/DELETE) که مرورگر
 * با Origin/Referer دامنهٔ دیگری می‌فرستد رد می‌شوند. کلاینت‌های غیرمرورگری
 * (مثل curl) هدر Origin ندارند و مشکلی ندارند.
 */
function kb_guard_origin()
{
    $m = kb_method();
    if (in_array($m, ['GET', 'HEAD', 'OPTIONS'], true)) {
        return;
    }
    if (kb_cors_origin() !== null) {
        return;
    }
    /* مرورگرهای جدید حتی بدون Origin در درخواست‌های بین‌سایتی این سربرگ را می‌فرستند */
    $sfs = strtolower((string)($_SERVER['HTTP_SEC_FETCH_SITE'] ?? ''));
    if ($sfs === 'cross-site') {
        kb_fail(403, 'bad_origin', 'درخواست از مبدأ نامعتبر رد شد.');
    }
    $origin = (string)($_SERVER['HTTP_ORIGIN'] ?? '');
    $referer = (string)($_SERVER['HTTP_REFERER'] ?? '');
    $target = $origin !== '' ? $origin : $referer;
    if ($target === '') {
        return; // کلاینت غیرمرورگری مثل curl که هدر مبدأ ندارد
    }
    /* Origin: null (iframe سندباکس‌شده یا دامنهٔ ناشناس) یا مقدار بدون میزبان همیشه رد می‌شود */
    if ($target === 'null') {
        kb_fail(403, 'bad_origin', 'درخواست از مبدأ نامعتبر رد شد.');
    }
    $host = parse_url($target, PHP_URL_HOST);
    if (!$host) {
        kb_fail(403, 'bad_origin', 'درخواست از مبدأ نامعتبر رد شد.');
    }
    $hostHeader = strtolower((string)($_SERVER['HTTP_HOST'] ?? ''));
    $hostOnly = preg_replace('/:\d+$/', '', $hostHeader);
    if (strtolower($host) !== $hostOnly) {
        kb_fail(403, 'bad_origin', 'درخواست از مبدأ نامعتبر رد شد.');
    }
}

/** اجرای اولیه: سربرگ‌ها، CORS و پاسخ به preflight */
function kb_boot()
{
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header('Referrer-Policy: same-origin');
    header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
    header('Pragma: no-cache');

    $origin = kb_cors_origin();
    if ($origin !== null) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Vary: Origin');
        header('Access-Control-Allow-Credentials: true');
        header('Access-Control-Allow-Headers: Content-Type, X-Requested-With, X-HTTP-Method-Override');
        header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
        header('Access-Control-Max-Age: 600');
    }
    if (strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? '')) === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
}

/* =====================================================================
   نشست امن
   ===================================================================== */

function kb_session_start()
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    $remember = !empty($_COOKIE['kb_rmb']);
    $scfg = kb_config('session', []);
    $days = max(1, (int)($scfg['remember_days'] ?? 30));
    $minutes = max(5, (int)($scfg['lifetime_minutes'] ?? 120));
    $gc = $remember ? $days * 86400 : $minutes * 60;

    @ini_set('session.gc_maxlifetime', (string)$gc);
    @ini_set('session.use_strict_mode', '1');
    @ini_set('session.use_only_cookies', '1');
    @ini_set('session.cookie_httponly', '1');

    session_name((string)($scfg['name'] ?? 'KB_SESSION'));
    session_set_cookie_params([
        'lifetime' => $remember ? $days * 86400 : 0,
        'path'     => '/',
        'secure'   => kb_is_https(),
        'httponly' => true,
        'samesite' => kb_samesite(),
    ]);
    session_start();
}

/**
 * اعمال گزینهٔ «مرا به خاطر بسپار» بعد از ورود موفق (باید بعد از
 * session_regenerate_id صدا زده شود تا کوکی نشست جدید را حمل کند).
 */
function kb_apply_remember($remember)
{
    $scfg = kb_config('session', []);
    $days = max(1, (int)($scfg['remember_days'] ?? 30));
    $opts = [
        'path'     => '/',
        'secure'   => kb_is_https(),
        'httponly' => true,
        'samesite' => kb_samesite(),
    ];
    if ($remember) {
        $exp = time() + $days * 86400;
        setcookie(session_name(), session_id(), ['expires' => $exp] + $opts);
        setcookie('kb_rmb', '1', ['expires' => $exp] + $opts);
    } else {
        setcookie(session_name(), session_id(), ['expires' => 0] + $opts);
        setcookie('kb_rmb', '', ['expires' => time() - 3600] + $opts);
    }
}

function kb_session_destroy()
{
    kb_session_start();
    $_SESSION = [];
    $p = session_get_cookie_params();
    $opts = [
        'expires'  => time() - 42000,
        'path'     => !empty($p['path']) ? $p['path'] : '/',
        'secure'   => kb_is_https(),
        'httponly' => true,
        'samesite' => kb_samesite(),
    ];
    if (!empty($p['domain'])) {
        $opts['domain'] = $p['domain'];
    }
    setcookie(session_name(), '', $opts);
    setcookie('kb_rmb', '', [
        'expires'  => time() - 42000,
        'path'     => '/',
        'secure'   => kb_is_https(),
        'httponly' => true,
        'samesite' => kb_samesite(),
    ]);
    session_destroy();
}

/* =====================================================================
   احراز هویت
   ===================================================================== */

/**
 * کاربر واردشدهٔ فعلی (ردیف کامل users) یا null.
 * نشست فقط شناسهٔ کاربر (kb_uid) را نگه می‌دارد؛ نقش و اطلاعات هر بار از
 * پایگاه داده خوانده می‌شود تا تغییر نقش/حذف حساب فوراً اعمال شود.
 */
function kb_current_user($reload = false)
{
    static $user = false; // false = بارگذاری نشده | null = مهمان
    if ($reload) {
        $user = false;
    }
    if ($user !== false) {
        return $user;
    }
    $user = null;
    kb_session_start();
    if (!empty($_SESSION['kb_uid'])) {
        $row = db()->fetch(
            'SELECT id, name, identifier, password_hash, role, tag, note, created_at FROM users WHERE id = ? LIMIT 1',
            [(int)$_SESSION['kb_uid']]
        );
        if ($row) {
            $user = $row;
        } else {
            unset($_SESSION['kb_uid']);
        }
    }
    return $user;
}

function kb_require_login()
{
    $u = kb_current_user();
    if (!$u) {
        kb_fail(401, 'unauthenticated', 'برای این کار باید ابتدا وارد حساب کاربری شوید.');
    }
    return $u;
}

function kb_require_admin()
{
    $u = kb_require_login();
    if ((string)$u['role'] !== 'admin') {
        kb_fail(403, 'forbidden', 'این بخش فقط برای مدیر فروشگاه در دسترس است.');
    }
    return $u;
}

function kb_user_out(array $row)
{
    return [
        'id'         => (int)$row['id'],
        'name'       => (string)$row['name'],
        'identifier' => (string)$row['identifier'],
        'role'       => (string)$row['role'],
        'created_at' => (string)$row['created_at'],
    ];
}

/* =====================================================================
   اعتبارسنجی و پاک‌سازی ورودی
   ===================================================================== */

/** تبدیل ارقام فارسی/عربی به ASCII */
function kb_en_digits($s)
{
    $s = (string)$s;
    return strtr($s, [
        '۰' => '0', '۱' => '1', '۲' => '2', '۳' => '3', '۴' => '4', '۵' => '5', '۶' => '6', '۷' => '7', '۸' => '8', '۹' => '9',
        '٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9',
    ]);
}

/** تبدیل ارقام ASCII به فارسی (برای متن‌های نمایشی مثل تاریخ شمسی) */
function kb_fa_digits($s)
{
    return strtr((string)$s, ['0' => '۰', '1' => '۱', '2' => '۲', '3' => '۳', '4' => '۴', '5' => '۵', '6' => '۶', '7' => '۷', '8' => '۸', '9' => '۹']);
}

/** متن تمیز: حذف کاراکترهای کنترلی، یکدست‌سازی فاصله‌ها (اختیاری: حفظ خطوط جدید) */
function kb_str($v, $multiline = false)
{
    if (is_array($v) || is_object($v)) {
        return '';
    }
    if (is_bool($v)) {
        $v = $v ? '1' : '';
    }
    $s = (string)$v;
    if (!mb_check_encoding($s, 'UTF-8')) {
        $s = mb_convert_encoding($s, 'UTF-8', 'UTF-8');
    }
    $s = str_replace(["\r\n", "\r"], "\n", $s);
    $s = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $s);
    if ($multiline) {
        $s = preg_replace('/[ \t]+/u', ' ', $s);
        $s = preg_replace('/\n{3,}/', "\n\n", $s);
        return trim($s);
    }
    $s = preg_replace('/\s+/u', ' ', $s);
    return trim($s);
}

/** طول کاراکتری (نه بایتی) */
function kb_len($s)
{
    return function_exists('mb_strlen') ? mb_strlen($s, 'UTF-8') : strlen($s);
}

/** نرمال‌سازی شمارهٔ موبایل ایرانی (کپی رفتار فرانت‌اند) */
function kb_norm_phone($s)
{
    $p = preg_replace('/[^0-9+]/', '', kb_en_digits((string)$s));
    $p = preg_replace('/^\+98/', '0', $p);
    $p = preg_replace('/^0098/', '0', $p);
    if (preg_match('/^98\d{10}$/', $p)) {
        $p = '0' . substr($p, 2);
    }
    if (preg_match('/^9\d{9}$/', $p)) {
        $p = '0' . $p;
    }
    return (string)$p;
}

/** شناسهٔ ورود: ایمیل (حروف کوچک) یا موبایل نرمال‌شده یا نام کاربری ساده (مثل admin) */
function kb_norm_identifier($s)
{
    $s = trim((string)$s);
    if ($s === '') {
        return '';
    }
    if (strpos($s, '@') !== false) {
        return strtolower($s);
    }
    $p = kb_norm_phone($s);
    if ($p !== '') {
        return $p;
    }
    return strtolower($s);
}

function kb_valid_email($s)
{
    return (bool)preg_match('/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/u', $s) && filter_var($s, FILTER_VALIDATE_EMAIL) !== false;
}

/** تبدیل ورودی به عدد صحیح در بازهٔ [min,max]؛ در صورت خطا null */
function kb_to_int($v, $min = null, $max = null)
{
    if (is_int($v)) {
        $n = $v;
    } elseif (is_float($v)) {
        if (!is_finite($v) || floor($v) != $v) {
            return null;
        }
        /* بازه را روی float بررسی کن تا cast عدد نجومی سرریز نکند */
        if ($v < -9.0e18 || $v > 9.0e18) {
            return null;
        }
        if ($min !== null && $v < $min) {
            return null;
        }
        if ($max !== null && $v > $max) {
            return null;
        }
        $n = (int)$v;
    } elseif (is_string($v)) {
        $s = trim(kb_en_digits($v));
        if ($s === '' || !preg_match('/^-?\d+$/', $s)) {
            return null;
        }
        if (strlen($s) > 18) {
            return null;
        }
        $n = (int)$s;
    } else {
        return null;
    }
    if ($min !== null && $n < $min) {
        return null;
    }
    if ($max !== null && $n > $max) {
        return null;
    }
    return $n;
}

/** تبدیل ورودی به عدد اعشاری در بازهٔ [min,max]؛ در صورت خطا null */
function kb_to_float($v, $min = null, $max = null)
{
    if (is_int($v) || is_float($v)) {
        $n = (float)$v;
    } elseif (is_string($v)) {
        $s = trim(kb_en_digits($v));
        if ($s === '' || !is_numeric($s)) {
            return null;
        }
        $n = (float)$s;
    } else {
        return null;
    }
    if ($min !== null && $n < $min) {
        return null;
    }
    if ($max !== null && $n > $max) {
        return null;
    }
    return $n;
}

function kb_to_bool($v)
{
    if (is_bool($v)) {
        return $v;
    }
    if (is_int($v) || is_float($v)) {
        return $v != 0;
    }
    $s = strtolower(trim((string)$v));
    return in_array($s, ['1', 'true', 'yes', 'on', 'بله', 'فعال'], true);
}

/** ساختار استاندارد صفحه‌بندی برای پاسخ‌ها */
function kb_pagination($page, $perPage, $total)
{
    $totalPages = $total > 0 ? (int)ceil($total / $perPage) : 0;
    return [
        'page'        => (int)$page,
        'per_page'    => (int)$perPage,
        'total'       => (int)$total,
        'total_pages' => $totalPages,
        'has_more'    => ($page * $perPage) < $total,
        'has_prev'    => $page > 1,
    ];
}

/** خواندن یک پارامتر عددی از query string با مقدار پیش‌فرض و بازهٔ مجاز */
function kb_query_int($key, $default, $min, $max, $field = null)
{
    if (!array_key_exists($key, $_GET) || $_GET[$key] === '') {
        return (int)$default;
    }
    $n = kb_to_int($_GET[$key], $min, $max);
    if ($n === null) {
        $field = $field !== null ? $field : $key;
        $msg = 'مقدار «' . $field . '» باید عددی بین ' . $min . ' تا ' . $max . ' باشد.';
        kb_fail(422, 'validation_failed', $msg, [$field => $msg]);
    }
    return $n;
}

/** ساخت الگوی LIKE امن همراه با ESCAPE '!' */
function kb_like_pattern($s)
{
    $s = str_replace(['!', '%', '_'], ['!!', '!%', '!_'], (string)$s);
    return '%' . $s . '%';
}

/**
 * بررسی امن بودن نشانی برای href/src (لینک و تصویر بنر)
 * فقط لنگر (#...)، مسیر نسبی یا http/https مجاز است؛ javascript:، data:، vbscript:
 * و هر کاراکتر کنترلی/نقل‌قول/پرانتز رد می‌شود.
 */
function kb_safe_url($url, $max = 255)
{
    $u = trim((string)$url);
    if ($u === '') {
        return true;
    }
    if (kb_len($u) > $max) {
        return false;
    }
    if (preg_match("/[\\x00-\\x20\"'()<>\\\\`]/", $u)) {
        return false;
    }
    if ($u[0] === '#') {
        return true;
    }
    if (strpos($u, '//') === 0) {
        return false; // نشانی پروتکل-نسبی به دامنهٔ دیگر
    }
    if (preg_match('~^https?://[^\s]+$~i', $u)) {
        return true;
    }
    if (preg_match('~^[a-z][a-z0-9+.\-]*:~i', $u)) {
        return false; // اسکیم دیگر مثل javascript: یا data:
    }
    return true; // مسیر نسبی مثل shop.html?cat=fantasy یا assets/hero.webp
}

/* =====================================================================
   محدودکنندهٔ نرخ تلاش (فایل‌محور روی data/cache)
   ===================================================================== */

function kb_throttle_file($key)
{
    $dir = KB_ROOT . '/data/cache';
    if (!is_dir($dir)) {
        @mkdir($dir, 0755, true);
    }
    return $dir . '/rl_' . sha1($key) . '.json';
}

function kb_throttle_read($file)
{
    $raw = @file_get_contents($file);
    $data = $raw !== false ? json_decode($raw, true) : null;
    return is_array($data) ? $data : ['start' => 0, 'count' => 0];
}

/**
 * ثبت یک تلاش (ناموفق) و برگرداندن وضعیت فعلی.
 * @return array ['blocked'=>bool,'retry_after'=>int,'count'=>int]
 */
function kb_throttle_hit($key, $max, $window)
{
    $file = kb_throttle_file($key);
    $fh = @fopen($file, 'c+');
    if (!$fh) {
        return ['blocked' => false, 'retry_after' => 0, 'count' => 0]; // fail-open
    }
    @flock($fh, LOCK_EX);
    $raw = stream_get_contents($fh);
    $data = $raw !== false ? json_decode($raw, true) : null;
    $now = time();
    if (!is_array($data) || !isset($data['start'], $data['count']) || ($now - (int)$data['start']) >= $window) {
        $data = ['start' => $now, 'count' => 0];
    }
    $data['count'] = (int)$data['count'] + 1;
    @ftruncate($fh, 0);
    rewind($fh);
    fwrite($fh, json_encode($data));
    fflush($fh);
    @flock($fh, LOCK_UN);
    fclose($fh);

    $blocked = $data['count'] >= $max;
    $retry = max(1, $window - ($now - (int)$data['start']));
    return ['blocked' => $blocked, 'retry_after' => $blocked ? $retry : 0, 'count' => $data['count']];
}

function kb_throttle_blocked($key, $max, $window)
{
    $file = kb_throttle_file($key);
    if (!is_file($file)) {
        return ['blocked' => false, 'retry_after' => 0];
    }
    $fh = @fopen($file, 'r');
    if (!$fh) {
        return ['blocked' => false, 'retry_after' => 0];
    }
    @flock($fh, LOCK_SH);
    $raw = stream_get_contents($fh);
    @flock($fh, LOCK_UN);
    fclose($fh);
    $data = $raw !== false ? json_decode($raw, true) : null;
    if (!is_array($data) || !isset($data['start'], $data['count'])) {
        return ['blocked' => false, 'retry_after' => 0];
    }
    $now = time();
    if (($now - (int)$data['start']) >= $window) {
        return ['blocked' => false, 'retry_after' => 0];
    }
    $blocked = (int)$data['count'] >= $max;
    return ['blocked' => $blocked, 'retry_after' => $blocked ? max(1, $window - ($now - (int)$data['start'])) : 0];
}

function kb_throttle_clear($key)
{
    $file = kb_throttle_file($key);
    if (is_file($file)) {
        @unlink($file);
    }
}

/* =====================================================================
   داده‌های ثابت فروشگاه: ژانرها، وضعیت سفارش، تنظیمات
   ===================================================================== */

function kb_genres()
{
    static $genres = null;
    if ($genres === null) {
        $raw = @file_get_contents(KB_ROOT . '/data/genres.json');
        $data = $raw !== false ? json_decode($raw, true) : null;
        $genres = is_array($data) ? $data : [];
    }
    return $genres;
}

/** کلیدهای ژانر مجاز برای ذخیره روی رمان (بدون ژانر ویژهٔ «ترند») */
function kb_genre_keys($includeTrend = false)
{
    $keys = [];
    foreach (kb_genres() as $g) {
        if (!is_array($g) || empty($g['key'])) {
            continue;
        }
        if (!$includeTrend && $g['key'] === 'trend') {
            continue;
        }
        $keys[] = (string)$g['key'];
    }
    if (!in_array('other', $keys, true)) {
        $keys[] = 'other';
    }
    return $keys;
}

function kb_genre_map()
{
    $map = [];
    foreach (kb_genres() as $g) {
        if (is_array($g) && !empty($g['key'])) {
            $map[(string)$g['key']] = $g;
        }
    }
    return $map;
}

function kb_order_statuses()
{
    return ['جدید', 'در حال پردازش', 'ارسال شده', 'تحویل شده', 'لغو شده'];
}

function kb_payment_methods()
{
    return ['پرداخت آنلاین', 'کارت‌به‌کارت', 'اسنپ‌پی اقساطی'];
}

/** تنظیمات پیش‌فرض (هم‌راستا با فروشگاه فرانت‌اند) */
function kb_settings_defaults()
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

/** کلیدهایی که خواندن عمومی دارند (content.php) */
function kb_settings_public_keys()
{
    return ['store_name', 'store_phone', 'store_email', 'store_address', 'currency', 'spiral_price', 'free_ship_min', 'ship_cost', 'announcement'];
}

function kb_settings($fresh = false)
{
    static $cache = null;
    if ($fresh || $cache === null) {
        $cache = [];
        try {
            foreach (db()->fetchAll('SELECT name, value FROM settings') as $row) {
                $cache[(string)$row['name']] = $row['value'];
            }
        } catch (Throwable $e) {
            $cache = [];
        }
    }
    return $cache;
}

function kb_setting($name, $default = null)
{
    $all = kb_settings();
    return array_key_exists($name, $all) ? $all[$name] : $default;
}

/** قیمت‌های محاسباتی سرور (هرگز از کلاینت گرفته نمی‌شوند) */
function kb_pricing_config()
{
    return [
        'spiral_price'  => max(0, (int)kb_setting('spiral_price', 150000)),
        'free_ship_min' => max(0, (int)kb_setting('free_ship_min', 1500000)),
        'ship_cost'     => max(0, (int)kb_setting('ship_cost', 49000)),
    ];
}

/* =====================================================================
   شکل‌دهی خروجی‌ها (Serializers)
   ===================================================================== */

function kb_genre_list_out($dbValue)
{
    $out = [];
    foreach (explode(',', (string)$dbValue) as $g) {
        $g = trim($g);
        if ($g !== '') {
            $out[] = $g;
        }
    }
    return array_values(array_unique($out));
}

function kb_novel_out(array $row)
{
    $stock = (int)$row['stock'];
    return [
        'id'           => (int)$row['id'],
        'sku'          => (string)$row['sku'],
        'title'        => (string)$row['title'],
        'author'       => (string)$row['author'],
        'price'        => (int)$row['price'],
        'old_price'    => (int)$row['old_price'],
        'off_percent'  => (int)$row['off_percent'],
        'rating'       => round((float)$row['rating'], 2),
        'review_count' => (int)$row['review_count'],
        'stock'        => $stock,
        'in_stock'     => $stock > 0,
        'pages'        => $row['pages'] === null ? null : (int)$row['pages'],
        'genre'        => kb_genre_list_out($row['genre']),
        'level'        => (string)$row['level'],
        'binding'      => (string)$row['binding'],
        'size'         => (string)$row['size'],
        'description'  => (string)($row['description'] !== null ? $row['description'] : ''),
        'cover_index'  => (int)$row['cover_index'],
        'created_at'   => (string)$row['created_at'],
    ];
}

function kb_order_item_out(array $row)
{
    return [
        'id'          => (int)$row['id'],
        'novel_id'    => $row['novel_id'] === null ? null : (int)$row['novel_id'],
        'title'       => (string)$row['title'],
        'unit_price'  => (int)$row['unit_price'],
        'qty'         => (int)$row['qty'],
        'spiral_bind' => ((int)$row['spiral_bind']) === 1,
        'line_total'  => (int)$row['line_total'],
    ];
}

function kb_order_out(array $o, array $items)
{
    return [
        'id'             => (int)$o['id'],
        'order_code'     => (string)$o['order_code'],
        'user_id'        => $o['user_id'] === null ? null : (int)$o['user_id'],
        'customer_name'  => (string)$o['customer_name'],
        'phone'          => (string)$o['phone'],
        'city'           => (string)$o['city'],
        'address'        => (string)$o['address'],
        'postal_code'    => (string)($o['postal_code'] !== null ? $o['postal_code'] : ''),
        'payment_method' => (string)$o['payment_method'],
        'note'           => (string)($o['note'] !== null ? $o['note'] : ''),
        'subtotal'       => (int)$o['subtotal'],
        'discount'       => (int)$o['discount'],
        'shipping'       => (int)$o['shipping'],
        'total'          => (int)$o['total'],
        'status'         => (string)$o['status'],
        'tracking_code'  => (string)($o['tracking_code'] !== null ? $o['tracking_code'] : ''),
        'created_at'     => (string)$o['created_at'],
        'updated_at'     => (string)($o['updated_at'] !== null ? $o['updated_at'] : $o['created_at']),
        'items'          => array_map('kb_order_item_out', $items),
    ];
}

/**
 * خواندن اقلام چند سفارش به‌صورت گروهی (بدون N+1 query)
 * @return array [order_id => [itemRow, ...]]
 */
function kb_order_items_grouped(array $orderIds)
{
    $orderIds = array_values(array_unique(array_map('intval', $orderIds)));
    if (empty($orderIds)) {
        return [];
    }
    $ph = implode(',', array_fill(0, count($orderIds), '?'));
    $rows = db()->fetchAll("SELECT * FROM order_items WHERE order_id IN ($ph) ORDER BY id ASC", $orderIds);
    $map = [];
    foreach ($rows as $r) {
        $map[(int)$r['order_id']][] = $r;
    }
    return $map;
}

function kb_banner_out(array $row)
{
    return [
        'id'         => (int)$row['id'],
        'kicker'     => (string)$row['kicker'],
        'title'      => (string)$row['title'],
        'subtitle'   => (string)$row['subtitle'],
        'btn'        => (string)$row['btn'],
        'link'       => (string)$row['link'],
        'image'      => (string)$row['image'],
        'theme'      => (string)$row['theme'],
        'active'     => ((int)$row['active']) === 1,
        'sort_order' => (int)$row['sort_order'],
        'created_at' => (string)$row['created_at'],
        'updated_at' => (string)$row['updated_at'],
    ];
}

function kb_blog_out(array $row)
{
    $body = [];
    if ($row['body'] !== null && $row['body'] !== '') {
        $decoded = json_decode((string)$row['body'], true);
        if (is_array($decoded)) {
            foreach ($decoded as $p) {
                if (is_string($p) && trim($p) !== '') {
                    $body[] = $p;
                }
            }
        } elseif (is_string($row['body'])) {
            $body[] = (string)$row['body'];
        }
    }
    return [
        'id'         => (int)$row['id'],
        'slug'       => (string)$row['slug'],
        'title'      => (string)$row['title'],
        'cat'        => (string)$row['cat'],
        'date'       => (string)$row['date_label'],
        'readTime'   => (string)$row['read_time'],
        'grad'       => (string)$row['grad'],
        'excerpt'    => (string)($row['excerpt'] !== null ? $row['excerpt'] : ''),
        'body'       => $body,
        'published'  => ((int)$row['published']) === 1,
        'created_at' => (string)$row['created_at'],
        'updated_at' => (string)$row['updated_at'],
    ];
}

/** تاریخ شمسی امروز با ارقام فارسی؛ مثل «۱۱ دی ۱۴۰۵» */
function kb_jalali_today()
{
    $gy = (int)date('Y');
    $gm = (int)date('n');
    $gd = (int)date('j');
    $gDaysInMonth = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    $gy2 = ($gm > 2) ? ($gy + 1) : $gy;
    $days = 355666 + (365 * $gy) + intdiv($gy2 + 3, 4) - intdiv($gy2 + 99, 100) + intdiv($gy2 + 399, 400) + $gd + $gDaysInMonth[$gm - 1];
    $jy = -1595 + (33 * intdiv($days, 12053));
    $days = $days % 12053;
    $jy += 4 * intdiv($days, 1461);
    $days = $days % 1461;
    if ($days > 365) {
        $jy += intdiv($days - 1, 365);
        $days = ($days - 1) % 365;
    }
    if ($days < 186) {
        $jm = 1 + intdiv($days, 31);
        $jd = 1 + ($days % 31);
    } else {
        $jm = 7 + intdiv($days - 186, 30);
        $jd = 1 + (($days - 186) % 30);
    }
    $months = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
    $monthName = isset($months[$jm - 1]) ? $months[$jm - 1] : '';
    return kb_fa_digits((string)$jd) . ' ' . $monthName . ' ' . kb_fa_digits((string)$jy);
}

/* =====================================================================
   اجرای اولیه
   ===================================================================== */
kb_boot();
