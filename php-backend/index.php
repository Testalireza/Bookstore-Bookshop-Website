<?php
/**
 * کوکوبوک — صفحهٔ وضعیت API (فقط اطلاعات عمومی و غیرحساس)
 * آدرس ریشهٔ برنامه را باز کنید تا از سالم بودن نصب مطمئن شوید.
 */
define('KB_ROOT', __DIR__);
header('Content-Type: text/html; charset=utf-8');
header('X-Frame-Options: DENY');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');
header_remove('X-Powered-By');

function h($s)
{
    return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
}

$installed = is_file(KB_ROOT . '/installed.lock');
$novelsCount = null;
$dbError = '';
if ($installed) {
    try {
        require_once KB_ROOT . '/db.php';
        $novelsCount = (int)db()->fetchValue('SELECT COUNT(*) FROM novels');
    } catch (Throwable $e) {
        $dbError = 'اتصال به پایگاه داده برقرار نشد؛ config.php را بررسی کنید.';
    }
}
?>
<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>API کوکوبوک</title>
<style>
  body { margin:0; padding:30px 14px; background:#f2f6fd; color:#13203c; font-family:Tahoma,"Segoe UI",Arial,sans-serif; line-height:1.9; font-size:14px; }
  .card { max-width:700px; margin:0 auto; background:#fff; border:1px solid #dfe6f2; border-radius:18px; padding:24px; box-shadow:0 14px 40px rgba(19,32,60,.08); }
  h1 { font-size:20px; margin:0 0 6px; }
  .ok { color:#0f8a4b; font-weight:800; }
  .bad { color:#c62828; font-weight:800; }
  code { background:#f1f4fa; padding:1px 6px; border-radius:6px; direction:ltr; display:inline-block; font-family:Consolas,monospace; font-size:12.5px; }
  ul { padding-right:20px; }
</style>
</head>
<body>
<div class="card">
  <h1>🐘 API کوکوبوک</h1>
  <?php if (!$installed): ?>
    <p class="bad">هنوز نصب نشده است. فایل <code>install.php</code> را در مرورگر باز کنید.</p>
  <?php elseif ($dbError !== ''): ?>
    <p class="bad"><?= h($dbError) ?></p>
  <?php else: ?>
    <p class="ok">✔ نصب فعال است — <?= h(number_format($novelsCount)) ?> رمان در کاتالوگ.</p>
    <p>آدرس‌های اصلی:</p>
    <ul>
      <li><code>api/novels.php</code> — فهرست، جست‌وجو و جزئیات رمان‌ها</li>
      <li><code>api/content.php</code> — اسلایدها، مجله و تنظیمات عمومی</li>
      <li><code>api/auth.php?action=me</code> — وضعیت ورود</li>
      <li><code>api/orders.php</code> — سفارش‌های کاربر (نیازمند ورود)</li>
      <li><code>api/admin.php</code> — پنل مدیریت (فقط نقش admin)</li>
    </ul>
    <p style="color:#5b6880;font-size:12.5px">این صفحه هیچ اطلاعات حساسی نمایش نمی‌دهد. راهنمای نصب: <code>DEPLOY-FA.md</code> • مستندات API: <code>API.md</code></p>
  <?php endif; ?>
</div>
</body>
</html>
