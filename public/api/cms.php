<?php
/**
 * Rubber Hills Kindergarten – Website CMS API (PHP, for GoDaddy / cPanel)
 *
 * Endpoints (all via /api/cms.php?action=...):
 *   GET  status          → { setupRequired }
 *   POST setup           → create the single admin account (needs ADMIN_SETUP_KEY from config.php)
 *   POST login           → { token }
 *   GET  verify          → checks the token (auth)
 *   POST logout          → no-op (tokens are stateless; client forgets it)
 *   GET  content         → { content } saved website content (public)
 *   POST save            → save website content (auth)
 *   POST upload          → upload an image or the brochure PDF (auth, multipart)
 *   POST delete-file     → delete a previously uploaded file (auth)
 *   POST change-password → change the admin password (auth)
 *
 * Storage
 *   Private data (admin account, content, backups) is kept OUTSIDE the public
 *   web folder when the host allows it (../rh-cms-data next to public_html),
 *   otherwise in public_html/cms-data protected by a deny-all .htaccess.
 *   Uploaded images/PDFs go to public_html/uploads/ (scripts blocked there).
 *   Re-uploading the website build does not touch either folder.
 */

declare(strict_types=1);

header('Content-Type: application/json; charset=UTF-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('X-Robots-Tag: noindex, nofollow');

const MAX_CONTENT_BYTES = 2 * 1024 * 1024;   // 2 MB of JSON text
const MAX_IMAGE_BYTES   = 10 * 1024 * 1024;  // 10 MB per image
const MAX_PDF_BYTES     = 25 * 1024 * 1024;  // 25 MB brochure
const TOKEN_TTL         = 8 * 3600;          // admin session: 8 hours
const MAX_FAILED_LOGINS = 5;                 // per 15 minutes per IP
const LOCKOUT_SECONDS   = 15 * 60;
const KEEP_BACKUPS      = 20;

$webRoot = dirname(__DIR__);

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function respond(int $status, array $data): void {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function fail(int $status, string $message): void {
    respond($status, ['error' => $message]);
}

function readJsonBody(int $maxBytes = MAX_CONTENT_BYTES + 4096): array {
    $raw = file_get_contents('php://input');
    if ($raw === false || $raw === '') return [];
    if (strlen($raw) > $maxBytes) fail(413, 'The data sent is too large.');
    $data = json_decode($raw, true);
    if (!is_array($data)) fail(400, 'Invalid request data.');
    return $data;
}

function ensureDir(string $dir): bool {
    return is_dir($dir) || @mkdir($dir, 0755, true);
}

function writeFileAtomic(string $path, string $contents): bool {
    $tmp = $path . '.tmp-' . bin2hex(random_bytes(4));
    if (@file_put_contents($tmp, $contents, LOCK_EX) === false) return false;
    if (!@rename($tmp, $path)) {
        @unlink($tmp);
        return false;
    }
    return true;
}

function readJsonFile(string $path): array {
    if (!is_file($path)) return [];
    $data = json_decode((string)@file_get_contents($path), true);
    return is_array($data) ? $data : [];
}

/** Private data folder (outside public_html when possible). */
function dataDir(string $webRoot): string {
    static $dir = null;
    if ($dir !== null) return $dir;

    $outside = dirname($webRoot) . '/rh-cms-data';
    if ((is_dir($outside) || @mkdir($outside, 0750, true)) && is_writable($outside)) {
        $dir = $outside;
    } else {
        $dir = $webRoot . '/cms-data';
        ensureDir($dir);
        $ht = $dir . '/.htaccess';
        if (!is_file($ht)) {
            @file_put_contents($ht, "Require all denied\n<IfModule !mod_authz_core.c>\n  Deny from all\n</IfModule>\nOptions -Indexes\n");
        }
    }
    ensureDir($dir . '/backups');
    return $dir;
}

function uploadsDir(string $webRoot, string $sub): string {
    $base = $webRoot . '/uploads';
    ensureDir($base);
    $ht = $base . '/.htaccess';
    if (!is_file($ht)) {
        // Never execute scripts from the uploads folder; no directory listing.
        @file_put_contents($ht, "Options -Indexes\n<FilesMatch \"\\.(php[0-9]?|phtml|phar|cgi|pl|py|sh|htaccess)$\">\n  Require all denied\n</FilesMatch>\n");
    }
    $dir = $base . '/' . $sub;
    ensureDir($dir);
    return $dir;
}

function loadConfig(): array {
    $file = __DIR__ . '/config.php';
    if (!is_file($file)) return [];
    $config = include $file;
    return is_array($config) ? $config : [];
}

function clientIpKey(): string {
    return hash('sha256', (string)($_SERVER['REMOTE_ADDR'] ?? 'unknown'));
}

/* ------------------------------------------------------------------ */
/* Auth                                                                */
/* ------------------------------------------------------------------ */

function authFile(string $webRoot): string { return dataDir($webRoot) . '/admin-account.json'; }

function getAccount(string $webRoot): array {
    $acc = readJsonFile(authFile($webRoot));
    return (!empty($acc['username']) && !empty($acc['passwordHash']) && !empty($acc['secret'])) ? $acc : [];
}

function b64url(string $s): string { return rtrim(strtr(base64_encode($s), '+/', '-_'), '='); }
function b64urlDecode(string $s): string { return (string)base64_decode(strtr($s, '-_', '+/')); }

/** Changing the password changes this, which signs out every old session. */
function passwordVersion(array $acc): string { return substr(hash('sha256', $acc['passwordHash']), 0, 16); }

function createToken(array $acc): string {
    $payload = b64url(json_encode(['u' => $acc['username'], 'v' => passwordVersion($acc), 'exp' => time() + TOKEN_TTL]));
    return $payload . '.' . hash_hmac('sha256', $payload, $acc['secret']);
}

function verifyToken(string $token, array $acc): bool {
    if (!$acc || substr_count($token, '.') !== 1) return false;
    [$payload, $sig] = explode('.', $token, 2);
    if (!hash_equals(hash_hmac('sha256', $payload, $acc['secret']), $sig)) return false;
    $data = json_decode(b64urlDecode($payload), true);
    return is_array($data)
        && ($data['exp'] ?? 0) > time()
        && ($data['v'] ?? '') === passwordVersion($acc)
        && ($data['u'] ?? '') === $acc['username'];
}

function bearerToken(): string {
    // Custom header first: some Apache/cPanel setups strip "Authorization".
    $custom = (string)($_SERVER['HTTP_X_ADMIN_TOKEN'] ?? '');
    if ($custom !== '') return trim($custom);
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if (!$header && function_exists('getallheaders')) {
        foreach (getallheaders() as $k => $v) {
            if (strtolower($k) === 'authorization') { $header = $v; break; }
        }
    }
    return preg_match('/Bearer\s+(\S+)/i', $header, $m) ? $m[1] : '';
}

function requireAuth(string $webRoot): array {
    $acc = getAccount($webRoot);
    if (!verifyToken(bearerToken(), $acc)) fail(401, 'Your session has expired. Please log in again.');
    return $acc;
}

function attemptsFile(string $webRoot): string { return dataDir($webRoot) . '/login-attempts.json'; }

function lockoutRemaining(string $webRoot): int {
    $all = readJsonFile(attemptsFile($webRoot));
    $rec = $all[clientIpKey()] ?? null;
    if (!$rec) return 0;
    if (($rec['first'] ?? 0) + LOCKOUT_SECONDS < time()) return 0;
    return ($rec['count'] ?? 0) >= MAX_FAILED_LOGINS ? ($rec['first'] + LOCKOUT_SECONDS - time()) : 0;
}

function recordFailedLogin(string $webRoot): void {
    $file = attemptsFile($webRoot);
    $all = readJsonFile($file);
    $now = time();
    foreach ($all as $k => $r) {
        if (($r['first'] ?? 0) + LOCKOUT_SECONDS < $now) unset($all[$k]);
    }
    $key = clientIpKey();
    $rec = $all[$key] ?? ['first' => $now, 'count' => 0];
    $rec['count']++;
    $all[$key] = $rec;
    writeFileAtomic($file, json_encode($all));
}

function clearFailedLogins(string $webRoot): void {
    $file = attemptsFile($webRoot);
    $all = readJsonFile($file);
    unset($all[clientIpKey()]);
    writeFileAtomic($file, json_encode($all));
}

function validatePassword(string $pw): void {
    if (strlen($pw) < 8) fail(400, 'Password must be at least 8 characters.');
    if (strlen($pw) > 200) fail(400, 'Password is too long.');
    if (!preg_match('/[A-Za-z]/', $pw) || !preg_match('/[0-9]/', $pw)) {
        fail(400, 'Password must contain both letters and numbers.');
    }
}

/* ------------------------------------------------------------------ */
/* Content sanitising                                                  */
/* ------------------------------------------------------------------ */

const URL_KEYS = ['src', 'url', 'photo', 'facebook', 'instagram'];

/** Allow only site-relative paths or http(s) links (blocks javascript: etc). */
function safeUrl(string $v): string {
    $v = trim($v);
    if ($v === '') return '';
    if (preg_match('#^/(?!/)#', $v)) return $v;
    if (preg_match('#^https?://#i', $v)) return $v;
    return '';
}

function sanitizeContent($value, string $key = '', int $depth = 0) {
    if ($depth > 12) return null;
    if (is_array($value)) {
        $out = [];
        $isList = array_keys($value) === range(0, count($value) - 1);
        $i = 0;
        foreach ($value as $k => $v) {
            if ($isList && $i++ > 200) break;
            $childKey = is_string($k) ? $k : $key;
            if (is_string($k) && !preg_match('/^[A-Za-z0-9_.\-]{1,80}$/', $k)) continue;
            $out[$k] = sanitizeContent($v, $childKey, $depth + 1);
        }
        return $out;
    }
    if (is_string($value)) {
        $value = function_exists('mb_substr') ? mb_substr($value, 0, 5000) : substr($value, 0, 15000);
        return in_array($key, URL_KEYS, true) ? safeUrl($value) : $value;
    }
    if (is_bool($value) || is_int($value) || is_float($value) || $value === null) return $value;
    return null;
}

/* ------------------------------------------------------------------ */
/* Developer mode & feature switches                                   */
/* ------------------------------------------------------------------ */

const DEV_TOKEN_TTL       = 4 * 3600;        // developer session: 4 hours (the console also auto-locks after 15 idle minutes)
const MAX_CV_BYTES        = 4 * 1024 * 1024; // 4 MB CV
const MAX_APPLY_PER_HOUR  = 5;               // per IP

function featuresFile(string $webRoot): string { return dataDir($webRoot) . '/features.json'; }

/**
 * Developer module settings: { modules: { id: { website?, admin?, menu? } }, maintenance: { enabled, title, message } }.
 * The full list of modules lives in the website code (src/content/modules.js);
 * the server only stores the switches. Old saves ({ blog: { enabled } }) are converted.
 */
function getFeatures(string $webRoot): array {
    $saved = readJsonFile(featuresFile($webRoot));
    $modules = is_array($saved['modules'] ?? null) ? $saved['modules'] : [];
    foreach (['blog', 'careers'] as $k) {
        if (!isset($modules[$k]) && is_array($saved[$k] ?? null)) {
            $on = !empty($saved[$k]['enabled']);
            $modules[$k] = ['website' => $on, 'admin' => $on, 'menu' => !empty($saved[$k]['showInMenu'])];
        }
    }
    $mt = is_array($saved['maintenance'] ?? null) ? $saved['maintenance'] : [];
    return [
        'modules'     => $modules ?: new stdClass(),
        'maintenance' => [
            'enabled' => !empty($mt['enabled']),
            'title'   => (string)($mt['title'] ?? ''),
            'message' => (string)($mt['message'] ?? ''),
        ],
    ];
}

/** Is a module switched on for the website? (blog & careers are off unless switched on) */
function moduleOnWebsite(array $features, string $id, bool $default): bool {
    $mods = is_array($features['modules']) ? $features['modules'] : [];
    $v = $mods[$id]['website'] ?? null;
    return is_bool($v) ? $v : $default;
}

function sanitizeFeatures($in): array {
    $in = is_array($in) ? $in : [];
    $modules = [];
    $srcModules = is_array($in['modules'] ?? null) ? $in['modules'] : [];
    foreach ($srcModules as $id => $m) {
        if (!is_string($id) || !preg_match('/^[a-z][a-z0-9.\-]{0,60}$/', $id) || !is_array($m)) continue;
        if (count($modules) >= 150) break;
        $clean = [];
        foreach (['website', 'admin', 'menu'] as $col) {
            if (array_key_exists($col, $m) && is_bool($m[$col])) $clean[$col] = $m[$col];
        }
        $modules[$id] = $clean;
    }
    $mt = is_array($in['maintenance'] ?? null) ? $in['maintenance'] : [];
    return [
        'modules'     => $modules,
        'maintenance' => [
            'enabled' => !empty($mt['enabled']),
            'title'   => cleanText($mt['title'] ?? '', 120),
            'message' => trim(substr((string)($mt['message'] ?? ''), 0, 600)),
        ],
    ];
}

function devAccessKey(): string {
    return (string)(loadConfig()['DEV_ACCESS_KEY'] ?? '');
}

function devSecret(string $webRoot): string {
    $file = dataDir($webRoot) . '/dev-secret.json';
    $data = readJsonFile($file);
    if (empty($data['secret'])) {
        $data = ['secret' => bin2hex(random_bytes(32))];
        writeFileAtomic($file, json_encode($data));
    }
    return (string)$data['secret'];
}

/** Changing DEV_ACCESS_KEY in config.php signs out every developer session. */
function devKeyVersion(): string { return substr(hash('sha256', devAccessKey()), 0, 16); }

function createDevToken(string $webRoot): string {
    $payload = b64url(json_encode(['dev' => 1, 'k' => devKeyVersion(), 'exp' => time() + DEV_TOKEN_TTL]));
    return $payload . '.' . hash_hmac('sha256', $payload, devSecret($webRoot));
}

function verifyDevToken(string $webRoot, string $token): bool {
    if (strlen(devAccessKey()) < 8 || substr_count($token, '.') !== 1) return false;
    [$payload, $sig] = explode('.', $token, 2);
    if (!hash_equals(hash_hmac('sha256', $payload, devSecret($webRoot)), $sig)) return false;
    $data = json_decode(b64urlDecode($payload), true);
    return is_array($data) && ($data['dev'] ?? 0) === 1 && ($data['exp'] ?? 0) > time() && ($data['k'] ?? '') === devKeyVersion();
}

function requireDev(string $webRoot): void {
    $token = trim((string)($_SERVER['HTTP_X_DEV_TOKEN'] ?? ''));
    if (!verifyDevToken($webRoot, $token)) fail(401, 'Developer session expired. Press Ctrl+Shift+D and enter the developer key again.');
}

function isAdminRequest(string $webRoot): bool {
    return verifyToken(bearerToken(), getAccount($webRoot));
}

/** What visitors may see: no drafts, no closed jobs, nothing from switched-off features. */
function publicContent(array $content, array $features): array {
    if (!moduleOnWebsite($features, 'blog', false)) {
        unset($content['blog']);
    } elseif (isset($content['blog']['posts']) && is_array($content['blog']['posts'])) {
        $content['blog']['posts'] = array_values(array_filter($content['blog']['posts'], function ($p) {
            return is_array($p) && ($p['status'] ?? 'draft') === 'published';
        }));
    }
    if (!moduleOnWebsite($features, 'careers', false)) {
        unset($content['careers']);
    } elseif (isset($content['careers']['jobs']) && is_array($content['careers']['jobs'])) {
        $content['careers']['jobs'] = array_values(array_filter($content['careers']['jobs'], function ($j) {
            return is_array($j) && ($j['status'] ?? 'open') === 'open';
        }));
    }
    return $content;
}

/* ------------------------------------------------------------------ */
/* Careers applications (CVs are private – never in a public folder)   */
/* ------------------------------------------------------------------ */

function applicationsDir(string $webRoot): string {
    $dir = dataDir($webRoot) . '/applications';
    ensureDir($dir . '/cv');
    $ht = $dir . '/.htaccess';
    if (!is_file($ht)) @file_put_contents($ht, "Require all denied\n<IfModule !mod_authz_core.c>\n  Deny from all\n</IfModule>\n");
    return $dir;
}

function applicationsFile(string $webRoot): string { return applicationsDir($webRoot) . '/applications.json'; }

function textLength(string $v): int { return function_exists('mb_strlen') ? mb_strlen($v) : strlen($v); }

function cleanText($v, int $max): string {
    $v = trim((string)preg_replace('/\s+/u', ' ', (string)$v));
    return function_exists('mb_substr') ? mb_substr($v, 0, $max) : substr($v, 0, $max);
}

function applyRateLimited(string $webRoot): bool {
    $file = applicationsDir($webRoot) . '/rate.json';
    $all = readJsonFile($file);
    $now = time();
    $recent = function ($list) use ($now) {
        return array_values(array_filter((array)$list, function ($t) use ($now) { return (int)$t > $now - 3600; }));
    };
    foreach ($all as $k => $v) {
        if (!$recent($v)) unset($all[$k]);
    }
    $key = clientIpKey();
    $hits = $recent($all[$key] ?? []);
    if (count($hits) >= MAX_APPLY_PER_HOUR) return true;
    $hits[] = $now;
    $all[$key] = $hits;
    writeFileAtomic($file, json_encode($all));
    return false;
}

/** Detect CV type from the file contents (not the name). */
function sniffCv(string $path): string {
    $head = (string)@file_get_contents($path, false, null, 0, 8);
    if (strncmp($head, '%PDF-', 5) === 0) return 'pdf';
    if (strncmp($head, "\xD0\xCF\x11\xE0\xA1\xB1\x1A\xE1", 8) === 0) return 'doc';
    if (strncmp($head, "PK\x03\x04", 4) === 0) return 'docx';
    return '';
}

/* ------------------------------------------------------------------ */
/* Router                                                              */
/* ------------------------------------------------------------------ */

$action = (string)($_GET['action'] ?? '');
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$contentFile = dataDir($webRoot) . '/site-content.json';

switch ($action) {

    case 'status':
        respond(200, ['setupRequired' => !getAccount($webRoot), 'setupEnabled' => !empty(loadConfig()['ADMIN_SETUP_KEY'])]);

    case 'content':
        $content = readJsonFile($contentFile);
        $features = getFeatures($webRoot);
        if (!isAdminRequest($webRoot)) $content = publicContent($content, $features);
        respond(200, ['content' => $content ?: new stdClass(), 'features' => $features]);

    /* ---------------- Developer mode ---------------- */

    case 'dev-login':
        if ($method !== 'POST') fail(405, 'Method not allowed.');
        if (strlen(devAccessKey()) < 8) fail(503, 'Developer mode is not enabled on this server. Add DEV_ACCESS_KEY to api/config.php.');
        $wait = lockoutRemaining($webRoot);
        if ($wait > 0) fail(429, 'Too many failed attempts. Try again in ' . max(1, (int)ceil($wait / 60)) . ' minutes.');
        $body = readJsonBody(4096);
        if (!hash_equals(devAccessKey(), (string)($body['devKey'] ?? ''))) {
            recordFailedLogin($webRoot);
            usleep(400000);
            fail(403, 'That developer key is not correct.');
        }
        clearFailedLogins($webRoot);
        respond(200, ['token' => createDevToken($webRoot), 'features' => getFeatures($webRoot)]);

    case 'dev-verify':
        requireDev($webRoot);
        respond(200, ['ok' => true, 'features' => getFeatures($webRoot), 'storage' => basename(dataDir($webRoot)), 'php' => PHP_VERSION]);

    case 'save-features':
        if ($method !== 'POST') fail(405, 'Method not allowed.');
        requireDev($webRoot);
        $body = readJsonBody(65536);
        $out = sanitizeFeatures($body['features'] ?? []);
        if (!writeFileAtomic(featuresFile($webRoot), json_encode($out, JSON_PRETTY_PRINT))) fail(500, 'Could not save the settings.');
        respond(200, ['ok' => true, 'features' => $out]);

    /* ---------------- Careers applications ---------------- */

    case 'apply':
        if ($method !== 'POST') fail(405, 'Method not allowed.');
        $f = getFeatures($webRoot);
        if (!moduleOnWebsite($f, 'careers', false) || !moduleOnWebsite($f, 'careers.applications', true)) fail(404, 'Applications are not open right now.');
        if (!empty($_POST['website'])) respond(200, ['ok' => true]); // honeypot: silently ignore bots
        $name = cleanText($_POST['name'] ?? '', 100);
        $email = cleanText($_POST['email'] ?? '', 160);
        $phone = cleanText($_POST['phone'] ?? '', 30);
        $position = cleanText($_POST['position'] ?? '', 120);
        $message = trim(substr((string)($_POST['message'] ?? ''), 0, 3000));
        if (textLength($name) < 2) fail(400, 'Please enter your full name.');
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail(400, 'Please enter a valid email address.');
        if (strlen((string)preg_replace('/\D/', '', $phone)) < 10) fail(400, 'Please enter a valid phone number (at least 10 digits).');
        if ($position === '') fail(400, 'Please choose the position you are applying for.');
        if (empty($_POST['consent'])) fail(400, 'Please agree to the privacy notice.');
        if (empty($_FILES['cv']) || ($_FILES['cv']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) fail(400, 'Please attach your CV (PDF or Word, up to 4 MB).');
        if ((int)$_FILES['cv']['size'] > MAX_CV_BYTES) fail(400, 'Your CV must be 4 MB or smaller.');
        $ext = sniffCv((string)$_FILES['cv']['tmp_name']);
        if ($ext === '') fail(400, 'Please upload your CV as a PDF or Word document.');
        if (applyRateLimited($webRoot)) fail(429, 'Too many applications from this connection. Please try again later.');

        $id = date('Ymd-His') . '-' . bin2hex(random_bytes(4));
        $dir = applicationsDir($webRoot);
        if (!@move_uploaded_file((string)$_FILES['cv']['tmp_name'], $dir . '/cv/' . $id . '.' . $ext)) fail(500, 'Could not save your CV. Please try again.');
        $origName = (string)preg_replace('/[^A-Za-z0-9._\- ]+/', '', (string)$_FILES['cv']['name']);
        if ($origName === '') $origName = 'cv.' . $ext;

        $fp = fopen(applicationsFile($webRoot), 'c+');
        if (!$fp || !flock($fp, LOCK_EX)) fail(500, 'Could not save your application. Please try again.');
        $list = json_decode((string)stream_get_contents($fp), true);
        $list = is_array($list) ? $list : [];
        array_unshift($list, [
            'id' => $id, 'name' => $name, 'email' => $email, 'phone' => $phone, 'position' => $position,
            'message' => $message, 'cvExt' => $ext, 'cvName' => substr($origName, 0, 120), 'cvSize' => (int)$_FILES['cv']['size'],
            'status' => 'new', 'submittedAt' => date('c'),
        ]);
        ftruncate($fp, 0);
        rewind($fp);
        fwrite($fp, (string)json_encode($list, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
        flock($fp, LOCK_UN);
        fclose($fp);
        respond(200, ['ok' => true]);

    case 'applications':
        requireAuth($webRoot);
        respond(200, ['applications' => readJsonFile(applicationsFile($webRoot))]);

    case 'application-cv':
        requireAuth($webRoot);
        $id = (string)($_GET['id'] ?? '');
        if (!preg_match('/^[0-9]{8}-[0-9]{6}-[0-9a-f]{8}$/', $id)) fail(404, 'Application not found.');
        foreach (readJsonFile(applicationsFile($webRoot)) as $a) {
            if (($a['id'] ?? '') !== $id) continue;
            $path = applicationsDir($webRoot) . '/cv/' . $id . '.' . ($a['cvExt'] ?? '');
            if (!is_file($path)) fail(404, 'The CV file is missing.');
            $types = ['pdf' => 'application/pdf', 'doc' => 'application/msword', 'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
            header('Content-Type: ' . ($types[$a['cvExt']] ?? 'application/octet-stream'));
            header('Content-Disposition: attachment; filename="' . str_replace(['"', "\r", "\n"], '', (string)$a['cvName']) . '"');
            header('Content-Length: ' . filesize($path));
            readfile($path);
            exit;
        }
        fail(404, 'Application not found.');

    case 'application-update':
    case 'application-delete':
        if ($method !== 'POST') fail(405, 'Method not allowed.');
        requireAuth($webRoot);
        $body = readJsonBody(4096);
        $id = (string)($body['id'] ?? '');
        $file = applicationsFile($webRoot);
        $list = readJsonFile($file);
        $found = false;
        foreach ($list as $i => $a) {
            if (($a['id'] ?? '') !== $id) continue;
            $found = true;
            if ($action === 'application-delete') {
                @unlink(applicationsDir($webRoot) . '/cv/' . $id . '.' . ($a['cvExt'] ?? ''));
                array_splice($list, $i, 1);
            } else {
                $status = (string)($body['status'] ?? '');
                if (!in_array($status, ['new', 'reviewed', 'shortlisted', 'rejected'], true)) fail(400, 'Unknown status.');
                $list[$i]['status'] = $status;
            }
            break;
        }
        if (!$found) fail(404, 'Application not found.');
        writeFileAtomic($file, (string)json_encode(array_values($list), JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
        respond(200, ['ok' => true]);

    case 'setup':
        if ($method !== 'POST') fail(405, 'Method not allowed.');
        if (getAccount($webRoot)) fail(409, 'The admin account already exists. Please log in.');
        $config = loadConfig();
        $setupKey = (string)($config['ADMIN_SETUP_KEY'] ?? '');
        if (strlen($setupKey) < 8) {
            fail(503, 'Admin setup is not enabled on this server. Create api/config.php with an ADMIN_SETUP_KEY (see ADMIN_GUIDE.md).');
        }
        if (lockoutRemaining($webRoot) > 0) fail(429, 'Too many attempts. Please wait 15 minutes and try again.');
        $body = readJsonBody(8192);
        if (!hash_equals($setupKey, (string)($body['setupKey'] ?? ''))) {
            recordFailedLogin($webRoot);
            fail(403, 'The setup key is not correct.');
        }
        $username = trim((string)($body['username'] ?? ''));
        if (!preg_match('/^[A-Za-z0-9_.@\-]{3,60}$/', $username)) {
            fail(400, 'Username must be 3–60 characters (letters, numbers, . _ - @).');
        }
        $password = (string)($body['password'] ?? '');
        validatePassword($password);
        $acc = [
            'username'     => $username,
            'passwordHash' => password_hash($password, PASSWORD_DEFAULT),
            'secret'       => bin2hex(random_bytes(32)),
            'createdAt'    => date('c'),
        ];
        if (!writeFileAtomic(authFile($webRoot), json_encode($acc, JSON_PRETTY_PRINT))) {
            fail(500, 'Could not save the admin account. Check folder permissions on the server.');
        }
        clearFailedLogins($webRoot);
        respond(200, ['token' => createToken($acc), 'username' => $username]);

    case 'login':
        if ($method !== 'POST') fail(405, 'Method not allowed.');
        $acc = getAccount($webRoot);
        if (!$acc) fail(409, 'No admin account exists yet. Please complete the first-time setup.');
        $wait = lockoutRemaining($webRoot);
        if ($wait > 0) fail(429, 'Too many failed attempts. Please try again in ' . max(1, (int)ceil($wait / 60)) . ' minutes.');
        $body = readJsonBody(8192);
        $userOk = hash_equals(strtolower($acc['username']), strtolower(trim((string)($body['username'] ?? ''))));
        $passOk = password_verify((string)($body['password'] ?? ''), $acc['passwordHash']);
        if (!$userOk || !$passOk) {
            recordFailedLogin($webRoot);
            usleep(400000);
            fail(401, 'Incorrect username or password.');
        }
        clearFailedLogins($webRoot);
        if (password_needs_rehash($acc['passwordHash'], PASSWORD_DEFAULT)) {
            $acc['passwordHash'] = password_hash((string)$body['password'], PASSWORD_DEFAULT);
            writeFileAtomic(authFile($webRoot), json_encode($acc, JSON_PRETTY_PRINT));
        }
        respond(200, ['token' => createToken($acc), 'username' => $acc['username']]);

    case 'verify':
        $acc = requireAuth($webRoot);
        respond(200, ['ok' => true, 'username' => $acc['username']]);

    case 'logout':
        respond(200, ['ok' => true]);

    case 'save':
        if ($method !== 'POST') fail(405, 'Method not allowed.');
        requireAuth($webRoot);
        $body = readJsonBody();
        if (!isset($body['content']) || !is_array($body['content'])) fail(400, 'Missing content.');
        $clean = sanitizeContent($body['content']);
        $json = json_encode($clean, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
        if ($json === false || strlen($json) > MAX_CONTENT_BYTES) fail(413, 'The content is too large to save.');

        // Keep a backup of the previous version
        if (is_file($contentFile)) {
            $backupDir = dataDir($webRoot) . '/backups';
            @copy($contentFile, $backupDir . '/site-content-' . date('Ymd-His') . '.json');
            $backups = glob($backupDir . '/site-content-*.json') ?: [];
            sort($backups);
            while (count($backups) > KEEP_BACKUPS) @unlink(array_shift($backups));
        }
        if (!writeFileAtomic($contentFile, $json)) fail(500, 'Could not save. Check folder permissions on the server.');
        respond(200, ['ok' => true, 'content' => $clean, 'savedAt' => date('c')]);

    case 'upload':
        if ($method !== 'POST') fail(405, 'Method not allowed.');
        requireAuth($webRoot);
        if (empty($_FILES['file']) || !is_array($_FILES['file'])) {
            fail(400, 'No file received. The file may be larger than the server allows.');
        }
        $file = $_FILES['file'];
        if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            $tooBig = in_array($file['error'], [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true);
            fail(400, $tooBig ? 'This file is larger than the server allows.' : 'The upload did not complete. Please try again.');
        }
        $kind = ($_POST['kind'] ?? 'image') === 'pdf' ? 'pdf' : 'image';
        $tmp = (string)$file['tmp_name'];
        $size = (int)$file['size'];
        $mime = function_exists('finfo_open') ? (string)finfo_file(finfo_open(FILEINFO_MIME_TYPE), $tmp) : '';

        if ($kind === 'image') {
            $types = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif'];
            if (!isset($types[$mime]) || @getimagesize($tmp) === false) fail(400, 'Please upload a JPG, PNG, WEBP or GIF image.');
            if ($size > MAX_IMAGE_BYTES) fail(400, 'Images must be 10 MB or smaller.');
            $name = date('Ymd-His') . '-' . bin2hex(random_bytes(5)) . '.' . $types[$mime];
            $dir = uploadsDir($webRoot, 'images');
            $publicPath = '/uploads/images/' . $name;
        } else {
            $head = (string)@file_get_contents($tmp, false, null, 0, 5);
            if ($head !== '%PDF-' || ($mime && $mime !== 'application/pdf')) fail(400, 'Please upload a PDF file.');
            if ($size > MAX_PDF_BYTES) fail(400, 'The brochure must be 25 MB or smaller.');
            $base = preg_replace('/[^A-Za-z0-9\-]+/', '-', pathinfo((string)$file['name'], PATHINFO_FILENAME));
            $base = trim((string)$base, '-') ?: 'brochure';
            $name = substr($base, 0, 60) . '-' . bin2hex(random_bytes(3)) . '.pdf';
            $dir = uploadsDir($webRoot, 'brochure');
            $publicPath = '/uploads/brochure/' . $name;
        }
        if (!@move_uploaded_file($tmp, $dir . '/' . $name)) fail(500, 'Could not store the file. Check folder permissions on the server.');
        @chmod($dir . '/' . $name, 0644);
        respond(200, ['ok' => true, 'url' => $publicPath, 'fileName' => $kind === 'pdf' ? (string)$file['name'] : $name, 'size' => $size]);

    case 'delete-file':
        if ($method !== 'POST') fail(405, 'Method not allowed.');
        requireAuth($webRoot);
        $body = readJsonBody(4096);
        $url = (string)($body['url'] ?? '');
        if (!preg_match('#^/uploads/(images|brochure)/[A-Za-z0-9._\-]+$#', $url)) {
            respond(200, ['ok' => true, 'skipped' => true]); // built-in files are never deleted
        }
        $real = realpath($webRoot . $url);
        $uploadsRoot = realpath($webRoot . '/uploads');
        if ($real && $uploadsRoot && strpos($real, $uploadsRoot . DIRECTORY_SEPARATOR) === 0 && is_file($real)) {
            @unlink($real);
        }
        respond(200, ['ok' => true]);

    case 'change-password':
        if ($method !== 'POST') fail(405, 'Method not allowed.');
        $acc = requireAuth($webRoot);
        $body = readJsonBody(8192);
        if (!password_verify((string)($body['currentPassword'] ?? ''), $acc['passwordHash'])) {
            fail(403, 'Your current password is not correct.');
        }
        $new = (string)($body['newPassword'] ?? '');
        validatePassword($new);
        $acc['passwordHash'] = password_hash($new, PASSWORD_DEFAULT);
        $acc['passwordChangedAt'] = date('c');
        if (!writeFileAtomic(authFile($webRoot), json_encode($acc, JSON_PRETTY_PRINT))) fail(500, 'Could not update the password.');
        respond(200, ['ok' => true, 'token' => createToken($acc)]);

    default:
        fail(404, 'Unknown action.');
}
