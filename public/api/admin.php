<?php
/**
 * Rubber Hills Kindergarten - Admin CMS API (PHP)
 * Handles authentication, site content JSON persistence, image uploads, and brochure PDF management.
 */

header('Content-Type: application/json; charset=UTF-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

$rootDir      = dirname(__DIR__);
$dataDir      = $rootDir . '/data';
$uploadsImg   = $rootDir . '/uploads/images';
$uploadsPdf   = $rootDir . '/uploads/brochure';
$contentFile  = $dataDir . '/site-content.json';
$authFile     = $dataDir . '/admin-auth.json';

// Ensure storage directories exist
foreach ([$dataDir, $uploadsImg, $uploadsPdf] as $dir) {
    if (!is_dir($dir)) {
        @mkdir($dir, 0755, true);
    }
}

// Protect data directory from direct web listing/reading
$dataHtaccess = $dataDir . '/.htaccess';
if (!file_exists($dataHtaccess)) {
    @file_put_contents($dataHtaccess, "Options -Indexes\n<Files \"admin-auth.json\">\n  Require all denied\n</Files>\n");
}

// Default admin configuration (Default password: RubberHills@2026)
function getAuthConfig($authFile) {
    if (file_exists($authFile)) {
        $parsed = json_decode(@file_get_contents($authFile), true);
        if (is_array($parsed) && !empty($parsed['passwordHash']) && !empty($parsed['secret'])) {
            return $parsed;
        }
    }
    $config = [
        'passwordHash' => password_hash('RubberHills@2026', PASSWORD_DEFAULT),
        'secret'       => bin2hex(random_bytes(32)),
    ];
    @file_put_contents($authFile, json_encode($config, JSON_PRETTY_PRINT));
    return $config;
}

function createToken($secret, $ttlSeconds = 86400) {
    $payload = base64_encode(json_encode([
        'iat' => time(),
        'exp' => time() + $ttlSeconds,
    ]));
    $sig = hash_hmac('sha256', $payload, $secret);
    return $payload . '.' . $sig;
}

function verifyToken($token, $secret) {
    if (!$token || strpos($token, '.') === false) {
        return false;
    }
    list($payload, $sig) = explode('.', $token, 2);
    $expected = hash_hmac('sha256', $payload, $secret);
    if (!hash_equals($expected, $sig)) {
        return false;
    }
    $data = json_decode(base64_decode($payload), true);
    if (!is_array($data) || empty($data['exp']) || $data['exp'] < time()) {
        return false;
    }
    return true;
}

function getBearerToken() {
    $headers = [];
    if (function_exists('getallheaders')) {
        $headers = getallheaders();
    }
    $authHeader = $headers['Authorization'] ?? $headers['authorization'] ?? ($_SERVER['HTTP_AUTHORIZATION'] ?? '');
    if (preg_match('/Bearer\s+(.+)/i', $authHeader, $matches)) {
        return trim($matches[1]);
    }
    return '';
}

function requireAuth($authConfig) {
    $token = getBearerToken();
    if (!verifyToken($token, $authConfig['secret'])) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized. Please log in again.']);
        exit;
    }
}

function readSiteContent($contentFile) {
    if (file_exists($contentFile)) {
        $data = json_decode(@file_get_contents($contentFile), true);
        if (is_array($data)) {
            return $data;
        }
    }
    return new stdClass();
}

$action = isset($_GET['action']) ? trim((string)$_GET['action']) : 'content';
$method = $_SERVER['REQUEST_METHOD'];

// 1. Public GET: Return saved site content overrides
if ($method === 'GET' && $action === 'content') {
    echo json_encode([
        'success' => true,
        'content' => readSiteContent($contentFile),
    ]);
    exit;
}

// All other endpoints require POST
if ($method !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method Not Allowed']);
    exit;
}

$authConfig = getAuthConfig($authFile);

// 2. Login
if ($action === 'login') {
    $body = json_decode(file_get_contents('php://input'), true);
    $password = isset($body['password']) ? (string)$body['password'] : '';
    if ($password === '' || !password_verify($password, $authConfig['passwordHash'])) {
        http_response_code(401);
        echo json_encode(['error' => 'Incorrect admin password.']);
        exit;
    }
    $token = createToken($authConfig['secret']);
    echo json_encode([
        'success' => true,
        'token'   => $token,
    ]);
    exit;
}

// 3. Verify token
if ($action === 'verify') {
    requireAuth($authConfig);
    echo json_encode(['success' => true]);
    exit;
}

// Protected admin actions below
requireAuth($authConfig);

