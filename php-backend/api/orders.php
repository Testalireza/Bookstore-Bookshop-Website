<?php
/**
 * کوکوبوک — سفارش‌ها
 * -------------------------------------------------------------
 * POST  api/orders.php                 ثبت سفارش (مهمان یا واردشده)
 * GET   api/orders.php                 سفارش‌های کاربر واردشده
 *       api/orders.php?scope=all       همهٔ سفارش‌ها با فیلتر status / q / page / per_page (فقط مدیر)
 *       api/orders.php?scope=own       سفارش‌های خود مدیر (اگر مدیر بخواهد)
 * PATCH api/orders.php?id=1            تغییر وضعیت و/یا کد رهگیری (فقط مدیر)
 *       (یا order_code=KB-14001 در query یا بدنه)
 *
 * امنیت محاسبات:
 *   قیمت‌ها، هزینهٔ ارسال، تخفیف و مبلغ کل همیشه روی سرور از روی پایگاه داده
 *   محاسبه می‌شوند؛ هیچ مبلغی از کلاینت پذیرفته نمی‌شود.
 *   موجودی انبار داخل تراکنش و با UPDATE شرطی کم می‌شود تا در فروش هم‌زمان
 *   تعداد فروش از موجودی بیشتر نشود.
 *
 * وضعیت‌ها: جدید | در حال پردازش | ارسال شده | تحویل شده | لغو شده
 *   - رفتن به «لغو شده» موجودی اقلام را به انبار برمی‌گرداند.
 *   - برگشتن از «لغو شده» به وضعیت دیگر موجودی را دوباره کم می‌کند
 *     (اگر موجودی کافی نباشد خطای 409 برمی‌گردد و تغییری اعمال نمی‌شود).
 */

require __DIR__ . '/_bootstrap.php';

/** ساختار صفحه‌بندی (kb_pagination در bootstrap تعریف شده است) */

/**
 * پردازش اقلام سبد خرید ارسالی: اعتبارسنجی و ادغام ردیف‌های یکسان
 * @return array [lines, errors]  lines: [novel_id, qty, spiral]
 */
function kb_orders_parse_items($itemsRaw)
{
    $errors = [];
    $lines = [];
    if (!is_array($itemsRaw) || count($itemsRaw) === 0) {
        return [[], ['items' => 'سبد خرید خالی است؛ حداقل یک کتاب انتخاب کنید.']];
    }
    if (count($itemsRaw) > 40) {
        return [[], ['items' => 'تعداد ردیف‌های سفارش حداکثر ۴۰ است.']];
    }
    $i = 0;
    foreach ($itemsRaw as $it) {
        $i++;
        if (!is_array($it)) {
            return [[], ['items' => 'ساختار یکی از اقلام سبد خرید نامعتبر است.']];
        }
        $nidRaw = null;
        if (array_key_exists('novel_id', $it)) {
            $nidRaw = $it['novel_id'];
        } elseif (array_key_exists('id', $it)) {
            $nidRaw = $it['id'];
        }
        $nid = kb_to_int($nidRaw, 1);
        if ($nid === null) {
            return [[], ['items' => 'شناسهٔ کتاب در ردیف ' . $i . ' معتبر نیست.']];
        }
        if (array_key_exists('qty', $it)) {
            $qty = kb_to_int($it['qty'], 1, 20);
        } else {
            $qty = 1;
        }
        if ($qty === null) {
            return [[], ['items' => 'تعداد کتاب در ردیف ' . $i . ' باید عددی بین ۱ تا ۲۰ باشد.']];
        }
        $spiralRaw = false;
        if (array_key_exists('spiral', $it)) {
            $spiralRaw = $it['spiral'];
        } elseif (array_key_exists('spiral_bind', $it)) {
            $spiralRaw = $it['spiral_bind'];
        }
        $spiral = kb_to_bool($spiralRaw);

        $key = $nid . '|' . ($spiral ? '1' : '0');
        if (isset($lines[$key])) {
            $lines[$key]['qty'] += $qty;
        } else {
            $lines[$key] = ['novel_id' => $nid, 'qty' => $qty, 'spiral' => $spiral];
        }
    }
    $totalQty = 0;
    foreach ($lines as $l) {
        $totalQty += $l['qty'];
        if ($l['qty'] > 20) {
            return [[], ['items' => 'تعداد هر کتاب در هر سفارش حداکثر ۲۰ نسخه است.']];
        }
    }
    if ($totalQty > 60) {
        return [[], ['items' => 'مجموع تعداد کتاب‌های یک سفارش حداکثر ۶۰ نسخه است.']];
    }
    return [array_values($lines), $errors];
}

