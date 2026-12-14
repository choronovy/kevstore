<?php
defined('BASEPATH') OR exit('No direct script access allowed');

class Realtime
{
    /** @var CI_Controller */
    protected $ci;

    /** @var array */
    protected $config = array();

    /** @var array */
    protected $dirty_scopes = array();

    /** @var bool */
    protected $shutdown_registered = false;

    /** @var bool */
    protected $flushed = false;

    /** @var bool */
    protected $table_checked = false;

    public function __construct()
    {
        $this->ci =& get_instance();
        $this->ci->config->load('realtime', true);
        $loaded = $this->ci->config->item('realtime', 'realtime');
        $this->config = is_array($loaded) ? $loaded : array();
    }

    /**
     * Tandai scope data yang berubah pada request ini untuk di-broadcast sekali saat shutdown.
     *
     * @param string|array $scopes
     * @return void
     */
    public function mark_dirty($scopes = 'akun')
    {
        if (!is_array($scopes)) {
            $scopes = array($scopes);
        }

        foreach ($scopes as $scope) {
            $normalized = strtolower(trim((string) $scope));
            if ($normalized !== '') {
                $this->dirty_scopes[$normalized] = true;
            }
        }

        if (!empty($this->dirty_scopes) && !$this->shutdown_registered) {
            $this->shutdown_registered = true;
            $this->flushed = false;
            register_shutdown_function(array($this, 'flush'));
        }
    }

    /**
     * Ambil versi gabungan sync_state saat ini untuk sinkronisasi frontend.
     *
     * @return array
     */
    public function get_version_payload()
    {
        if (!isset($this->ci->db)) {
            return array(
                'version' => '0',
                'scopes' => array(),
            );
        }

        $query = $this->fetch_sync_state_query();
        if ($query === false) {
            if (!$this->ensure_sync_table()) {
                return array(
                    'version' => '0',
                    'scopes' => array(),
                );
            }
            $query = $this->fetch_sync_state_query();
        } else {
            $this->table_checked = true;
        }

        if ($query === false) {
            return array(
                'version' => '0',
                'scopes' => array(),
            );
        }

        $rows = $query->result();

        if (empty($rows)) {
            return array(
                'version' => '0',
                'scopes' => array(),
            );
        }

        $scopes = array();
        $parts = array();
        foreach ($rows as $row) {
            $scopes[$row->scope] = (int) $row->version;
            $parts[] = $row->scope . ':' . (int) $row->version;
        }

        return array(
            'version' => implode('|', $parts),
            'scopes' => $scopes,
        );
    }

    /**
     * Konfigurasi aman yang diekspos ke browser (tanpa secret atau emit_url internal).
     *
     * @param string $version_url
     * @return array
     */
    public function get_client_config($version_url)
    {
        $version_info = $this->get_version_payload();
        $client_url = rtrim((string) ($this->config['client_url'] ?? ''), '/');

        return array(
            'enabled' => !empty($this->config['enabled']),
            'clientUrl' => $client_url,
            'socketPath' => '/' . trim((string) ($this->config['socket_path'] ?? '/realtime/socket.io'), '/'),
            'versionUrl' => (string) $version_url,
            'initialVersion' => $version_info['version'],
            'pollIntervalMs' => max(800, (int) ($this->config['poll_interval_ms'] ?? 1000)),
            'wsSafetyPollMs' => max(800, (int) ($this->config['ws_safety_poll_ms'] ?? 1000)),
        );
    }

    /**
     * Naikkan versi di database lalu kirim 1 broadcast Socket.IO jika dikonfigurasi.
     *
     * @return void
     */
    public function flush()
    {
        if ($this->flushed || empty($this->dirty_scopes)) {
            return;
        }

        $this->flushed = true;
        $scopes = array_keys($this->dirty_scopes);
        $this->dirty_scopes = array();

        $this->bump_versions($scopes);
        $version_info = $this->get_version_payload();

        if (empty($this->config['enabled'])) {
            return;
        }

        $emit_url = trim((string) ($this->config['emit_url'] ?? ''));
        if ($emit_url === '' || !function_exists('curl_init')) {
            return;
        }

        if (function_exists('fastcgi_finish_request')) {
            @fastcgi_finish_request();
        }

        $this->send_emit($emit_url, array(
            'event' => 'data:updated',
            'scopes' => $scopes,
            'version' => $version_info['version'],
            'timestamp' => date('c'),
        ));
    }

