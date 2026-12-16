import { useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { rp, publicUrl, STATUS_LABEL, formatTanggal } from '../logic/utils';
import { useAuth } from '../logic/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';

/* Ukuran bukti pembayaran paling besar adalah lima megabita. */
const MAKS_UKURAN_BUKTI = 5 * 1024 * 1024;

/* Jenis gambar bukti pembayaran yang diterima beserta akhiran nama filenya. */
const JENIS_BUKTI = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/* Halaman ini menampilkan pembayaran untuk satu pesanan. */
/* Pelanggan dapat mengunggah gambar bukti pembayaran dari halaman ini. */
/* Bukti pembayaran disimpan di bucket pribadi dan hanya dapat dibuka oleh pemilik pesanan dan admin. */
export default function Pembayaran({ orderId }) {
  const { user } = useAuth();
  const [order, setOrder] = useState(null);
  const [qrisUrl, setQrisUrl] = useState('');
  const [buktiUrl, setBuktiUrl] = useState('');
  const [fileBukti, setFileBukti] = useState(null);
  const [sedangUnggah, setSedangUnggah] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pesan, setPesan] = useState('');

  useEffect(() => {
    loadData();
  }, [orderId]);

  /* Fungsi ini mengambil data pesanan dan pengaturan gambar QRIS. */
  /* Alamat bukti pembayaran dibuat bertanda tangan karena bucket bukti pembayaran tidak publik. */
  async function loadData() {
    setLoading(true);
    const hasilOrder = await supabase.from('orders').select('*').eq('id_order', orderId).single();
    if (!hasilOrder.error) {
      setOrder(hasilOrder.data);
      if (hasilOrder.data.bukti_bayar) {
        const hasilTanda = await supabase.storage.from('bukti-bayar').createSignedUrl(hasilOrder.data.bukti_bayar, 3600);
        if (!hasilTanda.error && hasilTanda.data) {
          setBuktiUrl(hasilTanda.data.signedUrl);
        } else {
          setBuktiUrl('');
        }
      } else {
        setBuktiUrl('');
      }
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

  /* Fungsi ini mengunggah gambar bukti pembayaran ke bucket pribadi milik pelanggan. */
  /* Nama file berada di dalam folder nomor identitas akun pelanggan agar pelanggan lain tidak dapat membukanya. */
  /* Bukti lama dihapus setelah bukti baru tersimpan pada pesanan. */
  async function handleUnggahBukti(e) {
    e.preventDefault();
    if (!user || order.user_id !== user.id) {
      setPesan('Bukti pembayaran hanya dapat diunggah oleh pemilik pesanan. Silakan masuk dengan akun pemilik pesanan ini.');
      return;
    }
    if (!fileBukti) {
      setPesan('Silakan pilih gambar bukti pembayaran terlebih dahulu.');
      return;
    }
    const akhiran = JENIS_BUKTI[fileBukti.type];
    if (!akhiran) {
      setPesan('Gambar bukti pembayaran harus berjenis jpg, png, atau webp. Silakan pilih gambar dengan jenis tersebut.');
      return;
    }
    if (fileBukti.size > MAKS_UKURAN_BUKTI) {
      setPesan('Ukuran gambar bukti pembayaran paling besar adalah lima megabita. Silakan pilih gambar yang lebih kecil.');
      return;
    }
    setSedangUnggah(true);
    const pathBukti = user.id + '/' + order.id_order + '-' + Date.now() + '.' + akhiran;
    const hasilUnggah = await supabase.storage.from('bukti-bayar').upload(pathBukti, fileBukti, {
      upsert: false,
      contentType: fileBukti.type,
    });
    if (hasilUnggah.error) {
      setSedangUnggah(false);
      setPesan('Bukti pembayaran belum dapat diunggah. Silakan coba lagi.');
      return;
    }
    const hasilSimpan = await supabase
      .from('orders')
      .update({ bukti_bayar: pathBukti, bukti_diunggah_at: new Date().toISOString() })
      .eq('id_order', order.id_order)
      .select()
      .single();
    if (hasilSimpan.error) {
      await supabase.storage.from('bukti-bayar').remove([pathBukti]);
      setSedangUnggah(false);
      setPesan('Bukti pembayaran belum dapat disimpan pada pesanan ini. Silakan coba lagi.');
      return;
    }
    if (order.bukti_bayar && order.bukti_bayar !== pathBukti) {
      await supabase.storage.from('bukti-bayar').remove([order.bukti_bayar]);
    }
    setOrder(hasilSimpan.data);
    setFileBukti(null);
    const hasilTanda = await supabase.storage.from('bukti-bayar').createSignedUrl(pathBukti, 3600);
    if (!hasilTanda.error && hasilTanda.data) {
      setBuktiUrl(hasilTanda.data.signedUrl);
    }
    setSedangUnggah(false);
    setPesan('Bukti pembayaran sudah diunggah. Admin akan memeriksa bukti pembayaran kamu dan memperbarui status pesanan ini.');
  }

  /* Fungsi ini menandai bahwa pembeli sudah menekan tombol konfirmasi. */
  /* Pembeli diminta mengunggah bukti pembayaran terlebih dahulu agar admin dapat memeriksanya. */
  /* Status pesanan tetap menunggu konfirmasi dari admin. */
  function handleSudahBayar() {
    if (!order.bukti_bayar) {
      setPesan('Silakan unggah bukti pembayaran terlebih dahulu agar admin dapat memeriksa pembayaran kamu.');
      return;
    }
    setPesan('Terima kasih. Bukti pembayaran kamu sudah kami terima dan pesanan ini sedang menunggu konfirmasi dari admin.');
  }

  const milikSendiri = Boolean(user && order.user_id === user.id);

  return (
    <main className="page">
      <h1>Pembayaran Pesanan</h1>
      <p>Tanggal pesanan adalah {formatTanggal(order.tanggal_order)}.</p>
      <p>Status pesanan saat ini adalah {STATUS_LABEL[order.status_order] || order.status_order}.</p>
      <p className="price">Total yang perlu dibayar adalah {rp(order.total)}.</p>
      {order.peringatan ? <p className="warning-box">Peringatan. {order.peringatan}</p> : null}
      {order.batas_bayar_at && order.status_order === 'menunggu_konfirmasi' && !order.bukti_bayar ? (
        <p className="info-box">
          Selesaikan pembayaran sebelum {formatTanggal(order.batas_bayar_at)} pukul{' '}
          {new Date(order.batas_bayar_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}.
          Pesanan yang melewati batas waktu akan dikembalikan dan stoknya dikembalikan.
        </p>
      ) : null}

      {qrisUrl ? (
        <section className="qris-box">
          <h2>Pindai QRIS Berikut untuk Membayar</h2>
          <img src={qrisUrl} alt="Gambar QRIS untuk pembayaran" className="qris-img" />
          <p>Silakan pindai gambar QRIS di atas dengan aplikasi pembayaran kamu.</p>
        </section>
      ) : (
        <p className="info-box">QRIS belum diatur oleh admin. Silakan hubungi admin toko untuk cara pembayaran pesanan ini.</p>
      )}

      <section className="qris-box">
        <h2>Bukti Pembayaran</h2>
        {order.bukti_bayar ? (
          <div>
            <p>Bukti pembayaran sudah diunggah pada {formatTanggal(order.bukti_diunggah_at)}.</p>
            {buktiUrl ? <img src={buktiUrl} alt="Gambar bukti pembayaran pesanan ini" className="qris-img" /> : null}
          </div>
        ) : (
          <p>Kamu belum mengunggah bukti pembayaran untuk pesanan ini.</p>
        )}
        {milikSendiri ? (
          <form onSubmit={handleUnggahBukti} className="form">
            <label className="field">
              Pilih gambar bukti pembayaran berjenis jpg, png, atau webp dengan ukuran paling besar lima megabita
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  setFileBukti(e.target.files && e.target.files[0] ? e.target.files[0] : null);
                }}
              />
            </label>
            <button type="submit" className="btn-main" disabled={sedangUnggah}>
              {sedangUnggah ? 'Sedang mengunggah bukti pembayaran.' : order.bukti_bayar ? 'Ganti Bukti Pembayaran' : 'Unggah Bukti Pembayaran'}
            </button>
          </form>
        ) : null}
      </section>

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
