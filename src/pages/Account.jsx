import { useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { rp, STATUS_LABEL, formatTanggal, avatarUrl } from '../logic/utils';
import { useAuth } from '../logic/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';

/* Halaman ini menampilkan profil pengguna dan riwayat transaksinya. */
/* Data akun berasal dari Supabase Auth. Data profil dibaca dari tabel profiles. */
/* Riwayat hanya berisi pesanan milik pengguna yang sedang masuk. Aturan itu dijaga oleh Row Level Security di database. */
/* Foto profil disimpan di bucket avatars dengan nama file nomor identitas akun pengguna. */
export default function Account() {
  const { user, profile, loading: authLoading, segarkanProfil } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fileFoto, setFileFoto] = useState(null);
  const [versiFoto, setVersiFoto] = useState(0);
  const [fotoGagal, setFotoGagal] = useState(false);
  const [pesanFoto, setPesanFoto] = useState('');
  const [sedangUnggah, setSedangUnggah] = useState(false);
  const [formProfil, setFormProfil] = useState({ nama_lengkap: '', no_hp: '', alamat: '' });
  const [pesanProfil, setPesanProfil] = useState('');
  const [sedangSimpan, setSedangSimpan] = useState(false);

  useEffect(() => {
    if (user) {
      loadOrders();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [user, authLoading]);

  useEffect(() => {
    if (profile) {
      setFormProfil({
        nama_lengkap: profile.nama_lengkap || '',
        no_hp: profile.no_hp || '',
        alamat: profile.alamat || '',
      });
    }
  }, [profile]);

  /* Fungsi ini mengambil pesanan milik pengguna yang sedang masuk saja. */
  async function loadOrders() {
    setLoading(true);
    const hasil = await supabase
      .from('orders')
      .select('*')
      .eq('user_id', user.id)
      .order('tanggal_order', { ascending: false });
    if (!hasil.error) {
      setOrders(hasil.data || []);
    }
    setLoading(false);
  }

  if (authLoading) {
    return <LoadingSpinner teks="Sedang memeriksa akun kamu. Mohon tunggu sebentar." />;
  }

  if (!user) {
    return (
      <main className="page">
        <h1>Akun Saya</h1>
        <p>Kamu belum masuk. Silakan masuk terlebih dahulu untuk melihat akun kamu.</p>
        <a className="btn-main link-btn" href="#/login">
          Masuk Sekarang
        </a>
      </main>
    );
  }

  /* Fungsi ini mengunggah foto profil baru ke bucket avatars. */
  /* Nama file selalu nomor identitas akun pengguna sendiri. Aturan bucket menolak nama file milik orang lain. */
  async function unggahFoto(e) {
    e.preventDefault();
    if (!fileFoto) {
      setPesanFoto('Silakan pilih file foto profil terlebih dahulu.');
      return;
    }
    setSedangUnggah(true);
    const pathFoto = user.id + '.jpg';
    const hasil = await supabase.storage.from('avatars').upload(pathFoto, fileFoto, { upsert: true, contentType: fileFoto.type || 'image/jpeg' });
    setSedangUnggah(false);
    if (hasil.error) {
      setPesanFoto('Foto profil belum dapat diunggah. Silakan coba lagi.');
      return;
    }
    setFileFoto(null);
    setFotoGagal(false);
    setVersiFoto(Date.now());
    setPesanFoto('Foto profil kamu sudah disimpan.');
    window.dispatchEvent(new Event('rispicy-avatar-change'));
  }

  /* Fungsi ini menyimpan perubahan nama, nomor telepon, dan alamat ke tabel profiles. */
  /* Hak akses tidak dapat diubah dari halaman ini. Kolom itu dijaga oleh database. */
  async function simpanProfil(e) {
    e.preventDefault();
    setSedangSimpan(true);
    const hasil = await supabase
      .from('profiles')
      .update({
        nama_lengkap: formProfil.nama_lengkap,
        no_hp: formProfil.no_hp,
        alamat: formProfil.alamat,
      })
      .eq('id', user.id);
    setSedangSimpan(false);
    if (hasil.error) {
      setPesanProfil('Perubahan profil belum dapat disimpan. Silakan coba lagi.');
      return;
    }
    setPesanProfil('Profil kamu sudah disimpan.');
    segarkanProfil();
  }

  const namaTampil = profile && profile.nama_lengkap ? profile.nama_lengkap : user.email;
  const hurufAwal = namaTampil ? namaTampil.charAt(0).toUpperCase() : '?';

  return (
    <main className="page">
      <h1>Akun Saya</h1>
      <section className="summary">
        <h2>Foto Profil</h2>
        {!fotoGagal ? (
          <img
            src={avatarUrl(user.id, versiFoto)}
            alt="Foto profil pengguna"
            className="avatar-big"
            onError={() => {
              setFotoGagal(true);
            }}
          />
        ) : null}
        {fotoGagal ? <div className="avatar-fallback-big">{hurufAwal}</div> : null}
        {pesanFoto ? <p className="info-box">{pesanFoto}</p> : null}
        <form onSubmit={unggahFoto} className="form">
          <label className="field">
            Pilih foto profil baru
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                setFileFoto(e.target.files && e.target.files[0] ? e.target.files[0] : null);
              }}
            />
          </label>
          <button type="submit" className="btn-main" disabled={sedangUnggah}>
            {sedangUnggah ? 'Sedang mengunggah foto profil.' : 'Unggah Foto Profil'}
          </button>
        </form>
      </section>
      <section className="summary">
        <h2>Data Profil</h2>
        <p>
          <strong>Email</strong> adalah {user.email}.
        </p>
        <p>
          <strong>Hak akses</strong> adalah {profile && profile.user_privilege === 'admin' ? 'Admin' : 'Pelanggan'}.
        </p>
        {pesanProfil ? <p className="info-box">{pesanProfil}</p> : null}
        <form onSubmit={simpanProfil} className="form">
          <label className="field">
            Nama lengkap
            <input
              required
              value={formProfil.nama_lengkap}
              onChange={(e) => {
                setFormProfil({ ...formProfil, nama_lengkap: e.target.value });
              }}
            />
          </label>
          <label className="field">
            Nomor telepon
            <input
              value={formProfil.no_hp}
              onChange={(e) => {
                setFormProfil({ ...formProfil, no_hp: e.target.value });
              }}
            />
          </label>
          <label className="field">
            Alamat
            <textarea
              value={formProfil.alamat}
              onChange={(e) => {
                setFormProfil({ ...formProfil, alamat: e.target.value });
              }}
            />
          </label>
          <button type="submit" className="btn-main" disabled={sedangSimpan}>
            {sedangSimpan ? 'Sedang menyimpan profil.' : 'Simpan Profil'}
          </button>
        </form>
      </section>

      <h2>Riwayat Transaksi</h2>
      {loading ? <LoadingSpinner teks="Sedang memuat riwayat transaksi kamu." /> : null}
      {!loading && orders.length === 0 ? <p>Kamu belum memiliki pesanan.</p> : null}
      {orders.map((order) => {
        return (
          <div key={order.id_order} className="cart-row">
            <div>
              <strong>Pesanan tanggal {formatTanggal(order.tanggal_order)}</strong>
              <p>{order.bukti_bayar ? 'Bukti pembayaran sudah diunggah.' : 'Bukti pembayaran belum diunggah.'}</p>
              {order.peringatan ? <p className="warning-box">Peringatan. {order.peringatan}</p> : null}
              {order.batas_bayar_at && order.status_order === 'menunggu_konfirmasi' && !order.bukti_bayar ? (
                <p>Selesaikan pembayaran sebelum {formatTanggal(order.batas_bayar_at)}. Pesanan yang melewati batas waktu akan dikembalikan.</p>
              ) : null}
            </div>
            <span>{STATUS_LABEL[order.status_order] || order.status_order}</span>
            <span>{rp(order.total)}</span>
            <a className="btn-light" href={'#/pembayaran/' + order.id_order}>
              Pembayaran
            </a>
          </div>
        );
      })}
    </main>
  );
}
