<?php
/**
 * کوکوبوک — لایهٔ اتصال به پایگاه داده (PDO)
 * -------------------------------------------------------------
 * - یک اتصال singleton به MySQL (اصلی) یا SQLite (آزمایش محلی)
 * - UTF-8 کامل (utf8mb4) برای MySQL
 * - همهٔ پرس‌وجوها Prepared Statement هستند (بدون الحاق مقدار به SQL)
 * - خطاهای اتصال به RuntimeException با پیام تمیز تبدیل می‌شوند
 *
 * استفاده:
 *   db()->fetch('SELECT * FROM novels WHERE id = ?', [$id]);
 *   db()->fetchAll('SELECT * FROM novels WHERE genre LIKE ? ORDER BY id LIMIT 20', ['%,fantasy,%']);
 *   db()->fetchValue('SELECT COUNT(*) FROM novels');
 *   db()->execute('UPDATE novels SET stock = stock - ? WHERE id = ? AND stock >= ?', [$qty, $id, $qty]);
 *   db()->insert('INSERT INTO orders (order_code) VALUES (?)', [$code]);
 *   db()->transaction(function () { ... });
 */

if (!defined('KB_ROOT')) {
    define('KB_ROOT', __DIR__);
}

if (!function_exists('kb_config')) {
    /**
     * خواندن تنظیمات از config.php
     * kb_config()            => کل آرایه
     * kb_config('db_driver') => یک مقدار
     */
    function kb_config($key = null, $default = null)
    {
        static $config = null;
        if ($config === null) {
            $file = KB_ROOT . '/config.php';
            if (!is_file($file)) {
                throw new RuntimeException('فایل config.php پیدا نشد. config.example.php را کپی کرده و تنظیم کنید.');
            }
            $loaded = require $file;
            if (!is_array($loaded)) {
                throw new RuntimeException('ساختار config.php نامعتبر است؛ باید یک آرایه برگرداند.');
            }
            $config = $loaded;
        }
        if ($key === null) {
            return $config;
        }
        return array_key_exists($key, $config) ? $config[$key] : $default;
    }
}

final class Database
{
    /** @var Database|null */
    private static $instance = null;

    /** @var PDO */
    private $pdo;

    /** @var string 'mysql' | 'sqlite' */
    private $driver;

    private function __construct(array $cfg)
    {
        $driver = strtolower((string)($cfg['db_driver'] ?? 'sqlite'));
        if ($driver !== 'mysql' && $driver !== 'sqlite') {
            throw new RuntimeException('مقدار db_driver در config.php باید mysql یا sqlite باشد.');
        }
        $this->driver = $driver;

        $options = [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
            PDO::ATTR_STRINGIFY_FETCHES  => false,
        ];

        try {
            if ($driver === 'mysql') {
                $m = isset($cfg['mysql']) && is_array($cfg['mysql']) ? $cfg['mysql'] : [];
                $host    = (string)($m['host'] ?? 'localhost');
                $port    = (int)($m['port'] ?? 3306);
                $name    = (string)($m['database'] ?? '');
                $charset = (string)($m['charset'] ?? 'utf8mb4');
                if ($name === '') {
                    throw new RuntimeException('نام پایگاه دادهٔ MySQL (mysql.database) در config.php تنظیم نشده است.');
                }
                if (!in_array($charset, ['utf8mb4', 'utf8'], true)) {
                    $charset = 'utf8mb4';
                }
                $dsn = 'mysql:host=' . $host . ';port=' . $port . ';dbname=' . $name . ';charset=' . $charset;
                $this->pdo = new PDO($dsn, (string)($m['username'] ?? ''), (string)($m['password'] ?? ''), $options);
            } else {
                $s = isset($cfg['sqlite']) && is_array($cfg['sqlite']) ? $cfg['sqlite'] : [];
                $path = (string)($s['path'] ?? (KB_ROOT . '/data/kokobook.sqlite'));
                $dir = dirname($path);
                if (!is_dir($dir) && !@mkdir($dir, 0755, true) && !is_dir($dir)) {
                    throw new RuntimeException('پوشهٔ data قابل ساخت نیست: ' . $dir);
                }
                $this->pdo = new PDO('sqlite:' . $path, null, null, $options);
                $this->pdo->exec('PRAGMA foreign_keys = ON');
                $this->pdo->exec('PRAGMA busy_timeout = 5000');
                try {
                    $this->pdo->exec('PRAGMA journal_mode = WAL');
                } catch (Throwable $e) {
                    // WAL روی برخی فایل‌سیستم‌های شبکه‌ای ممکن نیست؛ خاموش نیست، مشکلی نیست
                }
                $this->pdo->exec('PRAGMA synchronous = NORMAL');
            }
        } catch (RuntimeException $e) {
            throw $e;
        } catch (PDOException $e) {
            throw new RuntimeException('اتصال به پایگاه داده ناموفق بود: ' . $e->getMessage(), 0, $e);
        }
    }

