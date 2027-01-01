<?php
/**
 * کوکوبوک — پنل مدیریت (همهٔ عملیات فقط برای کاربر با نقش admin)
 * -------------------------------------------------------------
 * action را می‌توان در query string یا بدنهٔ JSON/فرم فرستاد.
 *
 * داشبورد:
 *   GET    api/admin.php?action=dashboard
 *
 * باشگاه مشتریان (CRM):
 *   GET    api/admin.php?action=customers            جست‌وجو q، صفحه‌بندی page / per_page
 *   POST   api/admin.php?action=customer_update      { key | phone, tag?, note? }  (PUT/PATCH هم قبول است)
 *
 * اسلایدر (بنرها):
 *   GET    api/admin.php?action=banners
 *   POST   api/admin.php?action=banner_create
 *   PUT    api/admin.php?action=banner_update&id=1   (PATCH هم قبول است)
 *   DELETE api/admin.php?action=banner_delete&id=1
 *
 * مجله (وبلاگ):
 *   GET    api/admin.php?action=blog_posts
 *   GET    api/admin.php?action=blog_post&id=1  یا  &slug=booktok-guide
 *   POST   api/admin.php?action=blog_create
 *   PUT    api/admin.php?action=blog_update&id=1     (PATCH هم قبول است)
 *   DELETE api/admin.php?action=blog_delete&id=1
 *
 * تنظیمات:
 *   GET    api/admin.php?action=settings
 *   PUT    api/admin.php?action=settings_update      { spiral_price, ship_cost, ... }
 *
 * پشتیبان‌گیری:
 *   GET    api/admin.php?action=export               دانلود فایل JSON (بدون password_hash)
 */

require __DIR__ . '/_bootstrap.php';

/* =====================================================================
   داشبورد
   ===================================================================== */

function kb_admin_dashboard()
{
    $db = db();

    $novelsTotal = (int)$db->fetchValue('SELECT COUNT(*) FROM novels');
    $inStock = (int)$db->fetchValue('SELECT COUNT(*) FROM novels WHERE stock > 0');
    $avgOffRaw = $db->fetchValue('SELECT AVG(off_percent) FROM novels');
    $avgOff = $avgOffRaw === null ? 0 : (int)round((float)$avgOffRaw);

    $ordersTotal = (int)$db->fetchValue('SELECT COUNT(*) FROM orders');
    $newOrders = (int)$db->fetchValue('SELECT COUNT(*) FROM orders WHERE status = ?', ['جدید']);
    $revenue = (int)$db->fetchValue('SELECT COALESCE(SUM(total), 0) FROM orders WHERE status <> ?', ['لغو شده']);
    $customersTotal = (int)$db->fetchValue('SELECT COUNT(DISTINCT phone) FROM orders');
    $registered = (int)$db->fetchValue("SELECT COUNT(*) FROM users WHERE role = 'user' AND password_hash <> ''");

    /* ---------- شمارش ژانرها ---------- */
    $gmap = kb_genre_map();
    $primary = [];
    $membership = [];
    foreach (kb_genres() as $g) {
        $membership[(string)$g['key']] = 0;
    }
    foreach ($db->fetchAll('SELECT genre FROM novels') as $r) {
        $list = kb_genre_list_out($r['genre']);
        if (empty($list)) {
            $list = ['other'];
        }
        foreach ($list as $k) {
            if (!isset($membership[$k])) {
                $membership[$k] = 0;
            }
            $membership[$k]++;
        }
        // ژانر اصلی = اولین ژانری که «other» نیست (مثل primaryGenre فرانت‌اند)
        $pk = 'other';
        foreach ($list as $k) {
            if ($k !== 'other') {
                $pk = $k;
                break;
            }
        }
        if (!isset($primary[$pk])) {
            $primary[$pk] = 0;
        }
        $primary[$pk]++;
    }

    $formatGenre = function ($key, $count) use ($gmap) {
        $g = isset($gmap[$key]) ? $gmap[$key] : null;
        return [
            'key'   => (string)$key,
            'label' => $g ? (string)$g['label'] : (string)$key,
            'color' => $g && isset($g['color']) ? (string)$g['color'] : '#64748b',
            'count' => (int)$count,
        ];
    };

    $genreCounts = [];
    foreach ($primary as $k => $c) {
        $genreCounts[] = $formatGenre($k, $c);
    }
    usort($genreCounts, function ($a, $b) {
        return $b['count'] <=> $a['count'];
    });

    $membershipCounts = [];
    foreach ($membership as $k => $c) {
        $membershipCounts[] = $formatGenre($k, $c);
    }
    usort($membershipCounts, function ($a, $b) {
        return $b['count'] <=> $a['count'];
    });

    /* ---------- شمارش وضعیت سفارش‌ها ---------- */
    $st = [];
    foreach (kb_order_statuses() as $s) {
        $st[$s] = 0;
    }
    foreach ($db->fetchAll('SELECT status, COUNT(*) AS c FROM orders GROUP BY status') as $r) {
        if (array_key_exists((string)$r['status'], $st)) {
            $st[(string)$r['status']] = (int)$r['c'];
        }
    }
    $statusCounts = [];
    foreach ($st as $s => $c) {
        $statusCounts[] = ['status' => $s, 'count' => $c];
    }

    /* ---------- آخرین سفارش‌ها ---------- */
    $recentRows = $db->fetchAll('SELECT * FROM orders ORDER BY id DESC LIMIT 6');
    $itemsMap = kb_order_items_grouped(array_map(function ($r) {
        return (int)$r['id'];
    }, $recentRows));
    $recent = [];
    foreach ($recentRows as $r) {
        $oid = (int)$r['id'];
        $recent[] = kb_order_out($r, isset($itemsMap[$oid]) ? $itemsMap[$oid] : []);
    }

    kb_ok([
        'kpis' => [
            'novels_total'        => $novelsTotal,
            'novels_in_stock'     => $inStock,
            'novels_out_of_stock' => $novelsTotal - $inStock,
            'avg_off_percent'     => $avgOff,
            'orders_total'        => $ordersTotal,
            'orders_new'          => $newOrders,
            'revenue'             => $revenue,
            'customers_total'     => $customersTotal,
            'registered_users'    => $registered,
        ],
        'genre_counts'            => $genreCounts,
        'genre_membership_counts' => $membershipCounts,
        'status_counts'           => $statusCounts,
        'recent_orders'           => $recent,
    ]);
}

