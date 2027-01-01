<?php
/**
 * کوکوبوک — کاتالوگ رمان‌ها
 * -------------------------------------------------------------
 * GET    api/novels.php                     فهرست با جست‌وجو/ژانر/مرتب‌سازی/صفحه‌بندی
 * GET    api/novels.php?id=355857           اطلاعات یک رمان
 * GET    api/novels.php?sku=ZM-...          اطلاعات یک رمان با SKU
 * POST   api/novels.php                     افزودن رمان (فقط مدیر)
 * PUT    api/novels.php?id=...              ویرایش رمان (فقط مدیر) — PATCH هم پذیرفته می‌شود
 * DELETE api/novels.php?id=...              حذف رمان (فقط مدیر)
 *
 * پارامترهای فهرست:
 *   q / search   عبارت جست‌وجو (چند کلمه = همه باید پیدا شوند)
 *   cat / genre  all | trend | fantasy | romance | mystery | scifi | classic | historical | adventure | drama | other
 *   sort         bestseller (پیش‌فرض) | cheap | expensive | discount | newest | rating
 *   page         شمارهٔ صفحه (پیش‌فرض 1)
 *   per_page     تعداد در هر صفحه 1..100 (پیش‌فرض 20)
 *   in_stock     با مقدار 1 فقط کتاب‌های موجود
 */

require __DIR__ . '/_bootstrap.php';

/** عبارت امتیاز محبوبیت (هم‌راستا با trendScore فرانت‌اند) */
function kb_trend_expr($prefix = '')
{
    return '(' . $prefix . 'rating * 12 + (CASE WHEN ' . $prefix . 'review_count > 40 THEN 40 ELSE ' . $prefix . 'review_count END) * 0.9 + ' . $prefix . 'off_percent * 0.6)';
}

/**
 * اعتبارسنجی ورودی رمان (ایجاد یا ویرایش جزئی)
 * @param array      $in
 * @param array|null $existing ردیف فعلی در حالت ویرایش، null در حالت ایجاد
 * @return array [data, errors]
 */
