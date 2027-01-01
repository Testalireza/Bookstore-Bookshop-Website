<?php
/**
 * کوکوبوک — احراز هویت کاربران
 * -------------------------------------------------------------
 * POST api/auth.php?action=register        ثبت‌نام
 * POST api/auth.php?action=login           ورود (نشست HttpOnly روی سرور)
 * POST api/auth.php?action=logout          خروج
 * GET  api/auth.php?action=me              وضعیت ورود
 * POST api/auth.php?action=change_password تغییر رمز عبور (نیازمند ورود)
 *
 * action را می‌توان در query string یا در بدنهٔ JSON/فرم فرستاد.
 */

require __DIR__ . '/_bootstrap.php';

/** هش ساختگی برای هم‌زمان‌سازی تقریبی زمان پاسخ وقتی شناسه وجود ندارد */
define('KB_DUMMY_HASH', '$2y$10$dbTWVRwrW5fepDAPfjcAWuusnCIGSLtTzzLZR6W/kk.mUW2UQlaDa');

kb_run(function () {
    $method = kb_method();
    $action = (string)kb_first(['action'], '');
    if ($action === '') {
        if ($method === 'GET') {
            $action = 'me';
        } else {
            kb_fail(400, 'missing_action', 'عملیات (action) مشخص نشده است.');
        }
    }

    $sec = kb_config('security', []);
    $pwMin = max(4, (int)($sec['password_min_length'] ?? 6));

    switch ($action) {

        /* ------------------------------------------------------------
         * me — وضعیت ورود کاربر فعلی
         * ------------------------------------------------------------ */
        case 'me':
            kb_require_method(['GET', 'POST']);
            $u = kb_current_user();
            kb_ok([
                'authenticated' => $u !== null,
                'is_admin'      => $u !== null && (string)$u['role'] === 'admin',
                'user'          => $u !== null ? kb_user_out($u) : null,
            ]);
            break;

        /* ------------------------------------------------------------
         * register — ساخت حساب جدید
         * ------------------------------------------------------------ */
        case 'register':
            kb_require_method('POST');
            $errors = [];

            $name = kb_str(kb_in('name', ''));
            if (kb_len($name) < 2 || kb_len($name) > 100) {
                $errors['name'] = 'نام و نام خانوادگی باید بین ۲ تا ۱۰۰ کاراکتر باشد.';
            }

            $rawWho = kb_str(kb_first(['identifier', 'who', 'email', 'phone'], ''));
            $ident = '';
            if ($rawWho === '') {
                $errors['identifier'] = 'شماره موبایل یا ایمیل را وارد کنید.';
            } elseif (in_array(strtolower($rawWho), ['admin', 'administrator', 'root'], true)) {
                $errors['identifier'] = 'این نام کاربری قابل ثبت نیست؛ لطفاً شماره موبایل یا ایمیل خود را وارد کنید.';
            } elseif (strpos($rawWho, '@') !== false) {
                $ident = strtolower($rawWho);
                if (kb_len($ident) > 190 || !kb_valid_email($ident)) {
                    $errors['identifier'] = 'ایمیل واردشده معتبر نیست.';
                }
            } else {
                $ident = kb_norm_phone($rawWho);
                if (!preg_match('/^09\d{9}$/', $ident)) {
                    $errors['identifier'] = 'شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود (یا یک ایمیل معتبر وارد کنید).';
                }
            }
            if ($ident !== '' && in_array($ident, ['admin', 'administrator', 'root'], true)) {
                $errors['identifier'] = 'این نام کاربری قابل ثبت نیست؛ لطفاً شماره موبایل یا ایمیل خود را وارد کنید.';
            }

            $password = kb_in('password', '');
            $confirm = kb_first(['password_confirm', 'password2', 'confirm_password'], null);
            $password = is_string($password) ? $password : '';
            if (strlen($password) < $pwMin) {
                $errors['password'] = 'رمز عبور باید حداقل ' . $pwMin . ' کاراکتر باشد.';
            } elseif (strlen($password) > 72) {
                $errors['password'] = 'رمز عبور حداکثر می‌تواند ۷۲ کاراکتر باشد.';
            }
            if ($confirm !== null && (string)$confirm !== $password) {
                $errors['password_confirm'] = 'رمز عبور و تکرار آن یکسان نیستند.';
            }

            if (!empty($errors)) {
                kb_fail(422, 'validation_failed', 'لطفاً خطاهای فرم را برطرف کنید.', $errors);
            }

            $existing = db()->fetch('SELECT * FROM users WHERE identifier = ? LIMIT 1', [$ident]);
            $hash = password_hash($password, PASSWORD_DEFAULT);
            $now = date('Y-m-d H:i:s');

            if ($existing) {
                if ((string)$existing['role'] === 'admin') {
                    kb_fail(422, 'validation_failed', 'این شناسه قابل ثبت نیست؛ لطفاً شماره موبایل یا ایمیل دیگری وارد کنید.', [
                        'identifier' => 'این نام کاربری قابل ثبت نیست؛ لطفاً شماره موبایل یا ایمیل خود را وارد کنید.',
                    ]);
                }
                if ((string)$existing['password_hash'] !== '') {
                    kb_fail(409, 'identifier_taken', 'این شماره موبایل یا ایمیل قبلاً ثبت‌نام کرده است. از «ورود» استفاده کنید.', [
                        'identifier' => 'این شماره موبایل یا ایمیل قبلاً ثبت‌نام کرده است. از «ورود» استفاده کنید.',
                    ]);
                }
                // پروفایل مهمان (فقط یادداشت/برچسب CRM داشته) با ثبت‌نام واقعی «مالک» می‌شود
                $claimed = db()->execute(
                    "UPDATE users SET name = ?, password_hash = ? WHERE id = ? AND password_hash = ''",
                    [$name, $hash, (int)$existing['id']]
                );
                if ($claimed !== 1) {
                    kb_fail(409, 'identifier_taken', 'این شماره موبایل یا ایمیل قبلاً ثبت‌نام کرده است. از «ورود» استفاده کنید.');
                }
                $uid = (int)$existing['id'];
            } else {
                try {
                    $uid = db()->insert(
                        "INSERT INTO users (name, identifier, password_hash, role, created_at) VALUES (?, ?, ?, 'user', ?)",
                        [$name, $ident, $hash, $now]
                    );
                } catch (PDOException $e) {
                    if (kb_is_unique_violation($e)) {
                        kb_fail(409, 'identifier_taken', 'این شماره موبایل یا ایمیل قبلاً ثبت‌نام کرده است. از «ورود» استفاده کنید.');
                    }
                    throw $e;
                }
            }

            kb_session_start();
            session_regenerate_id(true);
            $_SESSION['kb_uid'] = $uid;
            kb_apply_remember(kb_to_bool(kb_in('remember', false)));

            $row = db()->fetch('SELECT * FROM users WHERE id = ? LIMIT 1', [$uid]);
            kb_ok([
                'authenticated' => true,
                'user'          => kb_user_out($row),
                'message'       => 'حساب کاربری ساخته شد؛ خوش آمدید.',
            ], 201);
            break;

        /* ------------------------------------------------------------
         * login — ورود کاربر یا مدیر
         * ------------------------------------------------------------ */
        case 'login':
            kb_require_method('POST');

            $rawWho = kb_str(kb_first(['identifier', 'username', 'who', 'email', 'phone'], ''));
            $password = kb_in('password', '');
            $password = is_string($password) ? $password : '';
            $errors = [];
            if ($rawWho === '') {
                $errors['identifier'] = 'نام کاربری یا شماره موبایل / ایمیل را وارد کنید.';
            }
            if ($password === '') {
                $errors['password'] = 'رمز عبور را وارد کنید.';
            }
            if (!empty($errors)) {
                kb_fail(422, 'validation_failed', 'لطفاً نام کاربری و رمز عبور را وارد کنید.', $errors);
            }

            $ident = kb_norm_identifier($rawWho);
            if ($ident === '') {
                $ident = strtolower($rawWho);
            }

            $ip = (string)($_SERVER['REMOTE_ADDR'] ?? 'unknown');
            $maxPair = max(1, (int)($sec['login_max_attempts'] ?? 8));
            $winPair = max(1, (int)($sec['login_window_minutes'] ?? 10)) * 60;
            $maxIp = max(1, (int)($sec['login_ip_max_attempts'] ?? 30));
            $winIp = max(1, (int)($sec['login_ip_window_minutes'] ?? 15)) * 60;
            $pairKey = 'login_pair:' . $ip . '|' . sha1($ident);
            $ipKey = 'login_ip:' . $ip;

            $b1 = kb_throttle_blocked($pairKey, $maxPair, $winPair);
            $b2 = kb_throttle_blocked($ipKey, $maxIp, $winIp);
            if ($b1['blocked'] || $b2['blocked']) {
                $retry = (int)max($b1['retry_after'], $b2['retry_after']);
                kb_fail(429, 'too_many_attempts', 'تلاش‌های ناموفق زیاد بوده است؛ لطفاً ' . max(1, (int)ceil($retry / 60)) . ' دقیقهٔ دیگر دوباره تلاش کنید.', [], ['Retry-After: ' . $retry]);
            }

            $user = db()->fetch('SELECT * FROM users WHERE identifier = ? LIMIT 1', [$ident]);
            $ok = false;
            if ($user && (string)$user['password_hash'] !== '') {
                $ok = password_verify($password, (string)$user['password_hash']);
            } else {
                // زمان‌سنجی تقریبی برای جلوگیری از تشخیص وجود حساب
                password_verify($password, KB_DUMMY_HASH);
            }

            if (!$ok) {
                kb_throttle_hit($pairKey, $maxPair + 1, $winPair);
                kb_throttle_hit($ipKey, $maxIp + 1, $winIp);
                kb_fail(401, 'invalid_credentials', 'نام کاربری یا رمز عبور اشتباه است.');
            }

            /* فقط شمارندهٔ همین (IP + شناسه) پاک می‌شود؛ سقف کلی IP دست‌نخورده می‌ماند
               تا ورود موفق به یک حساب، شمارندهٔ حمله به حساب‌های دیگر را ریست نکند. */
            kb_throttle_clear($pairKey);

            // به‌روزرسانی الگوریتم هش در صورت قدیمی بودن
            if (password_needs_rehash((string)$user['password_hash'], PASSWORD_DEFAULT)) {
                $newHash = password_hash($password, PASSWORD_DEFAULT);
                db()->execute('UPDATE users SET password_hash = ? WHERE id = ?', [$newHash, (int)$user['id']]);
            }

            kb_session_start();
            session_regenerate_id(true);
            $_SESSION['kb_uid'] = (int)$user['id'];
            kb_apply_remember(kb_to_bool(kb_in('remember', false)));

            kb_ok([
                'authenticated' => true,
                'is_admin'      => (string)$user['role'] === 'admin',
                'user'          => kb_user_out($user),
                'message'       => 'با موفقیت وارد شدید.',
            ]);
            break;

        /* ------------------------------------------------------------
         * logout — خروج و نابودی نشست
         * ------------------------------------------------------------ */
        case 'logout':
            kb_require_method('POST');
            kb_session_destroy();
            kb_ok(['authenticated' => false, 'message' => 'از حساب کاربری خارج شدید.']);
            break;

        /* ------------------------------------------------------------
         * change_password — تغییر رمز عبور کاربر واردشده
         * ------------------------------------------------------------ */
        case 'change_password':
            kb_require_method(['POST', 'PUT', 'PATCH']);
            $u = kb_require_login();

            $current = kb_first(['current_password', 'old_password'], '');
            $new = kb_first(['new_password', 'password_new'], '');
            $confirm = kb_first(['new_password_confirm', 'new_password2', 'confirm_password'], null);
            $current = is_string($current) ? $current : '';
            $new = is_string($new) ? $new : '';

            $errors = [];
            if ($current === '') {
                $errors['current_password'] = 'رمز عبور فعلی را وارد کنید.';
            }
            if (strlen($new) < $pwMin) {
                $errors['new_password'] = 'رمز عبور جدید باید حداقل ' . $pwMin . ' کاراکتر باشد.';
            } elseif (strlen($new) > 72) {
                $errors['new_password'] = 'رمز عبور جدید حداکثر می‌تواند ۷۲ کاراکتر باشد.';
            }
            if ($confirm !== null && (string)$confirm !== $new) {
                $errors['new_password_confirm'] = 'رمز عبور جدید و تکرار آن یکسان نیستند.';
            }
            if (!empty($errors)) {
                kb_fail(422, 'validation_failed', 'لطفاً خطاهای فرم را برطرف کنید.', $errors);
            }
            if ((string)$u['password_hash'] === '' || !password_verify($current, (string)$u['password_hash'])) {
                kb_fail(422, 'validation_failed', 'رمز عبور فعلی درست نیست.', ['current_password' => 'رمز عبور فعلی درست نیست.']);
            }
            if (password_verify($new, (string)$u['password_hash'])) {
                kb_fail(422, 'validation_failed', 'رمز عبور جدید باید با رمز فعلی متفاوت باشد.', ['new_password' => 'رمز عبور جدید باید با رمز فعلی متفاوت باشد.']);
            }

            $hash = password_hash($new, PASSWORD_DEFAULT);
            db()->execute('UPDATE users SET password_hash = ? WHERE id = ?', [$hash, (int)$u['id']]);

            kb_session_start();
            session_regenerate_id(true);

            kb_ok(['message' => 'رمز عبور با موفقیت تغییر کرد.']);
            break;

        default:
            kb_fail(400, 'unknown_action', 'عملیات ناشناخته است.');
    }
});