/* =====================================================================
   باشگاه مشتریان (CRM)
   مشتریان از سفارش‌ها (بر اساس شماره موبایل) ساخته می‌شوند؛ برچسب‌های
   خودکار مثل فرانت‌اند محاسبه می‌شوند و برچسب/یادداشت دستی مدیر در جدول
   users (پروفایل کاربر یا پروفایل مهمان با رمز خالی) ذخیره می‌شود.
   ===================================================================== */

function kb_customers_aggregate()
{
    $db = db();

    $base = $db->fetchAll(
        "SELECT phone, COUNT(*) AS orders_count, COALESCE(SUM(total), 0) AS total_sum,"
        . " SUM(CASE WHEN status IN ('جدید', 'در حال پردازش', 'ارسال شده') THEN 1 ELSE 0 END) AS open_count,"
        . " MAX(created_at) AS last_order_at"
        . ' FROM orders GROUP BY phone'
    );

    $latestRows = $db->fetchAll(
        'SELECT o.phone, o.customer_name, o.city, o.address, o.user_id FROM orders o'
        . ' INNER JOIN (SELECT phone, MAX(id) AS max_id FROM orders GROUP BY phone) m ON m.max_id = o.id'
    );
    $latestMap = [];
    foreach ($latestRows as $r) {
        $latestMap[(string)$r['phone']] = $r;
    }

    $itemsSum = $db->fetchAll(
        'SELECT o.phone, COALESCE(SUM(oi.qty), 0) AS items_sum'
        . ' FROM orders o LEFT JOIN order_items oi ON oi.order_id = o.id GROUP BY o.phone'
    );
    $itemsMap = [];
    foreach ($itemsSum as $r) {
        $itemsMap[(string)$r['phone']] = (int)$r['items_sum'];
    }

    $linkedRows = $db->fetchAll('SELECT phone, user_id FROM orders WHERE user_id IS NOT NULL ORDER BY id DESC');
    $linkedMap = [];
    foreach ($linkedRows as $r) {
        $ph = (string)$r['phone'];
        if (!isset($linkedMap[$ph])) {
            $linkedMap[$ph] = (int)$r['user_id'];
        }
    }

    $userById = [];
    $userByIdent = [];
    $userRows = $db->fetchAll("SELECT id, name, identifier, role, tag, note, created_at FROM users WHERE role = 'user'");
    foreach ($userRows as $u) {
        $userById[(int)$u['id']] = $u;
        $userByIdent[(string)$u['identifier']] = $u;
    }

    $out = [];
    foreach ($base as $b) {
        $phone = (string)$b['phone'];
        $lat = isset($latestMap[$phone]) ? $latestMap[$phone] : ['customer_name' => '', 'city' => '', 'address' => '', 'user_id' => null];

        $userRow = null;
        if (isset($linkedMap[$phone]) && isset($userById[$linkedMap[$phone]])) {
            $userRow = $userById[$linkedMap[$phone]];
        } elseif ($lat['user_id'] !== null && isset($userById[(int)$lat['user_id']])) {
            $userRow = $userById[(int)$lat['user_id']];
        } elseif (isset($userByIdent[$phone])) {
            $userRow = $userByIdent[$phone];
        }

        $ordersCount = (int)$b['orders_count'];
        $sum = (int)$b['total_sum'];
        $open = ((int)$b['open_count']) > 0;

        $tags = [];
        if ($sum >= 3000000) {
            $tags[] = ['k' => 'vip', 't' => 'VIP', 'cls' => 'tag-vip'];
        }
        if ($ordersCount >= 3) {
            $tags[] = ['k' => 'loyal', 't' => 'وفادار', 'cls' => 'tag-loyal'];
        }
        if ($ordersCount === 1) {
            $tags[] = ['k' => 'new', 't' => 'جدید', 'cls' => 'tag-new'];
        }
        if ($open) {
            $tags[] = ['k' => 'follow', 't' => 'پیگیری', 'cls' => 'tag-follow'];
        }

        $out[$phone] = [
            'key'     => $phone,
            'name'    => (string)$lat['customer_name'],
            'phone'   => $phone,
            'city'    => (string)$lat['city'],
            'address' => (string)$lat['address'],
            'orders'  => $ordersCount,
            'total'   => $sum,
            'items'   => isset($itemsMap[$phone]) ? $itemsMap[$phone] : 0,
            'last'    => (string)$b['last_order_at'],
            'open'    => $open,
            'tags'    => $tags,
            'tag'     => ($userRow && $userRow['tag'] !== null) ? (string)$userRow['tag'] : '',
            'note'    => ($userRow && $userRow['note'] !== null) ? (string)$userRow['note'] : '',
            'user_id' => $userRow ? (int)$userRow['id'] : null,
        ];
    }
    return $out;
}