/** خواندن سفارش کامل (با اقلام) برای خروجی */
function kb_orders_load_full($orderId)
{
    $order = db()->fetch('SELECT * FROM orders WHERE id = ? LIMIT 1', [(int)$orderId]);
    if (!$order) {
        return null;
    }
    $items = db()->fetchAll('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC', [(int)$orderId]);
    return kb_order_out($order, $items);
}

/* =====================================================================
   POST — ثبت سفارش
   ===================================================================== */

function kb_orders_create()
{
    $in = kb_body();
    $errors = [];

    /* ---------- اقلام ---------- */
    $itemsRaw = array_key_exists('items', $in) ? $in['items'] : null;
    list($lines, $itemErrors) = kb_orders_parse_items($itemsRaw);
    if (!empty($itemErrors)) {
        $errors = array_merge($errors, $itemErrors);
    }

    /* ---------- اطلاعات گیرنده ---------- */
    $name = kb_str(kb_first(['customer_name', 'name'], ''));
    if (kb_len($name) < 3 || kb_len($name) > 120) {
        $errors['customer_name'] = 'نام و نام خانوادگی گیرنده باید بین ۳ تا ۱۲۰ کاراکتر باشد.';
    }

    $phoneRaw = kb_first(['phone', 'mobile'], '');
    $phone = kb_norm_phone($phoneRaw);
    if (kb_str($phoneRaw) === '') {
        $errors['phone'] = 'شماره موبایل را وارد کنید.';
    } elseif (!preg_match('/^09\d{9}$/', $phone)) {
        $errors['phone'] = 'شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود.';
    }

    $city = kb_str(kb_first(['city'], ''));
    if (kb_len($city) < 2 || kb_len($city) > 100) {
        $errors['city'] = 'نام شهر باید بین ۲ تا ۱۰۰ کاراکتر باشد.';
    }

    $address = kb_str(kb_first(['address'], ''), true);
    if (kb_len($address) < 10 || kb_len($address) > 500) {
        $errors['address'] = 'نشانی کامل باید بین ۱۰ تا ۵۰۰ کاراکتر باشد.';
    }

    $postalRaw = kb_str(kb_first(['postal_code', 'postal'], ''));
    $postal = null;
    if ($postalRaw !== '') {
        $postal = preg_replace('/\D/', '', kb_en_digits($postalRaw));
        if (!preg_match('/^\d{10}$/', (string)$postal)) {
            $errors['postal_code'] = 'کد پستی باید ۱۰ رقم باشد (یا خالی بماند).';
        }
    }

    $payRaw = kb_str(kb_first(['payment_method', 'pay'], ''));
    $pay = $payRaw === '' ? 'پرداخت آنلاین' : $payRaw;
    if (!in_array($pay, kb_payment_methods(), true)) {
        $errors['payment_method'] = 'روش پرداخت باید یکی از این موارد باشد: ' . implode('، ', kb_payment_methods());
    }

    $note = kb_str(kb_first(['note'], ''), true);
    if (kb_len($note) > 1000) {
        $errors['note'] = 'توضیحات سفارش حداکثر ۱۰۰۰ کاراکتر است.';
    }
    if ($note === '') {
        $note = null;
    }

    if (!empty($errors)) {
        kb_fail(422, 'validation_failed', 'لطفاً خطاهای فرم را برطرف کنید.', $errors);
    }

    /* ---------- خواندن کتاب‌ها از پایگاه داده (منبع حقیقت قیمت و موجودی) ---------- */
    $ids = [];
    foreach ($lines as $l) {
        $ids[] = $l['novel_id'];
    }
    $ids = array_values(array_unique($ids));
    $ph = implode(',', array_fill(0, count($ids), '?'));
    $rows = db()->fetchAll("SELECT id, sku, title, price, old_price, stock FROM novels WHERE id IN ($ph)", $ids);
    $novels = [];
    foreach ($rows as $r) {
        $novels[(int)$r['id']] = $r;
    }
    foreach ($lines as $l) {
        if (!isset($novels[$l['novel_id']])) {
            kb_fail(422, 'novel_not_found', 'یکی از کتاب‌های سبد خرید دیگر در فروشگاه موجود نیست؛ لطفاً سبد خرید را به‌روزرسانی کنید.', [
                'items' => 'کتاب با شناسهٔ ' . $l['novel_id'] . ' پیدا نشد.',
            ]);
        }
    }

    $cfg = kb_pricing_config();
    $subtotal = 0;
    $discount = 0;
    foreach ($lines as $l) {
        $n = $novels[$l['novel_id']];
        $qty = (int)$l['qty'];
        $available = (int)$n['stock'];
        if ($available < $qty) {
            $msg = 'موجودی کتاب «' . $n['title'] . '» کافی نیست؛ موجودی فعلی: ' . $available . ' نسخه.';
            kb_fail(409, 'insufficient_stock', $msg, ['items' => $msg]);
        }
        $unit = (int)$n['price'] + ($l['spiral'] ? $cfg['spiral_price'] : 0);
        $subtotal += $unit * $qty;
        $saving = max(0, (int)$n['old_price'] - (int)$n['price']);
        $discount += $saving * $qty;
    }
    $shipping = $subtotal >= $cfg['free_ship_min'] ? 0 : $cfg['ship_cost'];
    $total = $subtotal + $shipping;

    /* ---------- کاربر مرتبط (در صورت ورود یا وجود حساب با همین شماره) ---------- */
    $userId = null;
    $current = kb_current_user();
    if ($current) {
        $userId = (int)$current['id'];
    } else {
        $found = db()->fetch('SELECT id, role FROM users WHERE identifier = ? LIMIT 1', [$phone]);
        if ($found && (string)$found['role'] !== 'admin') {
            $userId = (int)$found['id'];
        }
    }

    /* ---------- تراکنش: کم‌کردن موجودی + درج سفارش و اقلام ---------- */
    $now = date('Y-m-d H:i:s');
    $orderId = db()->transaction(function () use ($lines, $novels, $cfg, $name, $phone, $city, $address, $postal, $pay, $note, $subtotal, $discount, $shipping, $total, $userId, $now) {
        // ۱) کم‌کردن اتمیک موجودی؛ UPDATE شرطی در فروش هم‌زمان از منفی‌شدن موجودی جلوگیری می‌کند
        foreach ($lines as $l) {
            $n = $novels[$l['novel_id']];
            $qty = (int)$l['qty'];
            $affected = db()->execute(
                'UPDATE novels SET stock = stock - ? WHERE id = ? AND stock >= ?',
                [$qty, (int)$l['novel_id'], $qty]
            );
            if ($affected !== 1) {
                $msg = 'موجودی کتاب «' . $n['title'] . '» کافی نیست؛ ممکن است هم‌زمان با ثبت سفارش شما تغییر کرده باشد. لطفاً دوباره تلاش کنید.';
                kb_fail(409, 'insufficient_stock', $msg, ['items' => $msg]);
            }
        }

        // ۲) درج سفارش با کد موقت، سپس تبدیل به کد نهایی KB-14001 بر اساس شناسهٔ سفارش
        $tmpCode = 'TMP-' . bin2hex(random_bytes(10));
        $orderId = db()->insert(
            'INSERT INTO orders (order_code, user_id, customer_name, phone, city, address, postal_code, payment_method, note, subtotal, discount, shipping, total, status, tracking_code, created_at, updated_at)'
            . ' VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [$tmpCode, $userId, $name, $phone, $city, $address, $postal, $pay, $note, $subtotal, $discount, $shipping, $total, 'جدید', null, $now, $now]
        );
        $code = 'KB-' . (14000 + (int)$orderId);
        db()->execute('UPDATE orders SET order_code = ? WHERE id = ?', [$code, $orderId]);

        // ۳) درج اقلام با قیمت واحدِ محاسبه‌شده روی سرور
        foreach ($lines as $l) {
            $n = $novels[$l['novel_id']];
            $qty = (int)$l['qty'];
            $unit = (int)$n['price'] + ($l['spiral'] ? $cfg['spiral_price'] : 0);
            db()->insert(
                'INSERT INTO order_items (order_id, novel_id, title, unit_price, qty, spiral_bind, line_total) VALUES (?, ?, ?, ?, ?, ?, ?)',
                [(int)$orderId, (int)$l['novel_id'], $n['title'], $unit, $qty, $l['spiral'] ? 1 : 0, $unit * $qty]
            );
        }
        return (int)$orderId;
    });

    $order = kb_orders_load_full($orderId);
    kb_ok([
        'order'   => $order,
        'message' => 'سفارش شما با موفقیت ثبت شد.',
    ], 201);
}

