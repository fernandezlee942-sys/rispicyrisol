import { useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { rp, loadCart, saveCart, FALLBACK_ONGKIR, FALLBACK_GRATIS_ONGKIR_MIN } from '../logic/utils';
import { useAuth } from '../logic/AuthContext';

/* Halaman ini menampilkan keranjang belanja. */
/* Isi keranjang disimpan di penyimpanan peramban. Checkout membuat pesanan di Supabase. */
export default function Troli() {
  const { user, profile } = useAuth();
  const [cart, setCart] = useState(loadCart());
  const [alamat, setAlamat] = useState('');
  const [pesan, setPesan] = useState('');
  const [sedangProses, setSedangProses] = useState(false);
  const [ongkir, setOngkir] = useState(FALLBACK_ONGKIR);
  const [gratisMin, setGratisMin] = useState(FALLBACK_GRATIS_ONGKIR_MIN);

  useEffect(() => {
    loadPengaturan();
  }, []);

  useEffect(() => {
    if (profile && profile.alamat && !alamat) {
      setAlamat(profile.alamat);
    }
  }, [profile]);

  /* Fungsi ini membaca ongkir dan batas gratis ongkir dari tabel pengaturan. */
  async function loadPengaturan() {
    const hasil = await supabase.from('pengaturan').select('*').in('kunci', ['ongkir', 'gratis_ongkir_min']);
    if (hasil.error) {
      return;
    }
    (hasil.data || []).forEach((baris) => {
      if (baris.kunci === 'ongkir') {
        const nilai = Number(baris.nilai);
        if (!Number.isNaN(nilai)) {
          setOngkir(nilai);
        }
      }
      if (baris.kunci === 'gratis_ongkir_min') {
        const nilai = Number(baris.nilai);
        if (!Number.isNaN(nilai)) {
          setGratisMin(nilai);
        }
      }
    });
  }

  let subtotal = 0;
  cart.forEach((item) => {
    subtotal = subtotal + item.harga * item.qty;
  });
  let biayaKirim = ongkir;
  if (subtotal >= gratisMin) {
    biayaKirim = 0;
  }
  if (cart.length === 0) {
    biayaKirim = 0;
  }
  const total = subtotal + biayaKirim;

  /* Fungsi ini mengubah jumlah satu produk di keranjang. */
  function ubahQty(idProduct, qtyBaru) {
    let berikutnya = cart.map((item) => {
      if (item.id_product === idProduct) {
        return { ...item, qty: qtyBaru };
      }
      return item;
    });
    berikutnya = berikutnya.filter((item) => {
      return item.qty > 0;
    });
    setCart(berikutnya);
    saveCart(berikutnya);
    window.dispatchEvent(new Event('rispicy-cart-change'));
  }

  /* Fungsi ini menghapus satu produk dari keranjang. */
  function hapusItem(idProduct) {
    const berikutnya = cart.filter((item) => {
      return item.id_product !== idProduct;
    });
    setCart(berikutnya);
    saveCart(berikutnya);
    window.dispatchEvent(new Event('rispicy-cart-change'));
  }

  /* Fungsi ini membuat pesanan dan rincian pesanan di database. */
  /* Pengguna wajib masuk terlebih dahulu sebelum checkout. */
  async function handleCheckout() {
    if (!user) {
      setPesan('Kamu perlu masuk terlebih dahulu sebelum checkout. Halaman masuk akan dibuka sekarang.');
      window.location.hash = '#/login';
      return;
    }
    if (cart.length === 0) {
      setPesan('Troli kamu masih kosong. Silakan pilih risoles terlebih dahulu.');
      return;
    }
    setSedangProses(true);
    const hasilOrder = await supabase
      .from('orders')
      .insert({
        user_id: user.id,
        total: total,
        ongkir: biayaKirim,
        status_order: 'menunggu_konfirmasi',
        alamat_kirim: alamat,
      })
      .select()
      .single();
    if (hasilOrder.error) {
      setSedangProses(false);
      setPesan('Pesanan belum dapat dibuat. Silakan coba lagi.');
      return;
    }
    const rincian = cart.map((item) => {
      return {
        order_id: hasilOrder.data.id_order,
        product_id: item.id_product,
        qty: item.qty,
        harga_satuan: item.harga,
      };
    });
    const hasilRincian = await supabase.from('order_items').insert(rincian);
    setSedangProses(false);
    if (hasilRincian.error) {
      setPesan('Rincian pesanan belum dapat disimpan. Silakan hubungi admin toko.');
      return;
    }
    saveCart([]);
    setCart([]);
    window.dispatchEvent(new Event('rispicy-cart-change'));
    window.location.hash = '#/pembayaran/' + hasilOrder.data.id_order;
  }

  return (
    <main className="page">
      <h1>Troli Belanja</h1>
      {pesan ? <p className="info-box">{pesan}</p> : null}
      {cart.length === 0 ? <p>Troli kamu masih kosong.</p> : null}
      {cart.map((item) => {
        return (
          <div key={item.id_product} className="cart-row">
            <div>
              <strong>{item.nama}</strong>
              <p>{rp(item.harga)} per buah</p>
            </div>
            <input
              type="number"
              min="0"
              value={item.qty}
              onChange={(e) => {
                ubahQty(item.id_product, Number(e.target.value));
              }}
            />
            <span>{rp(item.harga * item.qty)}</span>
            <button
              type="button"
              className="btn-light"
              onClick={() => {
                hapusItem(item.id_product);
              }}
            >
              Hapus
            </button>
          </div>
        );
      })}
      {cart.length > 0 ? (
        <section className="summary">
          <p>Subtotal produk adalah {rp(subtotal)}.</p>
          <p>Ongkos kirim adalah {rp(biayaKirim)}.</p>
          <p>
            Belanja minimal {rp(gratisMin)} mendapat gratis ongkos kirim.
          </p>
          <p className="price">Total bayar adalah {rp(total)}.</p>
          <label className="field">
            Alamat pengiriman
            <textarea
              value={alamat}
              onChange={(e) => {
                setAlamat(e.target.value);
              }}
              placeholder="Tulis alamat lengkap pengiriman di sini."
            />
          </label>
          <button type="button" className="btn-main" disabled={sedangProses} onClick={handleCheckout}>
            {sedangProses ? 'Sedang memproses pesanan.' : 'Checkout Sekarang'}
          </button>
        </section>
      ) : null}
    </main>
  );
}