function kb_customers_sort(array $list)
{
    usort($list, function ($a, $b) {
        if ($a['total'] !== $b['total']) {
            return $b['total'] <=> $a['total'];
        }
        if ($a['orders'] !== $b['orders']) {
            return $b['orders'] <=> $a['orders'];
        }
        return strcmp($a['phone'], $b['phone']);
    });
    return $list;
}

function kb_admin_customers()
{
    $page = kb_query_int('page', 1, 1, 100000, 'page');
    $perPage = kb_query_int('per_page', 50, 1, 200, 'per_page');
    $q = kb_str(kb_get('q', ''));
    if (kb_len($q) > 100) {
        kb_fail(422, 'validation_failed', 'عبارت جست‌وجو حداکثر ۱۰۰ کاراکتر است.', ['q' => 'عبارت جست‌وجو حداکثر ۱۰۰ کاراکتر است.']);
    }

    $list = array_values(kb_customers_aggregate());
    if ($q !== '') {
        $ql = mb_strtolower($q, 'UTF-8');
        $list = array_values(array_filter($list, function ($c) use ($ql) {
            $hay = mb_strtolower($c['name'] . ' ' . $c['phone'] . ' ' . $c['city'], 'UTF-8');
            return mb_strpos($hay, $ql) !== false;
        }));
    }
    $list = kb_customers_sort($list);

    $total = count($list);
    $offset = ($page - 1) * $perPage;
    $slice = array_slice($list, $offset, $perPage);

    kb_ok([
        'items'      => $slice,
        'pagination' => kb_pagination($page, $perPage, $total),
        'filters'    => ['q' => $q],
    ]);
}

function kb_admin_customer_update()
{
    $in = kb_body();
    $phoneRaw = kb_first(['key', 'phone', 'mobile'], '');
    $phone = kb_norm_phone($phoneRaw);
    if (!preg_match('/^09\d{9}$/', $phone)) {
        kb_fail(422, 'validation_failed', 'شمارهٔ مشتری (key یا phone) باید شماره موبایل معتبر ۱۱ رقمی باشد.', ['key' => 'شماره موبایل مشتری معتبر نیست.']);
    }

    $hasTag = array_key_exists('tag', $in);
    $hasNote = array_key_exists('note', $in);
    if (!$hasTag && !$hasNote) {
        kb_fail(422, 'validation_failed', 'هیچ فیلدی برای ذخیره ارسال نشده است (tag یا note).');
    }

    $errors = [];
    $tagVal = null;
    $noteVal = null;
    if ($hasTag) {
        $tagVal = kb_str($in['tag']);
        if (kb_len($tagVal) > 100) {
            $errors['tag'] = 'برچسب حداکثر ۱۰۰ کاراکتر است.';
        }
        if ($tagVal === '') {
            $tagVal = null;
        }
    }
    if ($hasNote) {
        $noteVal = kb_str($in['note'], true);
        if (kb_len($noteVal) > 2000) {
            $errors['note'] = 'یادداشت حداکثر ۲۰۰۰ کاراکتر است.';
        }
        if ($noteVal === '') {
            $noteVal = null;
        }
    }
    if (!empty($errors)) {
        kb_fail(422, 'validation_failed', 'لطفاً خطاهای فرم را برطرف کنید.', $errors);
    }

    $db = db();

    // فقط برای شماره‌ای که حداقل یک سفارش دارد مشتری ساخته/به‌روز می‌شود
    $latestOrder = $db->fetch('SELECT customer_name FROM orders WHERE phone = ? ORDER BY id DESC LIMIT 1', [$phone]);
    if (!$latestOrder) {
        kb_fail(404, 'customer_not_found', 'مشتری‌ای با این شماره سفارشی ثبت نکرده است.');
    }

    // پیدا کردن پروفایل کاربر: اول کاربرِ متصل به سفارش، بعد کاربری که شناسه‌اش همین موبایل است
    $user = null;
    $linked = $db->fetch('SELECT user_id FROM orders WHERE phone = ? AND user_id IS NOT NULL ORDER BY id DESC LIMIT 1', [$phone]);
    if ($linked) {
        $user = $db->fetch("SELECT * FROM users WHERE id = ? AND role = 'user' LIMIT 1", [(int)$linked['user_id']]);
    }
    if (!$user) {
        $user = $db->fetch("SELECT * FROM users WHERE identifier = ? AND role = 'user' LIMIT 1", [$phone]);
    }
    if (!$user) {
        // ساخت پروفایل مهمان (رمز خالی = امکان ورود ندارد؛ با ثبت‌نام بعدی با همین شماره به حساب واقعی تبدیل می‌شود)
        $gname = kb_str((string)$latestOrder['customer_name']);
        if (kb_len($gname) > 100) {
            $gname = mb_substr($gname, 0, 100, 'UTF-8');
        }
        try {
            $db->insert(
                "INSERT INTO users (name, identifier, password_hash, role, tag, note, created_at) VALUES (?, ?, '', 'user', NULL, NULL, ?)",
                [$gname, $phone, date('Y-m-d H:i:s')]
            );
        } catch (PDOException $e) {
            if (!kb_is_unique_violation($e)) {
                throw $e;
            }
        }
        $user = $db->fetch("SELECT * FROM users WHERE identifier = ? LIMIT 1", [$phone]);
    }
    if (!$user || (string)$user['role'] === 'admin') {
        kb_fail(403, 'forbidden', 'امکان ویرایش این مشتری وجود ندارد.');
    }

    $finalTag = $hasTag ? $tagVal : $user['tag'];
    $finalNote = $hasNote ? $noteVal : $user['note'];
    $db->execute('UPDATE users SET tag = ?, note = ? WHERE id = ?', [$finalTag, $finalNote, (int)$user['id']]);

    $agg = kb_customers_aggregate();
    kb_ok([
        'customer' => isset($agg[$phone]) ? $agg[$phone] : null,
        'message'  => 'اطلاعات مشتری ذخیره شد.',
    ]);
}