/* =====================================================================
   GET — فهرست سفارش‌ها (کاربر: سفارش‌های خودش / مدیر: همه)
   ===================================================================== */

function kb_orders_list()
{
    $u = kb_require_login();
    $isAdmin = ((string)$u['role'] === 'admin');
    $scope = strtolower(kb_str(kb_get('scope', '')));

    if ($scope === 'all' && !$isAdmin) {
        kb_fail(403, 'forbidden', 'مشاهدهٔ همهٔ سفارش‌ها فقط برای مدیر فروشگاه مجاز است.');
    }

    $page = kb_query_int('page', 1, 1, 100000, 'page');
    $perPage = kb_query_int('per_page', 20, 1, 100, 'per_page');

    /* ---------- سفارش‌های خود کاربر ---------- */
    if (!$isAdmin || $scope === 'own') {
        $identifier = (string)$u['identifier'];
        if (preg_match('/^09\d{9}$/', $identifier)) {
            $where = '(o.user_id = ? OR o.phone = ?)';
            $params = [(int)$u['id'], $identifier];
        } else {
            $where = 'o.user_id = ?';
            $params = [(int)$u['id']];
        }
        $total = (int)db()->fetchValue('SELECT COUNT(*) FROM orders o WHERE ' . $where, $params);
        $offset = ($page - 1) * $perPage;
        $rows = db()->fetchAll(
            'SELECT o.* FROM orders o WHERE ' . $where . ' ORDER BY o.id DESC LIMIT ' . (int)$perPage . ' OFFSET ' . (int)$offset,
            $params
        );
        $itemsMap = kb_order_items_grouped(array_map(function ($r) {
            return (int)$r['id'];
        }, $rows));
        $items = [];
        foreach ($rows as $r) {
            $oid = (int)$r['id'];
            $items[] = kb_order_out($r, isset($itemsMap[$oid]) ? $itemsMap[$oid] : []);
        }
        kb_ok([
            'items'      => $items,
            'pagination' => kb_pagination($page, $perPage, $total),
        ]);
        return;
    }

    /* ---------- همهٔ سفارش‌ها (مدیر) ---------- */
    $where = [];
    $params = [];

    $status = kb_str(kb_get('status', ''));
    if ($status !== '') {
        if (!in_array($status, kb_order_statuses(), true)) {
            $msg = 'وضعیت باید یکی از این مقادیر باشد: ' . implode('، ', kb_order_statuses());
            kb_fail(422, 'validation_failed', $msg, ['status' => $msg]);
        }
        $where[] = 'o.status = ?';
        $params[] = $status;
    }

    $q = kb_str(kb_get('q', ''));
    if (kb_len($q) > 100) {
        kb_fail(422, 'validation_failed', 'عبارت جست‌وجو حداکثر ۱۰۰ کاراکتر است.', ['q' => 'عبارت جست‌وجو حداکثر ۱۰۰ کاراکتر است.']);
    }
    if ($q !== '') {
        $like = kb_like_pattern($q);
        $where[] = "(o.order_code LIKE ? ESCAPE '!' OR o.customer_name LIKE ? ESCAPE '!' OR o.phone LIKE ? ESCAPE '!' OR o.tracking_code LIKE ? ESCAPE '!')";
        $params[] = $like;
        $params[] = $like;
        $params[] = $like;
        $params[] = $like;
    }

    $whereSql = $where ? ' WHERE ' . implode(' AND ', $where) : '';

    // شمارش کل سفارش‌ها به تفکیک وضعیت (برای چیپ‌های فیلتر پنل مدیریت)
    $statusCounts = [];
    foreach (kb_order_statuses() as $s) {
        $statusCounts[$s] = 0;
    }
    foreach (db()->fetchAll('SELECT status, COUNT(*) AS c FROM orders GROUP BY status') as $r) {
        if (array_key_exists((string)$r['status'], $statusCounts)) {
            $statusCounts[(string)$r['status']] = (int)$r['c'];
        }
    }
    $statusCountsOut = [];
    foreach ($statusCounts as $s => $c) {
        $statusCountsOut[] = ['status' => $s, 'count' => $c];
    }

    $total = (int)db()->fetchValue('SELECT COUNT(*) FROM orders o' . $whereSql, $params);
    $offset = ($page - 1) * $perPage;
    $rows = db()->fetchAll(
        'SELECT o.* FROM orders o' . $whereSql . ' ORDER BY o.id DESC LIMIT ' . (int)$perPage . ' OFFSET ' . (int)$offset,
        $params
    );
    $itemsMap = kb_order_items_grouped(array_map(function ($r) {
        return (int)$r['id'];
    }, $rows));
    $items = [];
    foreach ($rows as $r) {
        $oid = (int)$r['id'];
        $items[] = kb_order_out($r, isset($itemsMap[$oid]) ? $itemsMap[$oid] : []);
    }

    kb_ok([
        'items'         => $items,
        'pagination'    => kb_pagination($page, $perPage, $total),
        'status_counts' => $statusCountsOut,
        'filters'       => ['status' => $status !== '' ? $status : null, 'q' => $q],
    ]);
}