function kb_novel_validate(array $in, $existing)
{
    $isCreate = ($existing === null);
    $out = [];
    $errors = [];

    /* --- sku --- */
    if (array_key_exists('sku', $in) && kb_str($in['sku']) !== '') {
        $sku = strtoupper(kb_str($in['sku']));
        if (kb_len($sku) > 64) {
            $errors['sku'] = 'کد SKU حداکثر ۶۴ کاراکتر است.';
        } elseif (!preg_match('/^[A-Z0-9_\-\.]+$/', $sku)) {
            $errors['sku'] = 'کد SKU فقط می‌تواند شامل حروف انگلیسی، عدد، خط تیره، _ و نقطه باشد.';
        } else {
            $out['sku'] = $sku;
        }
    }

    /* --- title --- */
    if ($isCreate || array_key_exists('title', $in)) {
        $title = kb_str(array_key_exists('title', $in) ? $in['title'] : '');
        if ($title === '') {
            $errors['title'] = 'عنوان کتاب الزامی است.';
        } elseif (kb_len($title) > 255) {
            $errors['title'] = 'عنوان کتاب حداکثر ۲۵۵ کاراکتر است.';
        } else {
            $out['title'] = $title;
        }
    }

    /* --- author --- */
    if ($isCreate || array_key_exists('author', $in)) {
        $author = kb_str(array_key_exists('author', $in) ? $in['author'] : '');
        if (kb_len($author) > 255) {
            $errors['author'] = 'نام نویسنده حداکثر ۲۵۵ کاراکتر است.';
        } else {
            $out['author'] = $author;
        }
    }

    /* --- price --- */
    if (array_key_exists('price', $in)) {
        $price = kb_to_int($in['price'], 0, 1000000000);
        if ($price === null) {
            $errors['price'] = 'قیمت باید عددی بین ۰ تا ۱٬۰۰۰٬۰۰۰٬۰۰۰ تومان باشد.';
        } else {
            $out['price'] = $price;
        }
    } elseif ($isCreate) {
        $errors['price'] = 'قیمت کتاب الزامی است.';
    }

    /* --- old_price --- */
    if (array_key_exists('old_price', $in) && kb_str($in['old_price']) !== '') {
        $oldPrice = kb_to_int($in['old_price'], 0, 1000000000);
        if ($oldPrice === null) {
            $errors['old_price'] = 'قیمت قبلی باید عددی بین ۰ تا ۱٬۰۰۰٬۰۰۰٬۰۰۰ تومان باشد.';
        } else {
            $out['old_price'] = $oldPrice;
        }
    }

    $finalPrice = array_key_exists('price', $out) ? $out['price'] : ($isCreate ? null : (int)$existing['price']);
    $finalOld = array_key_exists('old_price', $out) ? $out['old_price'] : ($isCreate ? null : (int)$existing['old_price']);

    if ($isCreate && $finalOld === null && $finalPrice !== null) {
        $finalOld = $finalPrice;
        $out['old_price'] = $finalOld;
    }
    if (($isCreate || array_key_exists('price', $in) || array_key_exists('old_price', $in))
        && $finalPrice !== null && $finalOld !== null && $finalOld < $finalPrice) {
        $finalOld = $finalPrice;
        $out['old_price'] = $finalOld;
    }

    /* --- off_percent --- */
    if (array_key_exists('off_percent', $in) && kb_str($in['off_percent']) !== '') {
        $off = kb_to_int($in['off_percent'], 0, 100);
        if ($off === null) {
            $errors['off_percent'] = 'درصد تخفیف باید عددی بین ۰ تا ۱۰۰ باشد.';
        } else {
            $out['off_percent'] = $off;
        }
    } elseif ($isCreate || array_key_exists('price', $in) || array_key_exists('old_price', $in)) {
        if ($finalPrice !== null && $finalOld !== null) {
            $calc = $finalOld > 0 ? (int)round((1 - ($finalPrice / $finalOld)) * 100) : 0;
            $out['off_percent'] = max(0, min(100, $calc));
        }
    }

    /* --- rating --- */
    if (array_key_exists('rating', $in) && kb_str($in['rating']) !== '') {
        $rating = kb_to_float($in['rating'], 0, 5);
        if ($rating === null) {
            $errors['rating'] = 'امتیاز باید عددی بین ۰ تا ۵ باشد.';
        } else {
            $out['rating'] = round($rating, 2);
        }
    } elseif ($isCreate) {
        $out['rating'] = 0;
    }

    /* --- review_count --- */
    if (array_key_exists('review_count', $in) && kb_str($in['review_count']) !== '') {
        $rc = kb_to_int($in['review_count'], 0, 10000000);
        if ($rc === null) {
            $errors['review_count'] = 'تعداد دیدگاه‌ها باید عددی نامنفی باشد.';
        } else {
            $out['review_count'] = $rc;
        }
    } elseif ($isCreate) {
        $out['review_count'] = 0;
    }

    /* --- stock --- */
    if (array_key_exists('stock', $in) && kb_str($in['stock']) !== '') {
        $stock = kb_to_int($in['stock'], 0, 10000000);
        if ($stock === null) {
            $errors['stock'] = 'موجودی باید عددی نامنفی باشد.';
        } else {
            $out['stock'] = $stock;
        }
    } elseif ($isCreate) {
        $out['stock'] = 0;
    }

    /* --- pages --- */
    if ($isCreate || array_key_exists('pages', $in)) {
        $rawPages = array_key_exists('pages', $in) ? $in['pages'] : null;
        if ($rawPages === null || kb_str($rawPages) === '') {
            $out['pages'] = null;
        } else {
            $pages = kb_to_int($rawPages, 1, 100000);
            if ($pages === null) {
                $errors['pages'] = 'تعداد صفحات باید عدد مثبت باشد (یا خالی بماند).';
            } else {
                $out['pages'] = $pages;
            }
        }
    }

    /* --- genre --- */
    if ($isCreate || array_key_exists('genre', $in)) {
        $rawGenre = array_key_exists('genre', $in) ? $in['genre'] : null;
        $list = [];
        if (is_array($rawGenre)) {
            foreach ($rawGenre as $g) {
                $g = strtolower(kb_str($g));
                if ($g !== '') {
                    $list[] = $g;
                }
            }
        } elseif ($rawGenre !== null) {
            $s = kb_str($rawGenre);
            $s = str_replace(['،', ' '], ',', $s);
            foreach (explode(',', $s) as $g) {
                $g = strtolower(trim($g));
                if ($g !== '') {
                    $list[] = $g;
                }
            }
        }
        $list = array_values(array_unique($list));
        $allowed = kb_genre_keys(false);
        $invalid = [];
        $valid = [];
        foreach ($list as $g) {
            if (in_array($g, $allowed, true)) {
                $valid[] = $g;
            } else {
                $invalid[] = $g;
            }
        }
        if (!empty($invalid)) {
            $errors['genre'] = 'ژانر نامعتبر: ' . implode('، ', $invalid) . '. ژانرهای مجاز: ' . implode('، ', $allowed);
        } elseif (empty($valid)) {
            $valid = ['other'];
        }
        if (!isset($errors['genre'])) {
            $out['genre'] = ',' . implode(',', $valid) . ',';
        }
    }

    /* --- level / binding / size --- */
    foreach (['level', 'binding', 'size'] as $f) {
        if ($isCreate || array_key_exists($f, $in)) {
            $val = kb_str(array_key_exists($f, $in) ? $in[$f] : '');
            if (kb_len($val) > 60) {
                $errors[$f] = 'این مقدار حداکثر ۶۰ کاراکتر است.';
            } else {
                $out[$f] = $val;
            }
        }
    }

    /* --- description --- */
    if ($isCreate || array_key_exists('description', $in)) {
        $desc = kb_str(array_key_exists('description', $in) ? $in['description'] : '', true);
        if (kb_len($desc) > 10000) {
            $errors['description'] = 'توضیحات حداکثر ۱۰٬۰۰۰ کاراکتر است.';
        } else {
            $out['description'] = $desc;
        }
    }

    /* --- cover_index --- */
    if ($isCreate || array_key_exists('cover_index', $in)) {
        $rawCover = array_key_exists('cover_index', $in) ? $in['cover_index'] : null;
        if ($rawCover === null || $rawCover === '') {
            $out['cover_index'] = -1;
        } else {
            $cover = kb_to_int($rawCover, -1, 1000000);
            if ($cover === null) {
                $errors['cover_index'] = 'شمارهٔ کاور باید عدد صحیح بین ۱- تا ۱٬۰۰۰٬۰۰۰ باشد.';
            } else {
                $out['cover_index'] = $cover;
            }
        }
    }

    return [$out, $errors];
}