/* =====================================================================
   اسلایدر (بنرها) — CRUD
   ===================================================================== */

function kb_banner_validate(array $in, $existing)
{
    $isCreate = ($existing === null);
    $out = [];
    $errors = [];

    $limits = ['kicker' => 200, 'subtitle' => 500, 'btn' => 100, 'link' => 255, 'image' => 255];
    foreach ($limits as $f => $max) {
        if ($isCreate || array_key_exists($f, $in)) {
            $val = kb_str(array_key_exists($f, $in) ? $in[$f] : '');
            if (kb_len($val) > $max) {
                $errors[$f] = 'این مقدار حداکثر ' . $max . ' کاراکتر است.';
            } elseif (($f === 'link' || $f === 'image') && !kb_safe_url($val, $max)) {
                $errors[$f] = ($f === 'link')
                    ? 'لینک معتبر نیست؛ فقط نشانی #، مسیر نسبی (مثل shop.html?cat=fantasy) یا نشانی http/https مجاز است.'
                    : 'تصویر معتبر نیست؛ فقط مسیر نسبی (مثل assets/hero-novels.webp) یا نشانی http/https مجاز است.';
            } else {
                $out[$f] = $val;
            }
        }
    }

    if ($isCreate || array_key_exists('title', $in)) {
        $title = kb_str(array_key_exists('title', $in) ? $in['title'] : '');
        if ($title === '') {
            $errors['title'] = 'عنوان اسلاید الزامی است.';
        } elseif (kb_len($title) > 200) {
            $errors['title'] = 'عنوان اسلاید حداکثر ۲۰۰ کاراکتر است.';
        } else {
            $out['title'] = $title;
        }
    }

    if ($isCreate || array_key_exists('theme', $in)) {
        $theme = strtolower(kb_str(array_key_exists('theme', $in) ? $in['theme'] : ''));
        if ($theme === '') {
            $theme = 'blue';
        }
        if (kb_len($theme) > 30 || !preg_match('/^[a-z0-9_-]+$/', $theme)) {
            $errors['theme'] = 'نام رنگ‌بندی فقط حروف کوچک انگلیسی، عدد، خط تیره است (مثل blue، rose، indigo).';
        } else {
            $out['theme'] = $theme;
        }
    }

    if ($isCreate || array_key_exists('active', $in)) {
        $out['active'] = ($isCreate && !array_key_exists('active', $in)) ? 1 : (kb_to_bool($in['active']) ? 1 : 0);
    }

    if ($isCreate || array_key_exists('sort_order', $in)) {
        if (!array_key_exists('sort_order', $in) || $in['sort_order'] === '' || $in['sort_order'] === null) {
            $out['sort_order'] = $isCreate ? 0 : (int)$existing['sort_order'];
        } else {
            $so = kb_to_int($in['sort_order'], -100000, 100000);
            if ($so === null) {
                $errors['sort_order'] = 'ترتیب نمایش باید عدد صحیح بین ۱۰۰٬۰۰۰- تا ۱۰۰٬۰۰۰ باشد.';
            } else {
                $out['sort_order'] = $so;
            }
        }
    }

    return [$out, $errors];
}

function kb_admin_banners_list()
{
    $rows = db()->fetchAll('SELECT * FROM banners ORDER BY sort_order ASC, id ASC');
    kb_ok(['items' => array_map('kb_banner_out', $rows)]);
}

function kb_admin_banner_create()
{
    $in = kb_body();
    list($data, $errors) = kb_banner_validate($in, null);
    if (!empty($errors)) {
        kb_fail(422, 'validation_failed', 'لطفاً خطاهای فرم را برطرف کنید.', $errors);
    }
    $now = date('Y-m-d H:i:s');
    $data['created_at'] = $now;
    $data['updated_at'] = $now;
    $cols = array_keys($data);
    $id = db()->insert(
        'INSERT INTO banners (' . implode(', ', $cols) . ') VALUES (' . implode(', ', array_fill(0, count($cols), '?')) . ')',
        array_values($data)
    );
    $row = db()->fetch('SELECT * FROM banners WHERE id = ? LIMIT 1', [$id]);
    kb_ok(['banner' => kb_banner_out($row), 'message' => 'اسلاید جدید ساخته شد.'], 201);
}

