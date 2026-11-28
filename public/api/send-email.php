<?php
/**
 * Rubber Hills Kindergarten - Admission Enquiry Email Handler (PHP)
 * Uses Web3Forms HTTPS API for instant, spam-free Gmail Primary Inbox delivery.
 */

header('Content-Type: application/json; charset=UTF-8');
header('X-Content-Type-Options: nosniff');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method Not Allowed']);
    exit;
}

$rawBody = file_get_contents('php://input');
if (!$rawBody || strlen($rawBody) > 15360) {
    http_response_code(400);
    echo json_encode(['error' => 'Invalid request.']);
    exit;
}

$data = json_decode($rawBody, true);
if (!is_array($data)) {
    http_response_code(400);
    echo json_encode(['error' => 'Invalid JSON input.']);
    exit;
}

// Extract & sanitize
$parentVisitorName = isset($data['parentVisitorName']) ? trim((string)$data['parentVisitorName']) : '';
$childName         = isset($data['childName']) ? trim((string)$data['childName']) : '';
$contactNumber     = isset($data['contactNumber']) ? trim((string)$data['contactNumber']) : '';
$interestedClass   = isset($data['interestedClass']) ? trim((string)$data['interestedClass']) : 'Nursery';
$message           = isset($data['message']) ? trim((string)$data['message']) : '';
$privacyConsent    = !empty($data['privacyConsent']);

if (mb_strlen($parentVisitorName) < 2 || mb_strlen($childName) < 2 || empty($contactNumber) || !$privacyConsent) {
    http_response_code(400);
    echo json_encode(['error' => 'Please fill in all required fields.']);
    exit;
}

date_default_timezone_set('Asia/Kolkata');
$submissionDateTime = date('l, d F Y, h:i:s A') . ' IST';

$payload = [
    'access_key'               => '2b841c1d-172d-4d8d-96d6-bc7070adf43c',
    'subject'                  => 'New Admission Enquiry: ' . $parentVisitorName . ' (Child: ' . $childName . ' - ' . $interestedClass . ')',
    'from_name'                => 'Rubber Hills Kindergarten',
    'Parent / Visitor Name'    => $parentVisitorName,
    'Child Name'               => $childName,
    'Contact Number'           => $contactNumber,
    'Interested Program'       => $interestedClass,
    'Message / Notes'          => $message !== '' ? $message : '(No additional notes)',
    'Submission Date & Time'   => $submissionDateTime,
];

$jsonPayload = json_encode($payload);
$sent = false;
$apiError = '';

if (function_exists('curl_init')) {
    $ch = curl_init('https://api.web3forms.com/submit');
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_POST, true);
    curl_setopt($ch, CURLOPT_POSTFIELDS, $jsonPayload);
    curl_setopt($ch, CURLOPT_HTTPHEADER, [
        'Content-Type: application/json',
        'Accept: application/json'
    ]);
    curl_setopt($ch, CURLOPT_TIMEOUT, 15);
    $response = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlErr  = curl_error($ch);
    curl_close($ch);

    $resData = json_decode((string)$response, true);
    if ($httpCode >= 200 && $httpCode < 300 && !empty($resData['success'])) {
        $sent = true;
    } else {
        $apiError = $curlErr ?: ($resData['message'] ?? 'HTTP ' . $httpCode);
    }
} else {
    $opts = [
        'http' => [
            'method'  => 'POST',
            'header'  => "Content-Type: application/json\r\nAccept: application/json\r\n",
            'content' => $jsonPayload,
            'timeout' => 15,
        ]
    ];
    $context  = stream_context_create($opts);
    $response = @file_get_contents('https://api.web3forms.com/submit', false, $context);
    $resData  = json_decode((string)$response, true);
    if (!empty($resData['success'])) {
        $sent = true;
    } else {
        $apiError = $resData['message'] ?? 'Stream request failed';
    }
}

// Log submission for verification
$logEntry = date('Y-m-d H:i:s') . " | Parent: " . $parentVisitorName . " | Web3Forms: " . ($sent ? "YES" : "NO (" . $apiError . ")") . "\n";
@file_put_contents(__DIR__ . '/log.txt', $logEntry, FILE_APPEND);

if ($sent) {
    echo json_encode(['success' => true, 'message' => 'Your admission enquiry has been submitted successfully!']);
} else {
    http_response_code(500);
    echo json_encode(['error' => 'Unable to send enquiry right now. Please call the school directly.']);
}
