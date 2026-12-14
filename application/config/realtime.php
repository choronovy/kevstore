<?php
defined('BASEPATH') OR exit('No direct script access allowed');

$host = strtolower((string) ($_SERVER['HTTP_HOST'] ?? ''));
$host_without_port = preg_replace('/:\d+$/', '', $host);
$is_local_host = in_array($host_without_port, array('', 'localhost', '127.0.0.1', '::1'), true);
$scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
$origin = $host !== '' ? ($scheme . '://' . $host) : 'https://kevstore.web.id';

$config['realtime'] = array(
    'enabled' => true,
    // Di domain utama produksi (kevstore.web.id), langsung pakai path /realtime tanpa subdomain.
    // Di localhost (Laragon), kosongkan secara default agar memakai fallback Smart Polling
    // kecuali diaktifkan lewat application/config/realtime.local.php.
    'client_url' => $is_local_host ? '' : $origin,
    'socket_path' => '/realtime/socket.io',
    'emit_url' => $is_local_host ? '' : ($origin . '/realtime/emit'),
    'secret' => 'kevstore-realtime-change-me',
    'emit_timeout_ms' => 3500,
    'poll_interval_ms' => 1000,
    'ws_safety_poll_ms' => 1000,
);

$local_file = APPPATH . 'config/realtime.local.php';
if (is_file($local_file)) {
    $local_config = include $local_file;
    if (is_array($local_config)) {
        $config['realtime'] = array_merge($config['realtime'], $local_config);
    }
}

$env_map = array(
    'REALTIME_CLIENT_URL' => 'client_url',
    'REALTIME_SOCKET_PATH' => 'socket_path',
    'REALTIME_EMIT_URL' => 'emit_url',
    'REALTIME_SECRET' => 'secret',
);

foreach ($env_map as $env_key => $cfg_key) {
    $env_val = getenv($env_key);
    if ($env_val !== false && trim((string) $env_val) !== '') {
        $config['realtime'][$cfg_key] = trim((string) $env_val);
    }
}

$env_enabled = getenv('REALTIME_ENABLED');
if ($env_enabled !== false && trim((string) $env_enabled) !== '') {
    $config['realtime']['enabled'] = !in_array(strtolower(trim((string) $env_enabled)), array('0', 'false', 'no', 'off'), true);
}

if (empty($config['realtime']['emit_url']) && !empty($config['realtime']['client_url'])) {
    $base_path = preg_replace('#/socket\.io/?$#', '', (string) ($config['realtime']['socket_path'] ?? '/realtime/socket.io'));
    $config['realtime']['emit_url'] = rtrim((string) $config['realtime']['client_url'], '/') . '/' . ltrim($base_path . '/emit', '/');
}