function kb_admin_banner_update()
{
    $idRaw = isset($_GET['id']) ? $_GET['id'] : kb_first(['id'], null);
    $id = kb_to_int($idRaw, 1);
    if ($id === null) {
        kb_fail(422, 'validation_failed', 'شناسهٔ اسلاید (id) مشخص یا معتبر نیست.', ['id' => 'شناسه باید عدد مثبت باشد.']);
    }
    $existing = db()->fetch('SELECT * FROM banners WHERE id = ? LIMIT 1', [$id]);
    if (!$existing) {
        kb_fail(404, 'banner_not_found', 'اسلاید مورد نظر پیدا نشد.');
    }
    $in = kb_body();
    unset($in['id'], $in['action']);
    list($data, $errors) = kb_banner_validate($in, $existing);
    if (!empty($errors)) {
        kb_fail(422, 'validation_failed', 'لطفاً خطاهای فرم را برطرف کنید.', $errors);
    }
    if (empty($data)) {
        kb_fail(422, 'validation_failed', 'هیچ فیلدی برای ویرایش ارسال نشده است.');
    }
    $data['updated_at'] = date('Y-m-d H:i:s');
    $set = [];
    $params = [];
    foreach ($data as $col => $val) {
        $set[] = $col . ' = ?';
        $params[] = $val;
    }
    $params[] = $id;
    db()->execute('UPDATE banners SET ' . implode(', ', $set) . ' WHERE id = ?', $params);
    $row = db()->fetch('SELECT * FROM banners WHERE id = ? LIMIT 1', [$id]);
    kb_ok(['banner' => kb_banner_out($row), 'message' => 'اسلاید به‌روزرسانی شد.']);
}

function kb_admin_banner_delete()
{
    $idRaw = isset($_GET['id']) ? $_GET['id'] : kb_first(['id'], null);
    $id = kb_to_int($idRaw, 1);
    if ($id === null) {
        kb_fail(422, 'validation_failed', 'شناسهٔ اسلاید (id) مشخص یا معتبر نیست.', ['id' => 'شناسه باید عدد مثبت باشد.']);
    }
    $affected = db()->execute('DELETE FROM banners WHERE id = ?', [$id]);
    if ($affected === 0) {
        kb_fail(404, 'banner_not_found', 'اسلاید مورد نظر پیدا نشد.');
    }
    kb_ok(['deleted' => true, 'id' => $id, 'message' => 'اسلاید حذف شد.']);
}

/* =====================================================================
   مجله (وبلاگ) — CRUD
   ===================================================================== */