/* =====================================================================
   GET — فهرست و تک‌رمان
   ===================================================================== */

function kb_novels_get()
{
    /* ---------- تک‌رمان با id ---------- */
    if (isset($_GET['id']) && $_GET['id'] !== '') {
        $id = kb_to_int($_GET['id'], 1);
        if ($id === null) {
            kb_fail(422, 'validation_failed', 'شناسهٔ کتاب معتبر نیست.', ['id' => 'شناسهٔ کتاب باید عدد مثبت باشد.']);
        }
        $row = db()->fetch('SELECT * FROM novels WHERE id = ? LIMIT 1', [$id]);
        if (!$row) {
            kb_fail(404, 'novel_not_found', 'کتاب مورد نظر پیدا نشد.');
        }
        kb_ok(['novel' => kb_novel_out($row)]);
        return;
    }

    /* ---------- تک‌رمان با sku ---------- */
    if (isset($_GET['sku']) && $_GET['sku'] !== '') {
        $sku = strtoupper(kb_str($_GET['sku']));
        $row = db()->fetch('SELECT * FROM novels WHERE sku = ? LIMIT 1', [$sku]);
        if (!$row) {
            kb_fail(404, 'novel_not_found', 'کتاب مورد نظر پیدا نشد.');
        }
        kb_ok(['novel' => kb_novel_out($row)]);
        return;
    }

    /* ---------- فهرست ---------- */
    $q = kb_str(kb_get('q', kb_get('search', '')));
    if (kb_len($q) > 100) {
        kb_fail(422, 'validation_failed', 'عبارت جست‌وجو حداکثر ۱۰۰ کاراکتر است.', ['q' => 'عبارت جست‌وجو حداکثر ۱۰۰ کاراکتر است.']);
    }

    $cat = strtolower(kb_str(kb_get('cat', kb_get('genre', ''))));
    if ($cat === '') {
        $cat = 'all';
    }
    if (!preg_match('/^[a-z_]{1,30}$/', $cat)) {
        kb_fail(422, 'validation_failed', 'ژانر انتخاب‌شده معتبر نیست.', ['cat' => 'ژانر باید یکی از کلیدهای ژانر (مثل fantasy) یا all/trend باشد.']);
    }

    $sort = strtolower(kb_str(kb_get('sort', 'bestseller')));
    if ($sort === '') {
        $sort = 'bestseller';
    }
    $allowedSorts = ['bestseller', 'cheap', 'expensive', 'discount', 'newest', 'rating'];
    if (!in_array($sort, $allowedSorts, true)) {
        kb_fail(422, 'validation_failed', 'نوع مرتب‌سازی معتبر نیست.', ['sort' => 'sort باید یکی از این مقادیر باشد: ' . implode(', ', $allowedSorts)]);
    }

    $page = kb_query_int('page', 1, 1, 100000, 'page');
    $perPage = kb_query_int('per_page', 20, 1, 100, 'per_page');
    $inStock = kb_to_bool(kb_get('in_stock', ''));

    // ترتیب‌ها دقیقاً مثل sortNovels فرانت‌اند؛ در تساوي، ترتیب کاتالوگ اصلی
    // (cover_index صعودی) رعایت می‌شود تا نتیجه با فروشگاه استاتیک یکسان باشد.
    $orders = [
        'bestseller' => kb_trend_expr('n.') . ' DESC, n.cover_index ASC, n.id ASC',
        'cheap'      => 'n.price ASC, n.cover_index ASC, n.id ASC',
        'expensive'  => 'n.price DESC, n.cover_index ASC, n.id ASC',
        'discount'   => 'n.off_percent DESC, ' . kb_trend_expr('n.') . ' DESC, n.cover_index ASC, n.id ASC',
        'newest'     => 'n.cover_index ASC, n.id DESC',
        'rating'     => 'n.rating DESC, n.review_count DESC, n.cover_index ASC, n.id ASC',
    ];

    $where = [];
    $params = [];

    if ($inStock) {
        $where[] = 'n.stock > 0';
    }

    if ($cat === 'trend') {
        // ترند بوک‌تاک: ۶۰ کتاب موجود با بالاترین امتیاز محبوبیت (مثل trendList فرانت‌اند)
        $from = 'FROM (SELECT * FROM novels WHERE stock > 0 ORDER BY ' . kb_trend_expr('') . ' DESC, cover_index ASC, id ASC LIMIT 60) n';
    } else {
        $from = 'FROM novels n';
        if ($cat !== 'all') {
            $where[] = 'n.genre LIKE ?';
            $params[] = '%,' . $cat . ',%';
        }
    }

    /* ---------- جست‌وجوی چندکلمه‌ای ---------- */
    if ($q !== '') {
        $norm = function ($s) {
            $s = mb_strtolower($s, 'UTF-8');
            $s = str_replace("\u{200C}", ' ', $s);
            $s = preg_replace('/\s+/u', ' ', trim($s));
            return $s;
        };
        $nq = $norm($q);
        $tokens = array_values(array_unique(array_filter(explode(' ', $nq), function ($t) {
            return $t !== '';
        })));
        $tokens = array_slice($tokens, 0, 8);
        foreach ($tokens as $t) {
            $like = kb_like_pattern($t);
            $clauses = [
                "n.title LIKE ? ESCAPE '!'",
                "n.author LIKE ? ESCAPE '!'",
                "n.sku LIKE ? ESCAPE '!'",
                "n.description LIKE ? ESCAPE '!'",
            ];
            $p = [$like, $like, $like, $like];
            foreach (kb_genres() as $g) {
                $hay = $norm($g['label'] . ' ' . $g['short'] . ' ' . $g['key']);
                if (mb_strpos($hay, $t) !== false) {
                    $clauses[] = 'n.genre LIKE ?';
                    $p[] = '%,' . $g['key'] . ',%';
                }
            }
            $where[] = '(' . implode(' OR ', $clauses) . ')';
            $params = array_merge($params, $p);
        }
    }

    $whereSql = $where ? ' WHERE ' . implode(' AND ', $where) : '';
    $offset = ($page - 1) * $perPage;

    $total = (int)db()->fetchValue('SELECT COUNT(*) ' . $from . $whereSql, $params);
    $rows = db()->fetchAll(
        'SELECT n.* ' . $from . $whereSql . ' ORDER BY ' . $orders[$sort] . ' LIMIT ' . (int)$perPage . ' OFFSET ' . (int)$offset,
        $params
    );

    $totalPages = $total > 0 ? (int)ceil($total / $perPage) : 0;

    kb_ok([
        'items'      => array_map('kb_novel_out', $rows),
        'pagination' => [
            'page'        => $page,
            'per_page'    => $perPage,
            'total'       => $total,
            'total_pages' => $totalPages,
            'has_more'    => ($page * $perPage) < $total,
            'has_prev'    => $page > 1,
        ],
        'query' => [
            'q'        => $q,
            'genre'    => $cat,
            'sort'     => $sort,
            'in_stock' => $inStock,
        ],
    ]);
}

