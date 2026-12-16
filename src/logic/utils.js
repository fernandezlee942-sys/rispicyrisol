import { supabase } from '../supabase';

/* Konstanta kunci penyimpanan keranjang di peramban. */
export const CART_KEY = 'rispicy_cart';

/* Nilai ongkir cadangan dipakai jika tabel pengaturan belum dapat dibaca. */
/* Nilai ini adalah sepuluh ribu rupiah. */
export const FALLBACK_ONGKIR = 10000;

/* Nilai batas gratis ongkir cadangan dipakai jika tabel pengaturan belum dapat dibaca. */
/* Nilai ini adalah seratus ribu rupiah. */
export const FALLBACK_GRATIS_ONGKIR_MIN = 100000;

/* Fungsi rp mengubah angka menjadi tulisan rupiah. */
export function rp(nilai) {
  const angka = Number(nilai || 0);
  return 'Rp' + angka.toLocaleString('id-ID');
}

/* Fungsi ini membaca isi keranjang dari penyimpanan peramban. */
export function loadCart() {
  try {
    const mentah = localStorage.getItem(CART_KEY);
    if (!mentah) {
      return [];
    }
    const hasil = JSON.parse(mentah);
    if (!Array.isArray(hasil)) {
      return [];
    }
    return hasil;
  } catch (err) {
    return [];
  }
}

/* Fungsi ini menyimpan isi keranjang ke penyimpanan peramban. */
export function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
}

/* Fungsi ini menambahkan produk ke keranjang. */
/* Jumlah produk yang sama akan digabung menjadi satu baris. */
export function addToCart(product, qty) {
  const cart = loadCart();
  const ada = cart.find((item) => {
    return item.id_product === product.id_product;
  });
  if (ada) {
    ada.qty = ada.qty + qty;
  } else {
    cart.push({
      id_product: product.id_product,
      nama: product.nama,
      harga: product.harga,
      gambar: product.gambar || '',
      category_id: product.category_id,
      qty: qty,
    });
  }
  saveCart(cart);
  return cart;
}

/* Fungsi ini membuat alamat gambar publik dari bucket penyimpanan. */
export function publicUrl(bucket, path) {
  if (!path) {
    return '';
  }
  const hasil = supabase.storage.from(bucket).getPublicUrl(path);
  return hasil.data.publicUrl;
}

/* Fungsi ini menentukan gambar yang tampil untuk satu produk. */
/* Foto produk dipakai lebih dulu. Gambar kategori dipakai jika foto produk kosong. */
/* Gambar umum dipakai jika keduanya kosong. */
export function productImage(product, categories) {
  if (product.gambar) {
    return publicUrl('produk', product.gambar);
  }
  const kategori = (categories || []).find((item) => {
    return item.id_kategori === product.category_id;
  });
  if (kategori && kategori.gambar_default) {
    return publicUrl('placeholder', kategori.gambar_default);
  }
  return publicUrl('placeholder', 'generic.png');
}

/* Fungsi ini membuat alamat foto profil pengguna dari bucket avatars. */
/* Nama file foto selalu memakai nomor identitas akun Supabase Auth pengguna dengan akhiran jpg. */
/* Kolom tambahan di tabel profiles tidak dibutuhkan karena alamat dapat diturunkan dari nomor identitas akun. */
/* Nilai versi ditambahkan agar foto baru langsung tampil setelah foto diganti. */
export function avatarUrl(idUser, versi) {
  if (!idUser) {
    return '';
  }
  const url = publicUrl('avatars', idUser + '.jpg');
  if (versi) {
    return url + '?v=' + versi;
  }
  return url;
}

/* Peta label status mengubah nilai mentah database menjadi tulisan yang mudah dibaca. */
export const STATUS_LABEL = {
  menunggu_konfirmasi: 'Menunggu Konfirmasi',
  pembayaran_tidak_terkonfirmasi: 'Pembayaran Tidak Terkonfirmasi',
  diproses: 'Diproses',
  dikirim: 'Dikirim',
  selesai: 'Selesai',
  dibatalkan: 'Dibatalkan',
};