function kb_blog_validate(array $in, $existing)
{
    $isCreate = ($existing === null);
    $out = [];
    $errors = [];

    if (array_key_exists('slug', $in) && kb_str($in['slug']) !== '') {
        $slug = strtolower(kb_str($in['slug']));
        if (kb_len($slug) < 2 || kb_len($slug) > 90 || !preg_match('/^[a-z0-9][a-z0-9\-]*$/', $slug)) {
            $errors['slug'] = 'نامک (slug) فقط حروف کوچک انگلیسی، عدد و خط تیره است (۲ تا ۹۰ کاراکتر) و باید با حرف یا عدد شروع شود.';
        } else {
            $out['slug'] = $slug;
        }
    }

    if ($isCreate || array_key_exists('title', $in)) {
        $title = kb_str(array_key_exists('title', $in) ? $in['title'] : '');
        if ($title === '') {
            $errors['title'] = 'عنوان مقاله الزامی است.';
        } elseif (kb_len($title) > 255) {
            $errors['title'] = 'عنوان مقاله حداکثر ۲۵۵ کاراکتر است.';
        } else {
            $out['title'] = $title;
        }
    }

    if ($isCreate || array_key_exists('cat', $in)) {
        $cat = kb_str(array_key_exists('cat', $in) ? $in['cat'] : '');
        if (kb_len($cat) > 100) {
            $errors['cat'] = 'نام دسته حداکثر ۱۰۰ کاراکتر است.';
        } else {
            $out['cat'] = $cat;
        }
    }

    if ($isCreate || array_key_exists('date', $in) || array_key_exists('date_label', $in)) {
        $raw = array_key_exists('date', $in) ? $in['date'] : (array_key_exists('date_label', $in) ? $in['date_label'] : '');
        $date = kb_str($raw);
        if ($date === '' && $isCreate) {
            $date = kb_jalali_today();
        }
        if (kb_len($date) > 60) {
            $errors['date'] = 'تاریخ نمایشی حداکثر ۶۰ کاراکتر است.';
        } else {
            $out['date_label'] = $date;
        }
    }

    if ($isCreate || array_key_exists('readTime', $in) || array_key_exists('read_time', $in)) {
        $raw = array_key_exists('readTime', $in) ? $in['readTime'] : (array_key_exists('read_time', $in) ? $in['read_time'] : '');
        $rt = kb_str($raw);
        if (kb_len($rt) > 60) {
            $errors['readTime'] = 'زمان مطالعه حداکثر ۶۰ کاراکتر است.';
        } else {
            $out['read_time'] = $rt;
        }
    }

    if ($isCreate || array_key_exists('grad', $in)) {
        $grad = kb_str(array_key_exists('grad', $in) ? $in['grad'] : '');
        if (kb_len($grad) > 120) {
            $errors['grad'] = 'گرادیان رنگ حداکثر ۱۲۰ کاراکتر است.';
        } else {
            $out['grad'] = $grad;
        }
    }

    if ($isCreate || array_key_exists('excerpt', $in)) {
        $excerpt = kb_str(array_key_exists('excerpt', $in) ? $in['excerpt'] : '', true);
        if (kb_len($excerpt) > 2000) {
            $errors['excerpt'] = 'خلاصهٔ مقاله حداکثر ۲۰۰۰ کاراکتر است.';
        } else {
            $out['excerpt'] = $excerpt;
        }
    }

    if ($isCreate || array_key_exists('body', $in)) {
        $rawBody = array_key_exists('body', $in) ? $in['body'] : null;
        $paras = [];
        if (is_array($rawBody)) {
            foreach ($rawBody as $p) {
                $t = is_string($p) ? kb_str($p, true) : '';
                if ($t !== '') {
                    $paras[] = $t;
                }
            }
        } elseif (is_string($rawBody)) {
            foreach (preg_split('/\r\n|\r|\n+/', $rawBody) as $line) {
                $t = kb_str($line, true);
                if ($t !== '') {
                    $paras[] = $t;
                }
            }
        } elseif ($rawBody !== null && $rawBody !== '') {
            $errors['body'] = 'متن مقاله باید آرایه‌ای از پاراگراف‌ها یا یک رشته باشد.';
        }
        if (!isset($errors['body'])) {
            if (count($paras) > 200) {
                $errors['body'] = 'تعداد پاراگراف‌ها حداکثر ۲۰۰ است.';
            } else {
                $totalLen = 0;
                foreach ($paras as $p) {
                    $totalLen += kb_len($p);
                }
                if ($totalLen > 100000) {
                    $errors['body'] = 'متن مقاله بیش از حد طولانی است (حداکثر ۱۰۰٬۰۰۰ کاراکتر).';
                } else {
                    $out['body'] = json_encode($paras, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
                }
            }
        }
    }

    if ($isCreate || array_key_exists('published', $in)) {
        $out['published'] = ($isCreate && !array_key_exists('published', $in)) ? 1 : (kb_to_bool($in['published']) ? 1 : 0);
    }

    return [$out, $errors];
}

/** پیدا کردن مقاله با id عددی یا slug */
function kb_blog_find($idRaw, $slugRaw)
{
    if ($idRaw !== null && $idRaw !== '') {
        $id = kb_to_int($idRaw, 1);
        if ($id === null) {
            kb_fail(422, 'validation_failed', 'شناسهٔ مقاله معتبر نیست.', ['id' => 'شناسه باید عدد مثبت باشد.']);
        }
        return db()->fetch('SELECT * FROM blog_posts WHERE id = ? LIMIT 1', [$id]);
    }
    if ($slugRaw !== null && $slugRaw !== '') {
        return db()->fetch('SELECT * FROM blog_posts WHERE slug = ? LIMIT 1', [strtolower(kb_str($slugRaw))]);
    }
    kb_fail(422, 'validation_failed', 'شناسه (id) یا نامک (slug) مقاله مشخص نشده است.', ['id' => 'id یا slug لازم است.']);
    return null;
}

function kb_admin_blog_list()
{
    $rows = db()->fetchAll('SELECT * FROM blog_posts ORDER BY id ASC');
    kb_ok(['items' => array_map('kb_blog_out', $rows)]);
}

function kb_admin_blog_get()
{
    $idRaw = isset($_GET['id']) ? $_GET['id'] : null;
    $slugRaw = isset($_GET['slug']) ? $_GET['slug'] : null;
    $row = kb_blog_find($idRaw, $slugRaw);
    if (!$row) {
        kb_fail(404, 'post_not_found', 'مقالهٔ مورد نظر پیدا نشد.');
    }
    kb_ok(['post' => kb_blog_out($row)]);
}

function kb_admin_blog_create()
{
    $in = kb_body();
    list($data, $errors) = kb_blog_validate($in, null);
    if (!empty($errors)) {
        kb_fail(422, 'validation_failed', 'لطفاً خطاهای فرم را برطرف کنید.', $errors);
    }

    if (!isset($data['slug']) || $data['slug'] === '') {
        do {
            $candidate = 'post-' . date('Ymd-His') . '-' . substr(bin2hex(random_bytes(2)), 0, 4);
            $clash = db()->fetch('SELECT id FROM blog_posts WHERE slug = ? LIMIT 1', [$candidate]);
        } while ($clash);
        $data['slug'] = $candidate;
    } else {
        $clash = db()->fetch('SELECT id FROM blog_posts WHERE slug = ? LIMIT 1', [$data['slug']]);
        if ($clash) {
            kb_fail(409, 'slug_taken', 'این نامک (slug) قبلاً برای مقالهٔ دیگری استفاده شده است.', ['slug' => 'این نامک تکراری است.']);
        }
    }

    $now = date('Y-m-d H:i:s');
    $data['created_at'] = $now;
    $data['updated_at'] = $now;
    $cols = array_keys($data);
    try {
        $id = db()->insert(
            'INSERT INTO blog_posts (' . implode(', ', $cols) . ') VALUES (' . implode(', ', array_fill(0, count($cols), '?')) . ')',
            array_values($data)
        );
    } catch (PDOException $e) {
        if (kb_is_unique_violation($e)) {
            kb_fail(409, 'slug_taken', 'این نامک (slug) قبلاً برای مقالهٔ دیگری استفاده شده است.', ['slug' => 'این نامک تکراری است.']);
        }
        throw $e;
    }
    $row = db()->fetch('SELECT * FROM blog_posts WHERE id = ? LIMIT 1', [$id]);
    kb_ok(['post' => kb_blog_out($row), 'message' => 'مقالهٔ جدید ذخیره شد.'], 201);
}

function kb_admin_blog_update()
{
    $idRaw = isset($_GET['id']) ? $_GET['id'] : kb_first(['id'], null);
    $slugRaw = isset($_GET['slug']) ? $_GET['slug'] : null;
    $existing = kb_blog_find($idRaw, $slugRaw);
    if (!$existing) {
        kb_fail(404, 'post_not_found', 'مقالهٔ مورد نظر پیدا نشد.');
    }
    $id = (int)$existing['id'];

    $in = kb_body();
    unset($in['id'], $in['action']);
    list($data, $errors) = kb_blog_validate($in, $existing);
    if (!empty($errors)) {
        kb_fail(422, 'validation_failed', 'لطفاً خطاهای فرم را برطرف کنید.', $errors);
    }
    if (empty($data)) {
        kb_fail(422, 'validation_failed', 'هیچ فیلدی برای ویرایش ارسال نشده است.');
    }
    if (isset($data['slug'])) {
        $clash = db()->fetch('SELECT id FROM blog_posts WHERE slug = ? AND id <> ? LIMIT 1', [$data['slug'], $id]);
        if ($clash) {
            kb_fail(409, 'slug_taken', 'این نامک (slug) قبلاً برای مقالهٔ دیگری استفاده شده است.', ['slug' => 'این نامک تکراری است.']);
        }
    }

    $data['updated_at'] = date('Y-m-d H:i:s');
    $set = [];
    $params = [];
    foreach ($data as $col => $val) {
        $set[] = $col . ' = ?';
        $params[] = $val;
    }
    $params[] = $id;
    try {
        db()->execute('UPDATE blog_posts SET ' . implode(', ', $set) . ' WHERE id = ?', $params);
    } catch (PDOException $e) {
        if (kb_is_unique_violation($e)) {
            kb_fail(409, 'slug_taken', 'این نامک (slug) قبلاً برای مقالهٔ دیگری استفاده شده است.', ['slug' => 'این نامک تکراری است.']);
        }
        throw $e;
    }
    $row = db()->fetch('SELECT * FROM blog_posts WHERE id = ? LIMIT 1', [$id]);
    kb_ok(['post' => kb_blog_out($row), 'message' => 'مقاله به‌روزرسانی شد.']);
}

function kb_admin_blog_delete()
{
    $idRaw = isset($_GET['id']) ? $_GET['id'] : kb_first(['id'], null);
    $slugRaw = isset($_GET['slug']) ? $_GET['slug'] : kb_first(['slug'], null);
    $existing = kb_blog_find($idRaw, $slugRaw);
    if (!$existing) {
        kb_fail(404, 'post_not_found', 'مقالهٔ مورد نظر پیدا نشد.');
    }
    db()->execute('DELETE FROM blog_posts WHERE id = ?', [(int)$existing['id']]);
    kb_ok(['deleted' => true, 'id' => (int)$existing['id'], 'slug' => (string)$existing['slug'], 'message' => 'مقاله حذف شد.']);
}

/* =====================================================================
   تنظیمات
   ===================================================================== */

function kb_admin_settings_all()
{
    $defaults = kb_settings_defaults();
    $current = kb_settings();
    foreach ($current as $k => $v) {
        if (array_key_exists($k, $defaults)) {
            $defaults[$k] = (string)$v;
        }
    }
    return $defaults;
}

function kb_admin_settings_get()
{
    kb_ok(['settings' => kb_admin_settings_all()]);
}

function kb_admin_settings_update()
{
    $in = kb_body();
    if (isset($in['settings']) && is_array($in['settings'])) {
        $in = $in['settings'];
    }

    $allowed = array_keys(kb_settings_defaults());
    $intKeys = ['spiral_price', 'free_ship_min', 'ship_cost'];
    $errors = [];
    $updates = [];

    foreach ($in as $k => $v) {
        if ($k === 'action') {
            continue;
        }
        $k = (string)$k;
        if (!in_array($k, $allowed, true)) {
            $errors[$k] = 'کلید تنظیمات ناشناخته است.';
            continue;
        }
        if (in_array($k, $intKeys, true)) {
            $n = kb_to_int($v, 0, 1000000000);
            if ($n === null) {
                $errors[$k] = 'این مقدار باید عدد صحیحی بین ۰ تا ۱٬۰۰۰٬۰۰۰٬۰۰۰ باشد.';
            } else {
                $updates[$k] = (string)$n;
            }
        } else {
            $multiline = in_array($k, ['announcement', 'store_address'], true);
            $s = kb_str($v, $multiline);
            $max = $multiline ? 500 : 200;
            if (kb_len($s) > $max) {
                $errors[$k] = 'این مقدار حداکثر ' . $max . ' کاراکتر است.';
            } else {
                $updates[$k] = $s;
            }
        }
    }

    if (!empty($errors)) {
        kb_fail(422, 'validation_failed', 'لطفاً خطاهای فرم را برطرف کنید.', $errors);
    }
    if (empty($updates)) {
        kb_fail(422, 'validation_failed', 'هیچ تنظیمی برای ذخیره ارسال نشده است.');
    }

    $now = date('Y-m-d H:i:s');
    db()->transaction(function () use ($updates, $now) {
        foreach ($updates as $k => $v) {
            $exists = db()->fetch('SELECT name FROM settings WHERE name = ? LIMIT 1', [$k]);
            if ($exists) {
                db()->execute('UPDATE settings SET value = ?, updated_at = ? WHERE name = ?', [$v, $now, $k]);
            } else {
                db()->insert('INSERT INTO settings (name, value, updated_at) VALUES (?, ?, ?)', [$k, $v, $now]);
            }
        }
    });

    kb_settings(true); // پاک‌کردن کش
    kb_ok(['settings' => kb_admin_settings_all(), 'message' => 'تنظیمات ذخیره شد.']);
}

/* =====================================================================
   خروجی پشتیبان JSON
   ===================================================================== */

function kb_admin_export()
{
    $db = db();

    $novels = array_map('kb_novel_out', $db->fetchAll('SELECT * FROM novels ORDER BY id ASC'));

    $orderRows = $db->fetchAll('SELECT * FROM orders ORDER BY id ASC');
    $itemsMap = kb_order_items_grouped(array_map(function ($r) {
        return (int)$r['id'];
    }, $orderRows));
    $orders = [];
    foreach ($orderRows as $r) {
        $oid = (int)$r['id'];
        $orders[] = kb_order_out($r, isset($itemsMap[$oid]) ? $itemsMap[$oid] : []);
    }

    $customers = [];
    foreach ($db->fetchAll('SELECT id, name, identifier, role, tag, note, created_at FROM users ORDER BY id ASC') as $u) {
        $customers[] = [
            'id'         => (int)$u['id'],
            'name'       => (string)$u['name'],
            'identifier' => (string)$u['identifier'],
            'role'       => (string)$u['role'],
            'tag'        => $u['tag'] === null ? null : (string)$u['tag'],
            'note'       => $u['note'] === null ? null : (string)$u['note'],
            'created_at' => (string)$u['created_at'],
        ];
    }

    $banners = array_map('kb_banner_out', $db->fetchAll('SELECT * FROM banners ORDER BY sort_order ASC, id ASC'));
    $posts = array_map('kb_blog_out', $db->fetchAll('SELECT * FROM blog_posts ORDER BY id ASC'));

    $settings = [];
    foreach ($db->fetchAll('SELECT name, value, updated_at FROM settings ORDER BY name ASC') as $s) {
        $settings[(string)$s['name']] = [
            'value'      => $s['value'],
            'updated_at' => (string)$s['updated_at'],
        ];
    }

    $doc = [
        'app'         => 'kokobook-php',
        'version'     => 1,
        'exported_at' => gmdate('c'),
        'note'        => 'password_hash کاربران عمداً در این خروجی نیست.',
        'counts'      => [
            'novels'     => count($novels),
            'orders'     => count($orders),
            'customers'  => count($customers),
            'banners'    => count($banners),
            'blog_posts' => count($posts),
            'settings'   => count($settings),
        ],
        'tables' => [
            'novels'     => $novels,
            'orders'     => $orders,
            'customers'  => $customers,
            'banners'    => $banners,
            'blog_posts' => $posts,
            'settings'   => $settings,
        ],
    ];

    $json = json_encode($doc, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    header('Content-Type: application/json; charset=utf-8');
    header('Content-Disposition: attachment; filename="kokobook-backup-' . date('Y-m-d') . '.json"');
    header('Content-Length: ' . strlen($json));
    echo $json;
    exit;
}

/* =====================================================================
   مسیریابی
   ===================================================================== */

kb_run(function () {
    kb_require_admin();

    $method = kb_method();
    $rawAction = kb_first(['action'], $method === 'GET' ? 'dashboard' : '');
    $action = strtolower(kb_str($rawAction));
    if ($action === '') {
        kb_fail(400, 'missing_action', 'عملیات (action) مشخص نشده است.');
    }

    switch ($action) {
        case 'dashboard':
            kb_require_method('GET');
            kb_admin_dashboard();
            break;

        case 'customers':
            kb_require_method('GET');
            kb_admin_customers();
            break;

        case 'customer_update':
            kb_require_method(['POST', 'PUT', 'PATCH']);
            kb_admin_customer_update();
            break;

        case 'banners':
            kb_require_method('GET');
            kb_admin_banners_list();
            break;

        case 'banner_create':
            kb_require_method('POST');
            kb_admin_banner_create();
            break;

        case 'banner_update':
            kb_require_method(['PUT', 'PATCH']);
            kb_admin_banner_update();
            break;

        case 'banner_delete':
            kb_require_method('DELETE');
            kb_admin_banner_delete();
            break;

        case 'blog_posts':
            kb_require_method('GET');
            kb_admin_blog_list();
            break;

        case 'blog_post':
            kb_require_method('GET');
            kb_admin_blog_get();
            break;

        case 'blog_create':
            kb_require_method('POST');
            kb_admin_blog_create();
            break;

        case 'blog_update':
            kb_require_method(['PUT', 'PATCH']);
            kb_admin_blog_update();
            break;

        case 'blog_delete':
            kb_require_method('DELETE');
            kb_admin_blog_delete();
            break;

        case 'settings':
            kb_require_method('GET');
            kb_admin_settings_get();
            break;

        case 'settings_update':
            kb_require_method(['PUT', 'PATCH']);
            kb_admin_settings_update();
            break;

        case 'export':
            kb_require_method('GET');
            kb_admin_export();
            break;

        default:
            kb_fail(400, 'unknown_action', 'عملیات ناشناخته است.');
    }
});