/* =====================================================================
   POST / PUT / PATCH / DELETE — مدیریت کاتالوگ (فقط مدیر)
   ===================================================================== */

function kb_novels_create()
{
    $in = kb_body();
    list($data, $errors) = kb_novel_validate($in, null);
    if (!empty($errors)) {
        kb_fail(422, 'validation_failed', 'لطفاً خطاهای فرم را برطرف کنید.', $errors);
    }

    // SKU تولیدی در صورت ارسال‌نشدن
    if (!isset($data['sku']) || $data['sku'] === '') {
        do {
            $candidate = 'KB-' . strtoupper(bin2hex(random_bytes(4)));
            $clash = db()->fetch('SELECT id FROM novels WHERE sku = ? LIMIT 1', [$candidate]);
        } while ($clash);
        $data['sku'] = $candidate;
    } else {
        $clash = db()->fetch('SELECT id FROM novels WHERE sku = ? LIMIT 1', [$data['sku']]);
        if ($clash) {
            kb_fail(409, 'sku_taken', 'این کد SKU قبلاً برای کتاب دیگری ثبت شده است.', ['sku' => 'این کد SKU تکراری است.']);
        }
    }

    $data['created_at'] = date('Y-m-d H:i:s');
    $cols = array_keys($data);
    $sql = 'INSERT INTO novels (' . implode(', ', $cols) . ') VALUES (' . implode(', ', array_fill(0, count($cols), '?')) . ')';

    try {
        $id = db()->insert($sql, array_values($data));
    } catch (PDOException $e) {
        if (kb_is_unique_violation($e)) {
            kb_fail(409, 'sku_taken', 'این کد SKU قبلاً برای کتاب دیگری ثبت شده است.', ['sku' => 'این کد SKU تکراری است.']);
        }
        throw $e;
    }

    $row = db()->fetch('SELECT * FROM novels WHERE id = ? LIMIT 1', [$id]);
    kb_ok(['novel' => kb_novel_out($row), 'message' => 'کتاب با موفقیت اضافه شد.'], 201);
}

