import { useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { rp, productImage, addToCart } from '../logic/utils';
import LoadingSpinner from '../components/LoadingSpinner';

/* Halaman ini menampilkan detail satu produk. */
/* Produk yang tidak aktif dianggap tidak ditemukan. */
export default function Item({ id }) {
  const [product, setProduct] = useState(null);
  const [categories, setCategories] = useState([]);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);
  const [tidakAda, setTidakAda] = useState(false);
  const [pesan, setPesan] = useState('');

  useEffect(() => {
    loadData();
  }, [id]);

  /* Fungsi ini mengambil detail produk berdasarkan nomor identitasnya. */
  async function loadData() {
    setLoading(true);
    const hasilKategori = await supabase.from('categories').select('*');
    if (!hasilKategori.error) {
      setCategories(hasilKategori.data || []);
    }
    const hasil = await supabase.from('products').select('*').eq('id_product', id).single();
    if (hasil.error || !hasil.data || hasil.data.aktif !== true) {
      setTidakAda(true);
    } else {
      setProduct(hasil.data);
    }
    setLoading(false);
  }

  if (loading) {
    return <LoadingSpinner />;
  }

  if (tidakAda) {
    return (
      <main className="page">
        <h1>Produk tidak ditemukan</h1>
        <p>Produk yang kamu cari tidak tersedia saat ini.</p>
        <a className="btn-main link-btn" href="#/">
          Kembali ke Beranda
        </a>
      </main>
    );
  }

  const habis = product.stok <= 0;

  /* Fungsi ini menambahkan produk ke keranjang sesuai jumlah yang dipilih. */
  function handleAdd() {
    let jumlah = qty;
    if (jumlah < 1) {
      jumlah = 1;
    }
    if (jumlah > product.stok) {
      jumlah = product.stok;
    }
    addToCart(product, jumlah);
    window.dispatchEvent(new Event('rispicy-cart-change'));
    setPesan(product.nama + ' sebanyak ' + jumlah + ' buah sudah ditambahkan ke troli.');
  }

  return (
    <main className="page">
      <div className="detail-wrap">
        <img src={productImage(product, categories)} alt={product.nama} className="detail-img" />
        <div>
          <h1>{product.nama}</h1>
          <p>{product.deskripsi}</p>
          <p className="price big">{rp(product.harga)}</p>
          <p>Stok tersedia {product.stok} buah.</p>
          {habis ? <p className="badge-habis">Stok habis</p> : null}
          {pesan ? <p className="info-box">{pesan}</p> : null}
          <label className="field">
            Jumlah
            <input
              type="number"
              min="1"
              max={product.stok}
              value={qty}
              onChange={(e) => {
                setQty(Number(e.target.value));
              }}
            />
          </label>
          <div className="card-actions">
            <button type="button" className="btn-main" disabled={habis} onClick={handleAdd}>
              {habis ? 'Habis' : 'Tambah ke Troli'}
            </button>
            <a className="btn-light" href="#/troli">
              Lihat Troli
            </a>
          </div>
        </div>
      </div>
    </main>
  );
}
