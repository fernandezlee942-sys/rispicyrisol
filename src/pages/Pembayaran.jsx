import { useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { rp, publicUrl, STATUS_LABEL, formatTanggal } from '../logic/utils';
import LoadingSpinner from '../components/LoadingSpinner';

/* Halaman ini menampilkan pembayaran sederhana untuk satu pesanan. */
/* Rincian cara pembayaran yang lebih lengkap akan dibahas pada tahap berikutnya. */
export default function Pembayaran({ orderId }) {
  const [order, setOrder] = useState(null);
  const [qrisUrl, setQrisUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [pesan, setPesan] = useState('');

  useEffect(() => {
    loadData();
  }, [orderId]);

  /* Fungsi ini mengambil data pesanan dan pengaturan gambar QRIS. */
  async function loadData() {
    setLoading(true);
    const hasilOrder = await supabase.from('orders').select('*').eq('id_order', orderId).single();
    if (!hasilOrder.error) {
      setOrder(hasilOrder.data);
    }
    const hasilAtur = await supabase.from('pengaturan').select('*').eq('kunci', 'qris_gambar').single();
    if (!hasilAtur.error && hasilAtur.data && hasilAtur.data.nilai) {
      setQrisUrl(publicUrl('pembayaran', hasilAtur.data.nilai));
    } else {
      setQrisUrl('');
    }
    setLoading(false);
  }

  if (loading) {
    return <LoadingSpinner teks="Sedang memuat halaman pembayaran. Mohon tunggu sebentar." />;
  }

  if (!order) {
    return (
      <main className="page">
        <h1>Pesanan tidak ditemukan</h1>
        <p>Pesanan yang kamu cari tidak tersedia.</p>
      </main>
    );
  }

  /* Fungsi ini menandai bahwa pembeli sudah menekan tombol konfirmasi. */
  /* Status pesanan tetap menunggu konfirmasi dari admin. */
  function handleSudahBayar() {
    setPesan('Terima kasih. Pesanan kamu sudah kami terima dan sedang menunggu konfirmasi dari admin.');
  }

  return (
    <main className="page">
      <h1>Pembayaran Pesanan Nomor {order.id_order}</h1>
      <p>Tanggal pesanan adalah {formatTanggal(order.tanggal_order)}.</p>
      <p>Status pesanan saat ini adalah {STATUS_LABEL[order.status_order] || order.status_order}.</p>
      <p className="price">Total yang perlu dibayar adalah {rp(order.total)}.</p>

      {qrisUrl ? (
        <section className="qris-box">
          <h2>Pindai QRIS Berikut untuk Membayar</h2>
          <img src={qrisUrl} alt="Gambar QRIS untuk pembayaran" className="qris-img" />
          <p>Silakan pindai gambar QRIS di atas dengan aplikasi pembayaran kamu.</p>
        </section>
      ) : (
        <p className="info-box">QRIS belum diatur oleh admin. Silakan hubungi admin toko untuk cara pembayaran pesanan ini.</p>
      )}

      {pesan ? <p className="info-box">{pesan}</p> : null}

      <div className="card-actions">
        <button type="button" className="btn-main" onClick={handleSudahBayar}>
          Saya sudah membayar
        </button>
        <a className="btn-light" href="#/akun">
          Lihat Riwayat Transaksi
        </a>
      </div>
    </main>
  );
}