function kb_novels_update()
{
    $id = kb_first(['id', 'novel_id'], null);
    if (isset($_GET['id'])) {
        $id = $_GET['id'];
    }
    $idNum = kb_to_int($id, 1);
    if ($idNum === null) {
        kb_fail(422, 'validation_failed', 'شناسهٔ کتاب (id) مشخص یا معتبر نیست.', ['id' => 'شناسهٔ کتاب باید عدد مثبت باشد.']);
    }
    $existing = db()->fetch('SELECT * FROM novels WHERE id = ? LIMIT 1', [$idNum]);
    if (!$existing) {
        kb_fail(404, 'novel_not_found', 'کتاب مورد نظر پیدا نشد.');
    }

    $in = kb_body();
    list($data, $errors) = kb_novel_validate($in, $existing);
    if (!empty($errors)) {
        kb_fail(422, 'validation_failed', 'لطفاً خطاهای فرم را برطرف کنید.', $errors);
    }
    if (empty($data)) {
        kb_fail(422, 'validation_failed', 'هیچ فیلدی برای ویرایش ارسال نشده است.');
    }

    if (isset($data['sku'])) {
        $clash = db()->fetch('SELECT id FROM novels WHERE sku = ? AND id <> ? LIMIT 1', [$data['sku'], $idNum]);
        if ($clash) {
            kb_fail(409, 'sku_taken', 'این کد SKU قبلاً برای کتاب دیگری ثبت شده است.', ['sku' => 'این کد SKU تکراری است.']);
        }
    }

    $set = [];
    $params = [];
    foreach ($data as $col => $val) {
        $set[] = $col . ' = ?';
        $params[] = $val;
    }
    $params[] = $idNum;
    try {
        db()->execute('UPDATE novels SET ' . implode(', ', $set) . ' WHERE id = ?', $params);
    } catch (PDOException $e) {
        if (kb_is_unique_violation($e)) {
            kb_fail(409, 'sku_taken', 'این کد SKU قبلاً برای کتاب دیگری ثبت شده است.', ['sku' => 'این کد SKU تکراری است.']);
        }
        throw $e;
    }

    $row = db()->fetch('SELECT * FROM novels WHERE id = ? LIMIT 1', [$idNum]);
    kb_ok(['novel' => kb_novel_out($row), 'message' => 'اطلاعات کتاب به‌روزرسانی شد.']);
}

