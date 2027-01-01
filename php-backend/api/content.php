<?php
/**
 * کوکوبوک — محتوای عمومی فروشگاه (بدون نیاز به ورود، فقط خواندنی)
 * -------------------------------------------------------------
 * GET api/content.php                     همهٔ محتوای عمومی (پیش‌فرض)
 * GET api/content.php?action=banners      اسلایدهای فعال
 * GET api/content.php?action=blog         مقالات منتشرشده
 * GET api/content.php?action=post&slug=.. یک مقاله با نامک
 * GET api/content.php?action=settings     تنظیمات عمومی (قیمت سیم‌کشی، ارسال، اطلاعات فروشگاه)
 * GET api/content.php?action=genres       فهرست ژانرها با رنگ و برچسب (برای فرانت‌اند)
 */

require __DIR__ . '/_bootstrap.php';

function kb_public_settings()
{
    $defaults = kb_settings_defaults();
    $current = kb_settings();
    $out = [];
    foreach (kb_settings_public_keys() as $k) {
        $val = array_key_exists($k, $current) ? (string)$current[$k] : (string)$defaults[$k];
        if (in_array($k, ['spiral_price', 'free_ship_min', 'ship_cost'], true)) {
            $out[$k] = (int)$val;
        } else {
            $out[$k] = $val;
        }
    }
    return $out;
}

function kb_public_banners()
{
    $rows = db()->fetchAll('SELECT * FROM banners WHERE active = 1 ORDER BY sort_order ASC, id ASC');
    return array_map('kb_banner_out', $rows);
}

function kb_public_posts()
{
    $rows = db()->fetchAll('SELECT * FROM blog_posts WHERE published = 1 ORDER BY id ASC');
    return array_map('kb_blog_out', $rows);
}

kb_run(function () {
    kb_require_method('GET');
    $action = strtolower(kb_str(kb_get('action', 'all')));
    if ($action === '') {
        $action = 'all';
    }

    switch ($action) {
        case 'all':
            kb_ok([
                'banners'  => kb_public_banners(),
                'blog'     => kb_public_posts(),
                'settings' => kb_public_settings(),
                'genres'   => kb_genres(),
            ]);
            break;

        case 'banners':
            kb_ok(['items' => kb_public_banners()]);
            break;

        case 'blog':
            kb_ok(['items' => kb_public_posts()]);
            break;

        case 'post':
            $slug = strtolower(kb_str(kb_get('slug', '')));
            if ($slug === '') {
                kb_fail(422, 'validation_failed', 'نامک مقاله (slug) مشخص نشده است.', ['slug' => 'slug لازم است.']);
            }
            $row = db()->fetch('SELECT * FROM blog_posts WHERE slug = ? AND published = 1 LIMIT 1', [$slug]);
            if (!$row) {
                kb_fail(404, 'post_not_found', 'مقالهٔ مورد نظر پیدا نشد.');
            }
            kb_ok(['post' => kb_blog_out($row)]);
            break;

        case 'settings':
            kb_ok(['settings' => kb_public_settings()]);
            break;

        case 'genres':
            kb_ok(['items' => kb_genres()]);
            break;

        default:
            kb_fail(400, 'unknown_action', 'عملیات ناشناخته است.');
    }
});
