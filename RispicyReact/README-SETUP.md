# Rispicy. Web Penjualan Risoles Berbasis Supabase

Dokumen ini menjelaskan cara menjalankan web Rispicy versi 3 dari awal sampai siap dipakai.
Untuk langkah pemasangan yang paling lengkap, baca file INSTRUKSI-LENGKAP.md.
File itu menyebut setiap situs dan menu yang harus kamu buka secara berurutan.

## Ringkasan Versi 3

Versi 3 adalah versi yang diperkeras keamanannya untuk toko asli.
Perubahan besarnya ada empat.

Pertama, akun memakai Supabase Auth asli.
Pendaftaran dan masuk memakai fungsi signUp dan signInWithPassword dari Supabase.
Setiap pengguna menerima token JWT sendiri.
Tidak ada lagi fungsi pendaftaran dan masuk buatan sendiri di database.
Tidak ada lagi kolom kata sandi di tabel aplikasi.
Sesi tidak lagi disimpan sebagai data buatan di penyimpanan peramban.

Kedua, semua tabel dilindungi Row Level Security dengan aturan per pengguna.
Tidak ada kebijakan demo yang terbuka.
Pelanggan hanya dapat melihat pesanannya sendiri.
Hanya admin yang dapat mengelola produk dan kategori serta mengubah status pesanan.

Ketiga, gambar QRIS dikunci untuk pemilik proyek.
Tidak ada tombol unggah QRIS di panel admin.
QRIS hanya dapat diubah oleh pemilik proyek lewat Dashboard Supabase dan SQL Editor.

Keempat, halaman daftar dan masuk dilengkapi captcha Cloudflare Turnstile.
Fitur AI hanya dapat dipakai oleh pengguna yang sudah masuk.

## Rancangan Akun dan Profil

Akun asli tinggal di tabel auth.users milik Supabase Auth.
Data profil tinggal di tabel profiles milik aplikasi.
Kolom id di tabel profiles adalah nomor identitas akun Supabase Auth.
Satu trigger database bernama on_auth_user_created membuat baris profil secara otomatis setiap ada akun baru.
Nama, nomor telepon, dan alamat dibaca dari data tambahan saat pendaftaran.
Hak akses selalu dimulai sebagai customer.

Hak akses tidak dapat diubah dari web atau API.
Ada dua lapis penjaga di database.
Lapis pertama adalah hak akses kolom.
Peran API hanya boleh mengubah kolom nama_lengkap, no_hp, dan alamat di tabel profiles.
Lapis kedua adalah trigger bernama protect_profiles_privilege.
Trigger itu membatalkan perubahan kolom user_privilege jika perubahan datang dari pengguna biasa.
Perubahan hanya diterima jika datang dari peran pemilik database di SQL Editor atau dari akun yang sudah menjadi admin.

Admin pertama dibuat dengan dua langkah.
Pemilik proyek mendaftar dengan email admin lewat halaman daftar di web.
Setelah itu pemilik menjalankan satu perintah SQL di SQL Editor untuk menaikkan hak akses akun itu menjadi admin.
Perintahnya tertulis lengkap di file INSTRUKSI-LENGKAP.md.

## Aturan Row Level Security

Tabel categories dapat dibaca semua pengunjung.
Hanya admin yang dapat menambah, mengubah, dan menghapus kategori.

Tabel products dapat dibaca semua pengunjung untuk produk yang aktif.
Admin dapat membaca semua produk termasuk yang tidak aktif.
Hanya admin yang dapat menambah, mengubah, dan menghapus produk.

Tabel orders hanya dapat dibuat oleh pengguna yang masuk untuk namanya sendiri.
Pelanggan hanya dapat membaca pesanannya sendiri.
Admin dapat membaca semua pesanan dan mengubah status pesanan.
Tidak ada yang dapat menghapus pesanan dari web atau API.

Tabel order_items mengikuti pesanan induknya.
Rincian hanya dapat dibuat dan dibaca jika pesanan induknya milik pengguna yang sedang masuk.
Admin dapat membaca semua rincian.