    /** @return Database */
    public static function instance()
    {
        if (self::$instance === null) {
            self::$instance = new self(kb_config());
        }
        return self::$instance;
    }

    /** بستن اتصال فعلی (بیشتر برای تست‌ها) */
    public static function reset()
    {
        self::$instance = null;
    }

    /** @return PDO */
    public function pdo()
    {
        return $this->pdo;
    }

    /** @return string 'mysql' | 'sqlite' */
    public function driver()
    {
        return $this->driver;
    }

    /**
     * اجرای یک Prepared Statement و برگرداندن PDOStatement.
     * پارامترها positional هستند: به جای هر ? یک عضو آرایه ($params) می‌نشیند.
     *
     * @param string $sql
     * @param array  $params
     * @return PDOStatement
     */
    public function query($sql, array $params = [])
    {
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($params ? array_values($params) : []);
        return $stmt;
    }

    /** @return array|null یک ردیف یا null */
    public function fetch($sql, array $params = [])
    {
        $row = $this->query($sql, $params)->fetch();
        return $row === false ? null : $row;
    }

    /** @return array فهرست ردیف‌ها */
    public function fetchAll($sql, array $params = [])
    {
        return $this->query($sql, $params)->fetchAll();
    }

    /** @return mixed اولین ستون اولین ردیف یا $default */
    public function fetchValue($sql, array $params = [], $default = null)
    {
        $value = $this->query($sql, $params)->fetchColumn();
        return $value === false ? $default : $value;
    }

    /** @return int تعداد ردیف‌های تحت تأثیر */
    public function execute($sql, array $params = [])
    {
        return $this->query($sql, $params)->rowCount();
    }

    /** @return int شناسهٔ آخرین ردیف درج‌شده (AUTO_INCREMENT / rowid) */
    public function insert($sql, array $params = [])
    {
        $this->query($sql, $params);
        return (int)$this->pdo->lastInsertId();
    }

    public function begin()
    {
        if (!$this->pdo->inTransaction()) {
            $this->pdo->beginTransaction();
        }
    }

    public function commit()
    {
        if ($this->pdo->inTransaction()) {
            $this->pdo->commit();
        }
    }

    public function rollBack()
    {
        if ($this->pdo->inTransaction()) {
            $this->pdo->rollBack();
        }
    }

    public function inTransaction()
    {
        return $this->pdo->inTransaction();
    }

    /**
     * اجرای یک بلوک داخل تراکنش؛ در صورت خطا همه‌چیز rollback می‌شود.
     *
     * @param callable $fn
     * @return mixed خروجی $fn
     */
    public function transaction($fn)
    {
        $this->begin();
        try {
            $result = call_user_func($fn, $this);
            $this->commit();
            return $result;
        } catch (Throwable $e) {
            $this->rollBack();
            throw $e;
        }
    }
}

if (!function_exists('db')) {
    /** @return Database */
    function db()
    {
        return Database::instance();
    }
}

if (!function_exists('kb_is_unique_violation')) {
    /**
     * آیا خطای PDO ناشی از نقض کلید یکتا (duplicate key) است؟
     * MySQL: SQLSTATE 23000 / کد 1062 — SQLite: SQLSTATE 23000 / کد 19 و پیام UNIQUE
     */
    function kb_is_unique_violation(PDOException $e)
    {
        $sqlState = (string)$e->getCode();
        $driverCode = isset($e->errorInfo[1]) ? (int)$e->errorInfo[1] : 0;
        if ($sqlState === '23000' || $sqlState === '23505') {
            return true;
        }
        if ($driverCode === 1062 || $driverCode === 19 || $driverCode === 1555) {
            return true;
        }
        return stripos($e->getMessage(), 'UNIQUE constraint') !== false
            || stripos($e->getMessage(), 'Duplicate entry') !== false;
    }
}