    protected function fetch_sync_state_query()
    {
        if ($this->table_checked) {
            return $this->ci->db
                ->select('scope, version')
                ->from('sync_state')
                ->order_by('scope', 'ASC')
                ->get();
        }

        $prev_debug = $this->ci->db->db_debug;
        $this->ci->db->db_debug = false;
        $query = $this->ci->db
            ->select('scope, version')
            ->from('sync_state')
            ->order_by('scope', 'ASC')
            ->get();
        $this->ci->db->db_debug = $prev_debug;

        return $query;
    }

    /**
     * Pastikan tabel sync_state tersedia tanpa error jika belum dimigrasi manual.
     *
     * @return bool
     */
    protected function ensure_sync_table()
    {
        if (!isset($this->ci->db)) {
            return false;
        }

        if ($this->table_checked) {
            return true;
        }

        if ($this->ci->db->table_exists('sync_state')) {
            $this->table_checked = true;
            return true;
        }

        $created = $this->ci->db->query(
            "CREATE TABLE IF NOT EXISTS `sync_state` (
                `scope` VARCHAR(64) NOT NULL,
                `version` BIGINT UNSIGNED NOT NULL DEFAULT 1,
                `updated_at` DATETIME NOT NULL,
                PRIMARY KEY (`scope`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
        );

        if ($created) {
            $this->table_checked = true;
        }

        return $this->table_checked;
    }

    /**
     * Increment versi per scope yang berubah.
     *
     * @param array $scopes
     * @return void
     */
    protected function bump_versions(array $scopes)
    {
        if (!$this->ensure_sync_table()) {
            return;
        }

        $now = date('Y-m-d H:i:s');
        foreach ($scopes as $scope) {
            $this->ci->db->query(
                "INSERT INTO `sync_state` (`scope`, `version`, `updated_at`)
                 VALUES (?, 1, ?)
                 ON DUPLICATE KEY UPDATE `version` = `version` + 1, `updated_at` = VALUES(`updated_at`)",
                array($scope, $now)
            );
        }
    }

    /**
     * Kirim HTTP POST singkat ke Socket.IO server tanpa menghambat proses PHP.
     *
     * @param string $emit_url
     * @param array $payload
     * @return void
     */
    protected function send_emit($emit_url, array $payload)
    {
        $ch = @curl_init($emit_url);
        if (!$ch) {
            log_message('error', 'REALTIME_EMIT_FAILED: curl_init failed for ' . $emit_url);
            return;
        }

        $timeout_ms = max(500, (int) ($this->config['emit_timeout_ms'] ?? 3500));
        $connect_timeout_ms = min(2000, $timeout_ms);
        $secret = (string) ($this->config['secret'] ?? '');

        curl_setopt_array($ch, array(
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => json_encode($payload),
            CURLOPT_HTTPHEADER => array(
                'Content-Type: application/json',
                'X-Realtime-Secret: ' . $secret,
                'Expect:',
            ),
            CURLOPT_USERAGENT => 'Kevstore-Realtime-Emitter/1.0',
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT_MS => $connect_timeout_ms,
            CURLOPT_TIMEOUT_MS => $timeout_ms,
            CURLOPT_NOSIGNAL => 1,
        ));

        $response = @curl_exec($ch);
        $curl_errno = curl_errno($ch);
        $curl_error = curl_error($ch);
        $http_code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        @curl_close($ch);

        if ($response === false || $curl_errno !== 0 || $http_code >= 400) {
            $snippet = is_string($response) ? substr(trim($response), 0, 200) : '';
            log_message(
                'error',
                sprintf(
                    'REALTIME_EMIT_FAILED: url=%s http=%d errno=%d error="%s" body="%s"',
                    $emit_url,
                    $http_code,
                    $curl_errno,
                    $curl_error,
                    $snippet
                )
            );
        }
    }
}