function kb_novels_delete()
{
    $id = isset($_GET['id']) ? $_GET['id'] : kb_first(['id', 'novel_id'], null);
    $idNum = kb_to_int($id, 1);
    if ($idNum === null) {
        kb_fail(422, 'validation_failed', 'شناسهٔ کتاب (id) مشخص یا معتبر نیست.', ['id' => 'شناسهٔ کتاب باید عدد مثبت باشد.']);
    }
    $existing = db()->fetch('SELECT id, title FROM novels WHERE id = ? LIMIT 1', [$idNum]);
    if (!$existing) {
        kb_fail(404, 'novel_not_found', 'کتاب مورد نظر پیدا نشد.');
    }
    db()->execute('DELETE FROM novels WHERE id = ?', [$idNum]);
    kb_ok([
        'deleted' => true,
        'id'      => $idNum,
        'message' => 'کتاب حذف شد. سفارش‌های قبلی و اقلام آن‌ها بدون تغییر باقی می‌مانند.',
    ]);
}

/* =====================================================================
   مسیریابی
   ===================================================================== */

kb_run(function () {
    $method = kb_method();
    if ($method === 'GET') {
        kb_novels_get();
        return;
    }
    if (in_array($method, ['POST', 'PUT', 'PATCH', 'DELETE'], true)) {
        kb_require_admin();
        if ($method === 'POST') {
            kb_novels_create();
        } elseif ($method === 'PUT' || $method === 'PATCH') {
            kb_novels_update();
        } else {
            kb_novels_delete();
        }
        return;
    }
    kb_fail(405, 'method_not_allowed', 'این متد HTTP برای این آدرس مجاز نیست.', [], ['Allow: GET, POST, PUT, PATCH, DELETE']);
});