Tabel pengaturan dapat dibaca semua pengunjung karena web membutuhkan nilai ongkir dan nama file QRIS.
Tidak ada kebijakan menulis untuk peran API.
Isi pengaturan hanya dapat diubah oleh pemilik proyek lewat SQL Editor atau Dashboard.

Tabel profiles hanya dapat dibaca oleh pemiliknya sendiri.
Admin dapat membaca semua profil.
Pengguna hanya dapat mengubah profilnya sendiri dan hanya kolom yang diizinkan.

## Aturan Bucket Penyimpanan

Pola alamat gambar publik adalah sebagai berikut.
https://<project-ref>.supabase.co/storage/v1/object/public/<bucket-name>/<file-path>

Contoh alamat untuk setiap bucket adalah sebagai berikut.
Foto produk memakai alamat public/produk/1.jpg.
Foto profil memakai alamat public/avatars/<nomor-identitas-akun>.jpg.
Gambar kategori memakai alamat public/placeholder/kategori/risol-mayo.png.
Gambar QRIS memakai alamat public/pembayaran/qris.png.

Bucket produk dan placeholder dapat dibaca semua pengunjung.
Hanya admin yang dapat menulis dan menghapus file di dua bucket itu.

Bucket avatars dapat dibaca semua pengunjung.
Pengguna hanya dapat menulis, mengubah, dan menghapus file yang namanya persis nomor identitas akunnya sendiri dengan akhiran jpg.

Bucket pembayaran hanya dapat dibaca.
Tidak ada kebijakan menulis untuk peran API sama sekali.
File di bucket ini hanya dikelola oleh pemilik proyek lewat Dashboard Supabase bagian Storage.

Bucket dikelola di Supabase Dashboard pada menu Storage.
Kode web selalu membangun alamat gambar lewat fungsi getPublicUrl dari pustaka Supabase.
Tidak ada project ref yang ditulis manual di dalam kode.

## Cara Menjalankan Web

Salin file .env.example menjadi file bernama .env.
Isi VITE_SUPABASE_URL dengan alamat proyek Supabase kamu.
Isi VITE_SUPABASE_PUBLISHABLE_KEY dengan publishable key proyek kamu.
Isi VITE_TURNSTILE_SITE_KEY dengan kunci situs Turnstile jika captcha sudah dibuat.
Jalankan perintah npm install satu kali.
Jalankan perintah npm run dev untuk membuka web di komputer kamu.
Jalankan file 01-buat-tabel.sql di SQL Editor sebelum menjalankan web pertama kali.
Jalankan file 03-isi-dummy.sql setelah file 01 selesai.

## Fitur AI

Widget obrolan AI hanya tampil penuh untuk pengguna yang sudah masuk.
Pengunjung yang belum masuk akan melihat tombol ajakan untuk masuk terlebih dahulu.
Widget memanggil Edge Function bernama rispicy-ai.
Fungsi itu memeriksa token JWT pemanggil ke Supabase Auth sebelum meneruskan pertanyaan ke Groq.
Permintaan tanpa token yang sah ditolak.
Kunci API Groq disimpan sebagai rahasia fungsi dengan nama GROQ_API_KEY.
Kunci itu tidak ada di file env frontend dan tidak ada di kode frontend.

## Yang Sengaja Dihapus di Versi 3

Akun contoh dengan kata sandi yang diketahui umum sudah dihapus.
File 03 tidak lagi membuat akun admin contoh dan akun pelanggan contoh.
File 03 juga tidak membuat pesanan contoh.
Alasannya adalah keamanan toko asli.
Akun contoh dengan kata sandi umum dapat dipakai orang lain untuk masuk ke toko.

Tombol unggah QRIS di panel admin sudah dihapus.
Panel admin sekarang hanya menampilkan penjelasan bahwa QRIS dikunci untuk pemilik proyek.
Perintah SQL untuk mengatur QRIS ditampilkan sebagai teks bacaan di panel itu.
