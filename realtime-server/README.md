# Kevstore Realtime Server (Socket.IO di Domain Utama)

Server Node.js Socket.IO untuk `kevstore-main` yang dipasang langsung di domain utama **`kevstore.web.id/realtime`** (tanpa subdomain).

## Setup di cPanel Baru (`awan.co.id`)
1. Pastikan file proyek `kevstore-main` sudah di-upload / di-pull ke `public_html` (termasuk folder `realtime-server/`).
2. Di cPanel, buka **Setup Node.js App** -> **Create Application**:
   - **Node.js version**: pilih versi terbaru (`18` / `20` / `22`)
   - **Application mode**: `Production`
   - **Application root**: `public_html/realtime-server` *(atau folder tempat `realtime-server` berada)*
   - **Application URL**: pilih domain utama `kevstore.web.id` lalu isi kotak sebelah kanannya dengan **`realtime`** *(jadi URL-nya `kevstore.web.id/realtime`)*
   - **Application startup file**: `app.js`
3. Di bagian **Environment variables** pada halaman yang sama, tambahkan:
   - `REALTIME_SECRET` = password acak pilihan Anda *(samakan nanti di `application/config/realtime.local.php`)*
   - `CORS_ORIGIN` = `https://kevstore.web.id`
4. Klik **Save** / **Create**, lalu klik **Run NPM Install**, lalu klik **Restart**.
5. Buka `https://kevstore.web.id/realtime/health` -> harus tampil JSON `{"ok":true,"service":"kevstore-realtime",...}`.
6. Salin `application/config/realtime.local.example.php` menjadi `application/config/realtime.local.php` dan samakan nilai `'secret'` dengan `REALTIME_SECRET`.

## Jalankan Lokal di Laragon (Opsional)
```bash
cd realtime-server
npm install
npm start
```
Jika di Laragon tidak menjalankan `node app.js`, aplikasi tetap otomatis memakai **Smart Polling fallback** (`Live • Sync`).