// 4. Save site content JSON
if ($action === 'save_content') {
    $raw = file_get_contents('php://input');
    $body = json_decode($raw, true);
    if (!is_array($body) || !isset($body['content']) || !is_array($body['content'])) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid content payload.']);
        exit;
    }
    $saved = @file_put_contents(
        $contentFile,
        json_encode($body['content'], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)
    );
    if ($saved === false) {
        http_response_code(500);
        echo json_encode(['error' => 'Failed to write site-content.json. Check folder permissions.']);
        exit;
    }
    echo json_encode(['success' => true, 'message' => 'Changes published live!']);
    exit;
}

// 5. Upload Image
if ($action === 'upload_image') {
    if (empty($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
        http_response_code(400);
        echo json_encode(['error' => 'No valid image file uploaded.']);
        exit;
    }
    $file = $_FILES['file'];
    if ($file['size'] > 8 * 1024 * 1024) {
        http_response_code(400);
        echo json_encode(['error' => 'Image size must be under 8 MB.']);
        exit;
    }

    $finfo = finfo_open(FILEINFO_MIME_TYPE);
    $mime  = finfo_file($finfo, $file['tmp_name']);
    finfo_close($finfo);

    $allowed = [
        'image/jpeg' => 'jpg',
        'image/png'  => 'png',
        'image/webp' => 'webp',
    ];
    if (!isset($allowed[$mime])) {
        http_response_code(400);
        echo json_encode(['error' => 'Only JPG, PNG, or WEBP images are allowed.']);
        exit;
    }

    $ext  = $allowed[$mime];
    $slot = isset($_POST['slot']) ? preg_replace('/[^a-zA-Z0-9_-]/', '', $_POST['slot']) : 'image';
    if ($slot === '') $slot = 'image';
    $filename = $slot . '-' . time() . '-' . bin2hex(random_bytes(3)) . '.' . $ext;
    $destPath = $uploadsImg . '/' . $filename;

    if (!move_uploaded_file($file['tmp_name'], $destPath)) {
        http_response_code(500);
        echo json_encode(['error' => 'Failed to save uploaded image.']);
        exit;
    }

    echo json_encode([
        'success' => true,
        'url'     => '/uploads/images/' . $filename,
    ]);
    exit;
}

// 6. Upload Brochure PDF
if ($action === 'upload_brochure') {
    if (empty($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
        http_response_code(400);
        echo json_encode(['error' => 'No valid PDF file uploaded.']);
        exit;
    }
    $file = $_FILES['file'];
    if ($file['size'] > 20 * 1024 * 1024) {
        http_response_code(400);
        echo json_encode(['error' => 'PDF size must be under 20 MB.']);
        exit;
    }

    $finfo = finfo_open(FILEINFO_MIME_TYPE);
    $mime  = finfo_file($finfo, $file['tmp_name']);
    finfo_close($finfo);

    if ($mime !== 'application/pdf') {
        http_response_code(400);
        echo json_encode(['error' => 'Only PDF files are allowed for the brochure.']);
        exit;
    }

    $filename = 'Rubber-Hills-Kindergarten-Brochure-' . time() . '.pdf';
    $destPath = $uploadsPdf . '/' . $filename;

    if (!move_uploaded_file($file['tmp_name'], $destPath)) {
        http_response_code(500);
        echo json_encode(['error' => 'Failed to save brochure PDF.']);
        exit;
    }

    echo json_encode([
        'success' => true,
        'url'     => '/uploads/brochure/' . $filename,
    ]);
    exit;
}

// 7. Change Admin Password
if ($action === 'change_password') {
    $body = json_decode(file_get_contents('php://input'), true);
    $current = isset($body['currentPassword']) ? (string)$body['currentPassword'] : '';
    $next    = isset($body['newPassword']) ? (string)$body['newPassword'] : '';

    if (!password_verify($current, $authConfig['passwordHash'])) {
        http_response_code(400);
        echo json_encode(['error' => 'Current password is incorrect.']);
        exit;
    }
    if (strlen($next) < 6) {
        http_response_code(400);
        echo json_encode(['error' => 'New password must be at least 6 characters.']);
        exit;
    }

    $authConfig['passwordHash'] = password_hash($next, PASSWORD_DEFAULT);
    $authConfig['secret']       = bin2hex(random_bytes(32));
    @file_put_contents($authFile, json_encode($authConfig, JSON_PRETTY_PRINT));

    echo json_encode([
        'success' => true,
        'token'   => createToken($authConfig['secret']),
        'message' => 'Admin password updated!',
    ]);
    exit;
}

http_response_code(400);
echo json_encode(['error' => 'Unknown action.']);
