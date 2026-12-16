import { useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { rp, productImage, addToCart } from '../logic/utils';
import LoadingSpinner from '../components/LoadingSpinner';

/* Halaman ini menampilkan halaman utama toko. */
/* Chip kategori dibaca dari tabel categories. Daftar produk dibaca dari tabel products. */
export default function Home() {
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [activeCat, setActiveCat] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pesan, setPesan] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  /* Fungsi ini mengambil kategori dan produk aktif dari database. */
  async function loadData() {
    setLoading(true);
    const hasilKategori = await supabase.from('categories').select('*').order('id_kategori', { ascending: true });
    if (!hasilKategori.error) {
      setCategories(hasilKategori.data || []);
    }
    const hasilProduk = await supabase
      .from('products')
      .select('*')
      .eq('aktif', true)
      .order('id_product', { ascending: true });
    if (hasilProduk.error) {
      setPesan('Data produk belum dapat dimuat. Periksa koneksi Supabase kamu.');
    } else {
      setProducts(hasilProduk.data || []);
    }
    setLoading(false);
  }

  /* Chip kategori hanya menampilkan kategori yang memiliki produk aktif. */
  /* Kategori lama yang produknya sudah dinonaktifkan tidak tampil sebagai chip kosong. */
  const kategoriTampil = categories.filter((kategori) => {
    return products.some((product) => {
      return product.category_id === kategori.id_kategori;
    });
  });

  /* Fungsi ini memfilter produk berdasarkan kategori yang dipilih. */
  const tampil = products.filter((product) => {
    if (activeCat === null) {
      return true;
    }
    return product.category_id === activeCat;
  });

  /* Fungsi ini menambahkan produk ke keranjang dari kartu produk. */
  function handleAdd(product) {
    addToCart(product, 1);
    window.dispatchEvent(new Event('rispicy-cart-change'));
    setPesan(product.nama + ' sudah ditambahkan ke troli.');
  }

  if (loading) {
    return <LoadingSpinner teks="Sedang memuat daftar risoles. Mohon tunggu sebentar." />;
  }

  return (
    <main className="page">
      <section className="hero">
        <h1>Risol dan Dimsum Enak Buatan Rumahan</h1>
        <p>Rispicy menjual risol hangat dan dimsum dengan banyak pilihan isian. Semua menu dibuat segar setiap hari di dapur kami.</p>
        <a className="hero-button" href="#menu">
          Lihat Menu
        </a>
      </section>

      {pesan ? <p className="info-box">{pesan}</p> : null}

      <section id="menu">
        <h2>Pilih Kategori</h2>
        <div className="chips">
          <button
            type="button"
            className={activeCat === null ? 'chip chip-active' : 'chip'}
            onClick={() => {
              setActiveCat(null);
            }}
          >
            Semua
          </button>
          {kategoriTampil.map((kategori) => {
            return (
              <button
                key={kategori.id_kategori}
                type="button"
                className={activeCat === kategori.id_kategori ? 'chip chip-active' : 'chip'}
                onClick={() => {
                  setActiveCat(kategori.id_kategori);
                }}
              >
                {kategori.nama_kategori}
              </button>
            );
          })}
        </div>

        {tampil.length === 0 ? <p>Belum ada produk pada kategori ini.</p> : null}

        <div className="grid">
          {tampil.map((product) => {
            const habis = product.stok <= 0;
            return (
              <article key={product.id_product} className="card">
                <a href={'#/item/' + product.id_product}>
                  <img src={productImage(product, categories)} alt={product.nama} className="card-img" />
                </a>
                <h3>{product.nama}</h3>
                <p className="card-desc">{product.deskripsi}</p>
                <p className="price">{rp(product.harga)}</p>
                <p className="stock">Stok tersedia {product.stok} buah.</p>
                {habis ? <p className="badge-habis">Stok habis</p> : null}
                <div className="card-actions">
                  <a className="btn-light" href={'#/item/' + product.id_product}>
                    Detail
                  </a>
                  <button
                    type="button"
                    className="btn-main"
                    disabled={habis}
                    onClick={() => {
                      handleAdd(product);
                    }}
                  >
                    {habis ? 'Habis' : 'Tambah ke Troli'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
}
