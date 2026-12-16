import { useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { rp, publicUrl, STATUS_LABEL, STATUS_OPTIONS, formatTanggal, tautanWa } from '../logic/utils';
import { IkonWhatsApp } from '../components/WhatsApp';
import { buatCsv, parseCsv, barisKeObjek, angkaCsv, cariKategori } from '../logic/csv';
import { useAuth } from '../logic/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';

/* Halaman ini adalah panel admin Rispicy. */
/* Panel ini hanya dapat dibuka oleh pengguna dengan hak akses admin. */
/* Penjagaan utama dilakukan oleh Row Level Security di database. Tampilan ini hanya mengikuti data profil pengguna. */
export default function Admin() {
  const { user, isAdmin, loading: authLoading } = useAuth();
  const [tab, setTab] = useState('produk');
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pesan, setPesan] = useState('');

  const [formProduk, setFormProduk] = useState({ nama: '', deskripsi: '', harga: '', stok: '', category_id: '', aktif: true });
  const [editProdukId, setEditProdukId] = useState(null);
  const [fotoProduk, setFotoProduk] = useState(null);

  const [formKategori, setFormKategori] = useState({ nama_kategori: '', deskripsi: '' });
  const [editKategoriId, setEditKategoriId] = useState(null);
  const [fotoKategori, setFotoKategori] = useState(null);

  const [qrisUrl, setQrisUrl] = useState('');
  const [profilMap, setProfilMap] = useState({});
  const [buktiMap, setBuktiMap] = useState({});
  const [pesananTerpilih, setPesananTerpilih] = useState([]);

  useEffect(() => {
    if (isAdmin) {
      loadAll();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [isAdmin, authLoading]);

  /* Fungsi ini mengambil semua data yang dibutuhkan panel admin. */
  async function loadAll() {
    setLoading(true);
    const hasilProduk = await supabase.from('products').select('*').order('id_product', { ascending: true });
    if (!hasilProduk.error) {
      setProducts(hasilProduk.data || []);
    }
    const hasilKategori = await supabase.from('categories').select('*').order('id_kategori', { ascending: true });
    if (!hasilKategori.error) {
      setCategories(hasilKategori.data || []);
    }
    const hasilOrder = await supabase.from('orders').select('*').order('tanggal_order', { ascending: false });
    if (!hasilOrder.error) {
      const daftarOrder = hasilOrder.data || [];
      setOrders(daftarOrder);
      await muatBuktiBayar(daftarOrder);
    }
    const hasilProfil = await supabase.from('profiles').select('id, email, nama_lengkap, no_hp');
    if (!hasilProfil.error) {
      const peta = {};
      (hasilProfil.data || []).forEach((profil) => {
        peta[profil.id] = profil;
      });
      setProfilMap(peta);
    }
    const hasilAtur = await supabase.from('pengaturan').select('*').eq('kunci', 'qris_gambar').single();
    if (!hasilAtur.error && hasilAtur.data && hasilAtur.data.nilai) {
      setQrisUrl(publicUrl('pembayaran', hasilAtur.data.nilai));
    } else {
      setQrisUrl('');
    }
    setLoading(false);
  }

  /* Fungsi ini membuat alamat bertanda tangan untuk semua bukti pembayaran yang sudah diunggah. */
  /* Bucket bukti pembayaran tidak publik, jadi gambar hanya dapat dibuka melalui alamat bertanda tangan ini. */
  /* Alamat bertanda tangan berlaku selama satu jam sejak halaman panel admin dimuat. */
  async function muatBuktiBayar(daftarOrder) {
    const daftarPath = daftarOrder
      .filter((order) => {
        return Boolean(order.bukti_bayar);
      })
      .map((order) => {
        return order.bukti_bayar;
      });
    if (daftarPath.length === 0) {
      setBuktiMap({});
      return;
    }
    const hasil = await supabase.storage.from('bukti-bayar').createSignedUrls(daftarPath, 3600);
    const peta = {};
    if (!hasil.error && hasil.data) {
      hasil.data.forEach((item) => {
        if (item.path && item.signedUrl) {
          peta[item.path] = item.signedUrl;
        }
      });
    }
    setBuktiMap(peta);
  }

  if (authLoading) {
    return <LoadingSpinner teks="Sedang memeriksa hak akses kamu. Mohon tunggu sebentar." />;
  }

  if (!user || !isAdmin) {
    return (
      <main className="page">
        <h1>Panel Admin</h1>
        <p>Halaman ini hanya dapat dibuka oleh admin. Silakan masuk dengan akun admin terlebih dahulu.</p>
        <a className="btn-main link-btn" href="#/login">
          Masuk Sekarang
        </a>
      </main>
    );
  }

  if (loading) {
    return <LoadingSpinner teks="Sedang memuat data panel admin. Mohon tunggu sebentar." />;
  }

  /* Fungsi ini menyimpan produk baru atau perubahan produk. */
  /* Foto produk diunggah setelah produk tersimpan. Nama file foto memakai nomor identitas produk. */
  async function simpanProduk(e) {
    e.preventDefault();
    const payload = {
      nama: formProduk.nama,
      deskripsi: formProduk.deskripsi,
      harga: Number(formProduk.harga || 0),
      stok: Number(formProduk.stok || 0),
      aktif: formProduk.aktif,
      category_id: formProduk.category_id ? Number(formProduk.category_id) : null,
    };
    let idProduk = editProdukId;
    if (editProdukId) {
      const hasil = await supabase.from('products').update(payload).eq('id_product', editProdukId);
      if (hasil.error) {
        setPesan('Perubahan produk belum dapat disimpan. Silakan coba lagi.');
        return;
      }
    } else {
      const hasil = await supabase.from('products').insert(payload).select().single();
      if (hasil.error) {
        setPesan('Produk baru belum dapat disimpan. Silakan coba lagi.');
        return;
      }
      idProduk = hasil.data.id_product;
    }
    if (fotoProduk && idProduk) {
      const pathFoto = idProduk + '.jpg';
      const hasilUnggah = await supabase.storage.from('produk').upload(pathFoto, fotoProduk, { upsert: true, contentType: fotoProduk.type || 'image/jpeg' });
      if (!hasilUnggah.error) {
        await supabase.from('products').update({ gambar: pathFoto }).eq('id_product', idProduk);
      } else {
        setPesan('Produk sudah tersimpan. Foto produk belum dapat diunggah.');
      }
    }
    setFormProduk({ nama: '', deskripsi: '', harga: '', stok: '', category_id: '', aktif: true });
    setEditProdukId(null);
    setFotoProduk(null);
    setPesan('Data produk sudah disimpan.');
    loadAll();
  }

  /* Fungsi ini mengubah status aktif satu produk. */
  async function toggleProduk(product) {
    const hasil = await supabase.from('products').update({ aktif: !product.aktif }).eq('id_product', product.id_product);
    if (hasil.error) {
      setPesan('Status produk belum dapat diubah. Silakan coba lagi.');
      return;
    }
    loadAll();
  }

  /* Fungsi ini menghapus satu produk setelah admin memberi persetujuan. */
  /* Foto produk di bucket produk ikut dihapus setelah data produk terhapus. */
  /* Foto tidak dihapus bila data produk gagal dihapus. */
  async function hapusProduk(product) {
    const setuju = window.confirm('Produk ' + product.nama + ' akan dihapus dari daftar produk. Tindakan ini tidak dapat dibatalkan. Lanjutkan penghapusan?');
    if (!setuju) {
      return;
    }
    const hasil = await supabase.from('products').delete().eq('id_product', product.id_product);
    if (hasil.error) {
      if (hasil.error.code === '23503') {
        setPesan('Produk ' + product.nama + ' belum dapat dihapus karena produk ini tercatat di pesanan yang sudah ada. Kamu dapat menonaktifkan produk ini agar tidak tampil lagi di halaman pembeli.');
        return;
      }
      setPesan('Produk belum dapat dihapus. Silakan coba lagi.');
      return;
    }
    if (product.gambar) {
      await supabase.storage.from('produk').remove([product.gambar]);
    }
    if (editProdukId === product.id_product) {
      setEditProdukId(null);
      setFormProduk({ nama: '', deskripsi: '', harga: '', stok: '', category_id: '', aktif: true });
      setFotoProduk(null);
    }
    setPesan('Produk ' + product.nama + ' sudah dihapus.');
    loadAll();
  }

  /* Fungsi ini mengisi formulir produk dengan data produk yang dipilih. */
  function editProduk(product) {
    setEditProdukId(product.id_product);
    setFormProduk({
      nama: product.nama,
      deskripsi: product.deskripsi || '',
      harga: String(product.harga),
      stok: String(product.stok),
      category_id: product.category_id ? String(product.category_id) : '',
      aktif: product.aktif,
    });
    setTab('produk');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* Fungsi ini menyimpan kategori baru atau perubahan kategori. */
  /* Gambar kategori diunggah ke bucket placeholder setelah kategori tersimpan. */
  async function simpanKategori(e) {
    e.preventDefault();
    let idKategori = editKategoriId;
    if (editKategoriId) {
      const hasil = await supabase.from('categories').update({ nama_kategori: formKategori.nama_kategori, deskripsi: formKategori.deskripsi }).eq('id_kategori', editKategoriId);
      if (hasil.error) {
        setPesan('Perubahan kategori belum dapat disimpan. Silakan coba lagi.');
        return;
      }
    } else {
      const hasil = await supabase.from('categories').insert({ nama_kategori: formKategori.nama_kategori, deskripsi: formKategori.deskripsi }).select().single();
      if (hasil.error) {
        setPesan('Kategori baru belum dapat disimpan. Silakan coba lagi.');
        return;
      }
      idKategori = hasil.data.id_kategori;
    }
    if (fotoKategori && idKategori) {
      const pathFoto = 'kategori/' + idKategori + '.jpg';
      const hasilUnggah = await supabase.storage.from('placeholder').upload(pathFoto, fotoKategori, { upsert: true, contentType: fotoKategori.type || 'image/jpeg' });
      if (!hasilUnggah.error) {
        await supabase.from('categories').update({ gambar_default: pathFoto }).eq('id_kategori', idKategori);
      } else {
        setPesan('Kategori sudah tersimpan. Gambar kategori belum dapat diunggah.');
      }
    }
    setFormKategori({ nama_kategori: '', deskripsi: '' });
    setEditKategoriId(null);
    setFotoKategori(null);
    setPesan('Data kategori sudah disimpan.');
    loadAll();
  }

  /* Fungsi ini mengisi formulir kategori dengan data kategori yang dipilih. */
  function editKategori(kategori) {
    setEditKategoriId(kategori.id_kategori);
    setFormKategori({ nama_kategori: kategori.nama_kategori, deskripsi: kategori.deskripsi || '' });
    setTab('kategori');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* Fungsi ini menghapus satu kategori setelah admin memberi persetujuan. */
  /* Gambar kategori di bucket placeholder ikut dihapus bila ada. */
  /* Produk yang memakai kategori ini tidak ikut terhapus. Kategori pada produk itu menjadi kosong. */
  async function hapusKategori(kategori) {
    const setuju = window.confirm('Kategori ' + kategori.nama_kategori + ' akan dihapus. Produk yang memakai kategori ini tidak ikut terhapus, tetapi kategorinya menjadi kosong. Lanjutkan penghapusan?');
    if (!setuju) {
      return;
    }
    const hasil = await supabase.from('categories').delete().eq('id_kategori', kategori.id_kategori);
    if (hasil.error) {
      setPesan('Kategori belum dapat dihapus. Silakan coba lagi.');
      return;
    }
    if (kategori.gambar_default) {
      await supabase.storage.from('placeholder').remove([kategori.gambar_default]);
    }
    if (editKategoriId === kategori.id_kategori) {
      setEditKategoriId(null);
      setFormKategori({ nama_kategori: '', deskripsi: '' });
      setFotoKategori(null);
    }
    setPesan('Kategori ' + kategori.nama_kategori + ' sudah dihapus. Produk yang memakai kategori ini sekarang tidak memiliki kategori.');
    loadAll();
  }

  /* Fungsi ini mengubah status satu pesanan. */
  async function ubahStatus(orderId, statusBaru) {
    const hasil = await supabase.from('orders').update({ status_order: statusBaru }).eq('id_order', orderId);
    if (hasil.error) {
      setPesan('Status pesanan belum dapat diubah. Silakan coba lagi.');
      return;
    }
    setPesan('Status pesanan nomor ' + orderId + ' sudah diubah.');
    loadAll();
  }

  /* Fungsi ini menghapus peringatan pada satu pesanan setelah admin memeriksanya. */
  async function hapusPeringatan(orderId) {
    const hasil = await supabase.from('orders').update({ peringatan: '' }).eq('id_order', orderId);
    if (hasil.error) {
      setPesan('Peringatan pesanan belum dapat dihapus. Silakan coba lagi.');
      return;
    }
    setPesan('Peringatan pada pesanan nomor ' + orderId + ' sudah dihapus.');
    loadAll();
  }

  /* Fungsi ini meminta database mengembalikan pesanan yang melewati batas bayar tanpa bukti. */
  async function periksaKedaluwarsa() {
    const hasil = await supabase.rpc('kedaluwarsa_pesanan');
    if (hasil.error) {
      setPesan('Pemeriksaan pesanan kedaluwarsa belum dapat dijalankan. Pastikan file sql 07 sudah dijalankan.');
      return;
    }
    setPesan('Pemeriksaan selesai. Sebanyak ' + hasil.data + ' pesanan dikembalikan karena melewati batas waktu pembayaran.');
    loadAll();
  }


  /* Fungsi ini memilih atau membatalkan pilihan satu pesanan untuk dihapus massal. */
  function togglePilihPesanan(orderId) {
    if (pesananTerpilih.includes(orderId)) {
      setPesananTerpilih(pesananTerpilih.filter((id) => { return id !== orderId; }));
    } else {
      setPesananTerpilih([...pesananTerpilih, orderId]);
    }
  }

  /* Fungsi ini memilih semua pesanan yang memiliki peringatan mencurigakan. */
  function pilihSemuaBerperingatan() {
    const daftar = orders.filter((order) => { return order.peringatan; }).map((order) => { return order.id_order; });
    setPesananTerpilih(daftar);
    setPesan('Sebanyak ' + daftar.length + ' pesanan berperingatan sudah dipilih. Periksa daftarnya sebelum menghapus.');
  }

  /* Fungsi ini menghapus daftar pesanan spam sesudah admin mengonfirmasi jumlahnya. */
  /* Penghapusan bersifat permanen dan stok pesanan yang belum terjual dikembalikan oleh database. */
  async function hapusPesananMassal(daftarId, keterangan) {
    if (daftarId.length === 0) {
      setPesan('Belum ada pesanan yang dipilih untuk dihapus.');
      return;
    }
    const yakin = window.confirm(
      'Hapus ' + daftarId.length + ' pesanan ' + keterangan + ' secara permanen. ' +
      'Pesanan yang sudah dihapus tidak dapat dikembalikan. ' +
      'Unduh CSV pesanan lebih dulu bila kamu masih memerlukan catatannya. Lanjutkan penghapusan.'
    );
    if (!yakin) {
      return;
    }
    const hasil = await supabase.from('orders').delete().in('id_order', daftarId);
    if (hasil.error) {
      setPesan('Pesanan belum dapat dihapus. Pastikan file sql 08 sudah dijalankan, lalu coba lagi.');
      return;
    }
    setPesananTerpilih([]);
    setPesan('Sebanyak ' + daftarId.length + ' pesanan ' + keterangan + ' sudah dihapus permanen.');
    loadAll();
  }

  /* Fungsi ini mengunduh teks sebagai berkas CSV di peramban admin. */
  function unduhTeksCsv(namaBerkas, teks) {
    const blob = new Blob([teks], { type: 'text/csv;charset=utf-8' });
    const alamat = URL.createObjectURL(blob);
    const tautan = document.createElement('a');
    tautan.href = alamat;
    tautan.download = namaBerkas;
    document.body.appendChild(tautan);
    tautan.click();
    document.body.removeChild(tautan);
    URL.revokeObjectURL(alamat);
  }

  /* Fungsi ini membuat berkas CSV dari semua kategori yang sudah dimuat. */
  function unduhKategoriCsv() {
    const teks = buatCsv(
      ['id_kategori', 'nama_kategori', 'deskripsi', 'gambar_default'],
      categories.map((kategori) => {
        return [kategori.id_kategori, kategori.nama_kategori, kategori.deskripsi || '', kategori.gambar_default || ''];
      })
    );
    unduhTeksCsv('rispicy-kategori.csv', teks);
    setPesan('Berkas CSV kategori sudah diunduh.');
  }

  /* Fungsi ini membuat berkas CSV dari semua produk yang sudah dimuat. */
  /* Nama kategori produk ditulis sebagai teks agar berkas mudah dibaca dan dapat diimpor kembali. */
  function unduhProdukCsv() {
    const teks = buatCsv(
      ['id_product', 'nama_produk', 'harga', 'stok', 'deskripsi', 'nama_kategori', 'aktif', 'gambar'],
      products.map((product) => {
        const kategori = categories.find((item) => {
          return item.id_kategori === product.category_id;
        });
        return [
          product.id_product,
          product.nama,
          product.harga,
          product.stok,
          product.deskripsi || '',
          kategori ? kategori.nama_kategori : '',
          product.aktif ? 'ya' : 'tidak',
          product.gambar || '',
        ];
      })
    );
    unduhTeksCsv('rispicy-produk.csv', teks);
    setPesan('Berkas CSV produk sudah diunduh.');
  }

  /* Fungsi ini membuat berkas CSV dari semua pesanan yang sudah dimuat. */
  /* Nama dan email pelanggan diambil dari peta profil yang sudah dimuat. */
  function unduhPesananCsv() {
    const teks = buatCsv(
      ['id_order', 'tanggal_order', 'nama_pelanggan', 'email_pelanggan', 'no_hp_pelanggan', 'total', 'ongkir', 'status_order', 'bukti_bayar', 'alamat_kirim', 'catatan'],
      orders.map((order) => {
        const profil = profilMap[order.user_id];
        return [
          order.id_order,
          order.tanggal_order,
          profil ? profil.nama_lengkap : '',
          profil ? profil.email : '',
          profil ? profil.no_hp : '',
          order.total,
          order.ongkir,
          order.status_order,
          order.bukti_bayar ? 'Sudah diunggah' : 'Belum diunggah',
          order.alamat_kirim || '',
          order.catatan || '',
        ];
      })
    );
    unduhTeksCsv('rispicy-pesanan.csv', teks);
    setPesan('Berkas CSV pesanan sudah diunduh.');
  }

  /* Fungsi ini membaca berkas CSV kategori yang dipilih admin. */
  /* Setiap baris yang sah ditambahkan sebagai kategori baru. */
  /* Baris dengan nama kategori kosong dilewati dan dihitung. */
  async function imporKategoriCsv(e) {
    const berkas = e.target.files && e.target.files[0] ? e.target.files[0] : null;
    e.target.value = '';
    if (!berkas) {
      return;
    }
    const teks = await berkas.text();
    const hasil = barisKeObjek(parseCsv(teks));
    if (!hasil.judul.includes('nama_kategori')) {
      setPesan('Berkas kategori tidak dapat dibaca. Kolom nama_kategori tidak ditemukan pada baris pertama berkas. Periksa kembali berkas kamu.');
      return;
    }
    let ditambahkan = 0;
    let dilewati = 0;
    for (const baris of hasil.data) {
      const nama = String(baris.nama_kategori || '').trim();
      if (!nama) {
        dilewati++;
        continue;
      }
      const simpan = await supabase.from('categories').insert({ nama_kategori: nama, deskripsi: String(baris.deskripsi || '').trim() });
      if (simpan.error) {
        dilewati++;
      } else {
        ditambahkan++;
      }
    }
    setPesan('Impor kategori selesai. ' + ditambahkan + ' kategori baru berhasil ditambahkan. ' + dilewati + ' baris dilewati karena nama kategori kosong atau data tidak dapat disimpan.');
    loadAll();
  }

  /* Fungsi ini membaca berkas CSV produk yang dipilih admin. */
  /* Kategori produk dicari berdasarkan nama pada daftar kategori yang sudah dimuat. */
  /* Baris dengan nama kategori yang tidak ditemukan dilewati dan dihitung. */
  /* Baris dengan harga atau stok yang bukan angka sah juga dilewati dan dihitung. */
  async function imporProdukCsv(e) {
    const berkas = e.target.files && e.target.files[0] ? e.target.files[0] : null;
    e.target.value = '';
    if (!berkas) {
      return;
    }
    const teks = await berkas.text();
    const hasil = barisKeObjek(parseCsv(teks));
    const kolomWajib = ['nama_produk', 'harga', 'stok'];
    const adaKolomKurang = kolomWajib.some((kolom) => {
      return !hasil.judul.includes(kolom);
    });
    if (adaKolomKurang) {
      setPesan('Berkas produk tidak dapat dibaca. Baris pertama berkas wajib memiliki kolom nama_produk, harga, dan stok. Periksa kembali berkas kamu.');
      return;
    }
    let ditambahkan = 0;
    let dilewatiNama = 0;
    let dilewatiAngka = 0;
    let dilewatiKategori = 0;
    let dilewatiSimpan = 0;
    for (const baris of hasil.data) {
      const nama = String(baris.nama_produk || '').trim();
      if (!nama) {
        dilewatiNama++;
        continue;
      }
      const harga = angkaCsv(baris.harga);
      const stok = angkaCsv(baris.stok);
      if (harga === null || stok === null) {
        dilewatiAngka++;
        continue;
      }
      const hasilKategori = cariKategori(categories, baris.nama_kategori);
      if (!hasilKategori.ketemu) {
        dilewatiKategori++;
        continue;
      }
      const simpan = await supabase.from('products').insert({
        nama: nama,
        deskripsi: String(baris.deskripsi || '').trim(),
        harga: harga,
        stok: stok,
        aktif: true,
        category_id: hasilKategori.id,
      });
      if (simpan.error) {
        dilewatiSimpan++;
      } else {
        ditambahkan++;
      }
    }
    const totalDilewati = dilewatiNama + dilewatiAngka + dilewatiKategori + dilewatiSimpan;
    let pesanHasil = 'Impor produk selesai. ' + ditambahkan + ' produk baru berhasil ditambahkan. ' + totalDilewati + ' baris dilewati.';
    const rincian = [];
    if (dilewatiNama > 0) {
      rincian.push(dilewatiNama + ' baris nama produknya kosong');
    }
    if (dilewatiAngka > 0) {
      rincian.push(dilewatiAngka + ' baris harga atau stoknya bukan angka yang sah');
    }
    if (dilewatiKategori > 0) {
      rincian.push(dilewatiKategori + ' baris nama kategorinya tidak ditemukan');
    }
    if (dilewatiSimpan > 0) {
      rincian.push(dilewatiSimpan + ' baris tidak dapat disimpan');
    }
    if (rincian.length > 0) {
      pesanHasil = pesanHasil + ' Rinciannya adalah ' + rincian.join(', lalu ') + '.';
    }
    setPesan(pesanHasil);
    loadAll();
  }

  return (
    <main className="page wide">
      <h1>Panel Admin Rispicy</h1>
      {pesan ? <p className="info-box">{pesan}</p> : null}
      <div className="chips">
        <button type="button" className={tab === 'produk' ? 'chip chip-active' : 'chip'} onClick={() => { setTab('produk'); }}>
          Produk
        </button>
        <button type="button" className={tab === 'kategori' ? 'chip chip-active' : 'chip'} onClick={() => { setTab('kategori'); }}>
          Kategori
        </button>
        <button type="button" className={tab === 'pesanan' ? 'chip chip-active' : 'chip'} onClick={() => { setTab('pesanan'); }}>
          Pesanan
        </button>
        <button type="button" className={tab === 'pembayaran' ? 'chip chip-active' : 'chip'} onClick={() => { setTab('pembayaran'); }}>
          Pembayaran
        </button>
        <button type="button" className={tab === 'data' ? 'chip chip-active' : 'chip'} onClick={() => { setTab('data'); }}>
          Data
        </button>
      </div>

      {tab === 'produk' ? (
        <section>
          <h2>{editProdukId ? 'Ubah Produk' : 'Tambah Produk'}</h2>
          <form onSubmit={simpanProduk} className="form">
            <label className="field">
              Nama produk
              <input required value={formProduk.nama} onChange={(e) => { setFormProduk({ ...formProduk, nama: e.target.value }); }} />
            </label>
            <label className="field">
              Deskripsi produk
              <textarea value={formProduk.deskripsi} onChange={(e) => { setFormProduk({ ...formProduk, deskripsi: e.target.value }); }} />
            </label>
            <label className="field">
              Harga dalam rupiah
              <input type="number" min="0" required value={formProduk.harga} onChange={(e) => { setFormProduk({ ...formProduk, harga: e.target.value }); }} />
            </label>
            <label className="field">
              Stok produk
              <input type="number" min="0" required value={formProduk.stok} onChange={(e) => { setFormProduk({ ...formProduk, stok: e.target.value }); }} />
            </label>
            <label className="field">
              Kategori produk
              <select value={formProduk.category_id} onChange={(e) => { setFormProduk({ ...formProduk, category_id: e.target.value }); }}>
                <option value="">Pilih kategori</option>
                {categories.map((kategori) => {
                  return (
                    <option key={kategori.id_kategori} value={kategori.id_kategori}>
                      {kategori.nama_kategori}
                    </option>
                  );
                })}
              </select>
            </label>
            <label className="field-inline">
              <input type="checkbox" checked={formProduk.aktif} onChange={(e) => { setFormProduk({ ...formProduk, aktif: e.target.checked }); }} />
              Produk ini aktif dan tampil di halaman pembeli.
            </label>
            <label className="field">
              Foto produk bersifat tidak wajib
              <input type="file" accept="image/*" onChange={(e) => { setFotoProduk(e.target.files && e.target.files[0] ? e.target.files[0] : null); }} />
            </label>
            <button type="submit" className="btn-main">
              Simpan Produk
            </button>
          </form>

          <h3>Daftar Semua Produk</h3>
          {products.map((product) => {
            return (
              <div key={product.id_product} className="cart-row admin-row">
                <div>
                  <strong>{product.nama}</strong>
                  <p>
                    {rp(product.harga)} dan stok {product.stok} buah.
                  </p>
                </div>
                <span>{product.aktif ? 'Aktif' : 'Nonaktif'}</span>
                <button type="button" className="btn-light" onClick={() => { editProduk(product); }}>
                  Ubah
                </button>
                <button type="button" className="btn-light" onClick={() => { toggleProduk(product); }}>
                  {product.aktif ? 'Nonaktifkan' : 'Aktifkan'}
                </button>
                <button type="button" className="btn-light" onClick={() => { hapusProduk(product); }}>
                  Hapus
                </button>
              </div>
            );
          })}
        </section>
      ) : null}

      {tab === 'kategori' ? (
        <section>
          <h2>{editKategoriId ? 'Ubah Kategori' : 'Tambah Kategori'}</h2>
          <form onSubmit={simpanKategori} className="form">
            <label className="field">
              Nama kategori
              <input required value={formKategori.nama_kategori} onChange={(e) => { setFormKategori({ ...formKategori, nama_kategori: e.target.value }); }} />
            </label>
            <label className="field">
              Deskripsi kategori
              <textarea value={formKategori.deskripsi} onChange={(e) => { setFormKategori({ ...formKategori, deskripsi: e.target.value }); }} />
            </label>
            <label className="field">
              Gambar kategori bersifat tidak wajib
              <input type="file" accept="image/*" onChange={(e) => { setFotoKategori(e.target.files && e.target.files[0] ? e.target.files[0] : null); }} />
            </label>
            <button type="submit" className="btn-main">
              Simpan Kategori
            </button>
          </form>

          <h3>Daftar Semua Kategori</h3>
          {categories.map((kategori) => {
            return (
              <div key={kategori.id_kategori} className="cart-row admin-row">
                <div>
                  <strong>{kategori.nama_kategori}</strong>
                  <p>{kategori.deskripsi}</p>
                </div>
                <span>{kategori.gambar_default || 'Belum ada gambar'}</span>
                <button type="button" className="btn-light" onClick={() => { editKategori(kategori); }}>
                  Ubah
                </button>
                <button type="button" className="btn-light" onClick={() => { hapusKategori(kategori); }}>
                  Hapus
                </button>
              </div>
            );
          })}
        </section>
      ) : null}

      {tab === 'pesanan' ? (
        <section>
          <h2>Daftar Semua Pesanan</h2>
          <div className="card-actions">
            <button type="button" className="btn-light" onClick={() => { periksaKedaluwarsa(); }}>
              Periksa Pesanan Kedaluwarsa
            </button>
            <button type="button" className="btn-light" onClick={() => { pilihSemuaBerperingatan(); }}>
              Pilih Semua Pesanan Berperingatan
            </button>
            <button
              type="button"
              className="btn-light"
              onClick={() => { hapusPesananMassal(pesananTerpilih, 'terpilih'); }}
            >
              Hapus Pesanan Terpilih ({pesananTerpilih.length})
            </button>
            <button
              type="button"
              className="btn-light"
              onClick={() => {
                hapusPesananMassal(
                  orders.filter((order) => { return order.peringatan; }).map((order) => { return order.id_order; }),
                  'berperingatan'
                );
              }}
            >
              Hapus Semua Pesanan Berperingatan
            </button>
          </div>
          <p className="order-meta">
            Centang pesanan spam pada kartu pesanannya, atau pilih semua pesanan berperingatan, lalu hapus sekaligus.
            Penghapusan bersifat permanen, jadi unduh CSV pesanan di tab Data lebih dulu bila catatannya masih diperlukan.
          </p>
          {orders.length === 0 ? <p>Belum ada pesanan yang masuk.</p> : null}
          {orders.map((order) => {
            const profil = profilMap[order.user_id];
            const tautanPelanggan = profil
              ? tautanWa(
                  profil.no_hp,
                  'Halo ' +
                    (profil.nama_lengkap || 'pelanggan Rispicy') +
                    '. Saya admin Rispicy. Saya menghubungi terkait pesanan kamu pada ' +
                    formatTanggal(order.tanggal_order) +
                    ' dengan total ' +
                    rp(order.total) +
                    '. Status pesanan saat ini adalah ' +
                    (STATUS_LABEL[order.status_order] || order.status_order) +
                    '. Terima kasih.'
                )
              : '';
            return (
              <article key={order.id_order} className="order-card">
                <div className="order-head">
                  <label className="field-inline">
                    <input
                      type="checkbox"
                      checked={pesananTerpilih.includes(order.id_order)}
                      onChange={() => { togglePilihPesanan(order.id_order); }}
                    />
                    <strong>Pesanan nomor {order.id_order}</strong>
                  </label>
                  <span className="price">{rp(order.total)}</span>
                </div>
                {order.peringatan ? <p className="warning-box">Peringatan. {order.peringatan}</p> : null}
                {order.batas_bayar_at && order.status_order === 'menunggu_konfirmasi' && !order.bukti_bayar ? (
                  <p className="order-meta">Batas pembayaran adalah {formatTanggal(order.batas_bayar_at)}.</p>
                ) : null}
                <p className="order-meta">
                  {formatTanggal(order.tanggal_order)} oleh {profil ? profil.nama_lengkap : 'pelanggan'}
                  {profil ? ' dengan email ' + profil.email : ''}.
                </p>
                <div className="order-proof">
                  {order.bukti_bayar && buktiMap[order.bukti_bayar] ? (
                    <a href={buktiMap[order.bukti_bayar]} target="_blank" rel="noreferrer" aria-label="Buka gambar bukti pembayaran pesanan ini">
                      <img src={buktiMap[order.bukti_bayar]} alt="Gambar bukti pembayaran pesanan ini" className="bukti-thumb" />
                    </a>
                  ) : null}
                  <div className="order-proof-text">
                    {order.bukti_bayar ? (
                      <p>Bukti bayar diunggah pada {formatTanggal(order.bukti_diunggah_at)}.</p>
                    ) : (
                      <p>Belum ada bukti bayar.</p>
                    )}
                    {order.bukti_bayar && !buktiMap[order.bukti_bayar] ? (
                      <p>Gambar bukti bayar belum dapat dibuka saat ini.</p>
                    ) : null}
                  </div>
                </div>
                <div className="order-actions">
                  <label className="order-status">
                    Status pesanan
                    <select
                      value={order.status_order}
                      onChange={(e) => {
                        ubahStatus(order.id_order, e.target.value);
                      }}
                    >
                      {STATUS_OPTIONS.map((status) => {
                        return (
                          <option key={status} value={status}>
                            {STATUS_LABEL[status]}
                          </option>
                        );
                      })}
                    </select>
                  </label>
                  <div className="order-buttons">
                    {tautanPelanggan ? (
                      <a
                        className="wa-small"
                        href={tautanPelanggan}
                        target="_blank"
                        rel="noreferrer"
                        aria-label="Chat pelanggan ini lewat WhatsApp"
                        title="Chat pelanggan ini lewat WhatsApp"
                      >
                        <IkonWhatsApp ukuran={20} />
                      </a>
                    ) : (
                      <span className="wa-small wa-disabled" title="Pelanggan ini belum mengisi nomor telepon." aria-hidden="true">
                        <IkonWhatsApp ukuran={20} />
                      </span>
                    )}
                    {order.bukti_bayar && buktiMap[order.bukti_bayar] ? (
                      <a className="btn-light" href={buktiMap[order.bukti_bayar]} target="_blank" rel="noreferrer">
                        Lihat bukti bayar
                      </a>
                    ) : null}
                    <a className="btn-light" href={'#/pembayaran/' + order.id_order}>
                      Lihat Pembayaran
                    </a>
                    {order.peringatan ? (
                      <button type="button" className="btn-light" onClick={() => { hapusPeringatan(order.id_order); }}>
                        Hapus Peringatan
                      </button>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      ) : null}

      {tab === 'pembayaran' ? (
        <section>
          <h2>QRIS Terkunci untuk Pemilik Proyek</h2>
          <p>
            Gambar QRIS tidak dapat diubah dari panel admin ini. Aturan ini disengaja agar tidak ada akun web yang
            dapat mengganti tujuan pembayaran toko.
          </p>
          <p>
            QRIS hanya dapat diubah oleh pemilik proyek Supabase dengan dua langkah. Langkah pertama adalah membuka
            Dashboard Supabase, masuk ke menu Storage, membuka bucket pembayaran, lalu mengunggah file dengan nama
            qris.png. Langkah kedua adalah menjalankan perintah SQL berikut di SQL Editor.
          </p>
          <pre className="sql-box">{"UPDATE pengaturan SET nilai = 'qris.png' WHERE kunci = 'qris_gambar';"}</pre>
          <p>
            Perintah itu aman dijalankan berulang kali. Jika nama file QRIS yang diunggah berbeda, ganti tulisan
            qris.png di perintah itu dengan nama file yang dipakai.
          </p>
          {qrisUrl ? (
            <div className="qris-box">
              <h3>QRIS yang Aktif Saat Ini</h3>
              <img src={qrisUrl} alt="Gambar QRIS toko yang aktif" className="qris-img" />
              <p>Gambar di atas hanya ditampilkan untuk diperiksa. Gambar ini tidak dapat diganti dari halaman ini.</p>
            </div>
          ) : (
            <p className="info-box">QRIS belum diatur oleh pemilik proyek. Halaman pembayaran pembeli akan menampilkan pesan bahwa QRIS belum tersedia.</p>
          )}
        </section>
      ) : null}

      {tab === 'data' ? (
        <section>
          <h2>Unduh dan Impor Data</h2>
          <h3>Unduh Data sebagai Berkas CSV</h3>
          <p>Data yang sudah dimuat di panel ini dapat diunduh sebagai berkas CSV untuk disimpan atau dibuka di aplikasi lembar kerja.</p>
          <div className="card-actions">
          <button type="button" className="btn-light" onClick={() => { unduhKategoriCsv(); }}>
            Unduh Kategori CSV
          </button>
          <button type="button" className="btn-light" onClick={() => { unduhProdukCsv(); }}>
            Unduh Produk CSV
          </button>
          <button type="button" className="btn-light" onClick={() => { unduhPesananCsv(); }}>
            Unduh Pesanan CSV
          </button>
          </div>

          <h3>Impor Kategori dari Berkas CSV</h3>
          <p>Judul kolom yang diharapkan pada baris pertama berkas adalah: nama_kategori, deskripsi</p>
          <label className="field">
            Pilih berkas CSV kategori
            <input type="file" accept=".csv,text/csv" onChange={imporKategoriCsv} />
          </label>

          <h3>Impor Produk dari Berkas CSV</h3>
          <p>Judul kolom yang diharapkan pada baris pertama berkas adalah: nama_produk, harga, stok, deskripsi, nama_kategori</p>
          <p>Kolom nama_kategori diisi dengan nama kategori yang sudah ada di toko ini. Baris yang nama kategorinya tidak ditemukan akan dilewati.</p>
          <label className="field">
            Pilih berkas CSV produk
            <input type="file" accept=".csv,text/csv" onChange={imporProdukCsv} />
          </label>

          <p>Impor hanya menambahkan data baru. Data yang sudah ada tidak diubah oleh impor.</p>
        </section>
      ) : null}
    </main>
  );
}
