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