/* =====================================================================
   PATCH — تغییر وضعیت / کد رهگیری (فقط مدیر)
   ===================================================================== */

function kb_orders_patch()
{
    kb_require_admin();
    $in = kb_body();

    $idRaw = isset($_GET['id']) ? $_GET['id'] : kb_first(['id', 'order_id'], null);
    $codeRaw = isset($_GET['order_code']) ? $_GET['order_code'] : kb_first(['order_code', 'code'], null);

    $order = null;
    if ($idRaw !== null && $idRaw !== '') {
        $id = kb_to_int($idRaw, 1);
        if ($id === null) {
            kb_fail(422, 'validation_failed', 'شناسهٔ سفارش معتبر نیست.', ['id' => 'شناسهٔ سفارش باید عدد مثبت باشد.']);
        }
        $order = db()->fetch('SELECT * FROM orders WHERE id = ? LIMIT 1', [$id]);
    } elseif ($codeRaw !== null && $codeRaw !== '') {
        $code = strtoupper(kb_str($codeRaw));
        $order = db()->fetch('SELECT * FROM orders WHERE order_code = ? LIMIT 1', [$code]);
    } else {
        kb_fail(422, 'validation_failed', 'شناسه (id) یا کد سفارش (order_code) مشخص نشده است.', ['id' => 'id یا order_code لازم است.']);
    }
    if (!$order) {
        kb_fail(404, 'order_not_found', 'سفارش مورد نظر پیدا نشد.');
    }

    $hasStatus = array_key_exists('status', $in);
    $hasTracking = array_key_exists('tracking_code', $in) || array_key_exists('tracking', $in);
    if (!$hasStatus && !$hasTracking) {
        kb_fail(422, 'validation_failed', 'هیچ فیلدی برای ویرایش ارسال نشده است (status یا tracking_code).');
    }

    $errors = [];
    $oldStatus = (string)$order['status'];
    $newStatus = $oldStatus;
    if ($hasStatus) {
        $ns = kb_str($in['status']);
        if (!in_array($ns, kb_order_statuses(), true)) {
            $errors['status'] = 'وضعیت باید یکی از این مقادیر باشد: ' . implode('، ', kb_order_statuses());
        } else {
            $newStatus = $ns;
        }
    }

    $newTracking = $order['tracking_code'];
    if ($hasTracking) {
        $rawTracking = array_key_exists('tracking_code', $in) ? $in['tracking_code'] : $in['tracking'];
        $tr = kb_str($rawTracking);
        if (kb_len($tr) > 64) {
            $errors['tracking_code'] = 'کد رهگیری حداکثر ۶۴ کاراکتر است.';
        } else {
            $newTracking = ($tr === '') ? null : $tr;
        }
    }
    if (!empty($errors)) {
        kb_fail(422, 'validation_failed', 'لطفاً خطاهای فرم را برطرف کنید.', $errors);
    }

    $orderId = (int)$order['id'];
    $now = date('Y-m-d H:i:s');
    $statusChanges = ($newStatus !== $oldStatus);

    db()->transaction(function () use ($orderId, $oldStatus, $newStatus, $statusChanges, $newTracking, $now) {
        if ($statusChanges) {
            // تغییر وضعیت به‌صورت شرطی: اگر مدیر دیگری هم‌زمان وضعیت را عوض کرده باشد، تغییر دوم رد می‌شود
            $claimed = db()->execute(
                'UPDATE orders SET status = ?, tracking_code = ?, updated_at = ? WHERE id = ? AND status = ?',
                [$newStatus, $newTracking, $now, $orderId, $oldStatus]
            );
            if ($claimed !== 1) {
                kb_fail(409, 'order_changed', 'وضعیت این سفارش هم‌زمان تغییر کرده است؛ صفحه را تازه کنید و دوباره تلاش کنید.');
            }

            if ($newStatus === 'لغو شده') {
                // لغو سفارش: برگرداندن موجودی اقلام به انبار
                $items = db()->fetchAll('SELECT novel_id, qty FROM order_items WHERE order_id = ?', [$orderId]);
                foreach ($items as $it) {
                    if ($it['novel_id'] !== null) {
                        db()->execute('UPDATE novels SET stock = stock + ? WHERE id = ?', [(int)$it['qty'], (int)$it['novel_id']]);
                    }
                }
            } elseif ($oldStatus === 'لغو شده') {
                // فعال‌سازی مجدد سفارش لغوشده: کم‌کردن دوبارهٔ موجودی (فقط اگر کافی باشد)
                $items = db()->fetchAll('SELECT novel_id, title, qty FROM order_items WHERE order_id = ?', [$orderId]);
                foreach ($items as $it) {
                    if ($it['novel_id'] === null) {
                        continue;
                    }
                    $qty = (int)$it['qty'];
                    $affected = db()->execute(
                        'UPDATE novels SET stock = stock - ? WHERE id = ? AND stock >= ?',
                        [$qty, (int)$it['novel_id'], $qty]
                    );
                    if ($affected !== 1) {
                        kb_fail(409, 'insufficient_stock', 'موجودی کتاب «' . $it['title'] . '» برای فعال‌سازی مجدد این سفارش کافی نیست؛ ابتدا موجودی را اصلاح کنید.');
                    }
                }
            }
        } else {
            db()->execute(
                'UPDATE orders SET status = ?, tracking_code = ?, updated_at = ? WHERE id = ?',
                [$newStatus, $newTracking, $now, $orderId]
            );
        }
    });

    kb_ok([
        'order'   => kb_orders_load_full($orderId),
        'message' => 'سفارش به‌روزرسانی شد.',
    ]);
}

/* =====================================================================
   مسیریابی
   ===================================================================== */

kb_run(function () {
    $method = kb_method();
    if ($method === 'GET') {
        kb_orders_list();
    } elseif ($method === 'POST') {
        kb_orders_create();
    } elseif ($method === 'PATCH') {
        kb_orders_patch();
    } else {
        kb_fail(405, 'method_not_allowed', 'این متد HTTP برای این آدرس مجاز نیست.', [], ['Allow: GET, POST, PATCH']);
    }
});
