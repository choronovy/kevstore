<?php
defined('BASEPATH') OR exit('No direct script access allowed');

return array(
    'enabled' => true,
    // Domain utama tanpa subdomain, mis: 'https://kevs.my.id' (atau 'http://localhost:3001' di Laragon)
    'client_url' => 'https://kevs.my.id',
    // Path mount di cPanel Setup Node.js App: '/realtime/socket.io' (di Laragon standalone: '/socket.io')
    'socket_path' => '/realtime/socket.io',
    // Kosongkan agar otomatis mengikuti client_url + '/realtime/emit'
    'emit_url' => '',
    // Samakan dengan REALTIME_SECRET di cPanel Setup Node.js App
    'secret' => 'kevstore-realtime-change-me',
    'emit_timeout_ms' => 3500,
    'poll_interval_ms' => 2000,
    'ws_safety_poll_ms' => 3000,
);