/* Daftar status dipakai pada pilihan status di panel admin. */
export const STATUS_OPTIONS = Object.keys(STATUS_LABEL);

/* Fungsi ini memformat tanggal pesanan menjadi tulisan yang mudah dibaca. */
export function formatTanggal(iso) {
  if (!iso) {
    return '';
  }
  const tanggal = new Date(iso);
  return tanggal.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

/* Fungsi ini menerjemahkan pesan kesalahan Supabase Auth menjadi bahasa Indonesia yang jelas. */
/* Pesan asli dari server tetap ditampilkan di akhir kalimat agar penyebabnya tidak disembunyikan. */
export function pesanErrorAuth(error, konteks) {
  const mentah = error && error.message ? String(error.message) : '';
  const kecil = mentah.toLowerCase();
  const kode = error && error.code ? String(error.code) : '';

  if (kecil.includes('password') && (kecil.includes('at least') || kecil.includes('too short') || kode === 'weak_password')) {
    return 'Kata sandi terlalu pendek. Kata sandi harus terdiri dari minimal 6 karakter.';
  }
  if (kecil.includes('captcha')) {
    return 'Captcha belum benar. Silakan selesaikan captcha lalu coba lagi.';
  }
  if (kecil.includes('already registered') || kecil.includes('already exists') || kode === 'user_already_exists') {
    return 'Email ini sudah terdaftar. Silakan masuk dengan email tersebut.';
  }
  if (kecil.includes('invalid login credentials') || kode === 'invalid_credentials') {
    return 'Email atau kata sandi salah. Silakan periksa kembali email dan kata sandi kamu.';
  }
  if (kecil.includes('email not confirmed') || kode === 'email_not_confirmed') {
    return 'Email kamu belum dikonfirmasi. Silakan buka tautan konfirmasi di kotak masuk email kamu.';
  }
  if (kecil.includes('rate limit') || kecil.includes('too many') || (error && error.status === 429)) {
    return 'Terlalu banyak percobaan dalam waktu singkat. Silakan tunggu beberapa menit lalu coba lagi.';
  }
  if (kecil.includes('invalid email') || kecil.includes('unable to validate email')) {
    return 'Alamat email tidak sah. Silakan periksa penulisan email kamu.';
  }
  if (kecil.includes('signups not allowed') || kode === 'signup_disabled') {
    return 'Pendaftaran sedang ditutup oleh admin toko. Silakan hubungi admin toko.';
  }
  if (mentah) {
    return konteks + ' belum berhasil. Penyebab dari server adalah sebagai berikut. ' + mentah;
  }
  return konteks + ' belum berhasil. Silakan periksa data kamu lalu coba lagi.';
}

/* Fungsi ini menormalkan nomor telepon Indonesia menjadi format internasional tanpa tanda tambah. */
/* Nomor yang diawali angka 0 diubah menjadi awalan 62. Nomor yang diawali angka 8 diberi awalan 62. */
export function normalisasiWa(nomor) {
  const angka = String(nomor || '').replace(/\D/g, '');
  if (!angka) {
    return '';
  }
  if (angka.startsWith('62')) {
    return angka;
  }
  if (angka.startsWith('0')) {
    return '62' + angka.slice(1);
  }
  if (angka.startsWith('8')) {
    return '62' + angka;
  }
  return angka;
}

/* Fungsi ini membuat alamat WhatsApp dengan pesan awal yang sudah terisi. */
/* Hasil kosong berarti nomor telepon tidak tersedia sehingga tombol WhatsApp tidak ditampilkan. */
export function tautanWa(nomor, pesan) {
  const tujuan = normalisasiWa(nomor);
  if (!tujuan) {
    return '';
  }
  return 'https://wa.me/' + tujuan + '?text=' + encodeURIComponent(pesan || '');
}
