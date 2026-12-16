import { useEffect, useRef, useState } from 'react';
import { supabase } from '../supabase';
import { rp } from '../logic/utils';
import { useAuth } from '../logic/AuthContext';
import './css/AiChat.css';

/* Komponen ini menampilkan widget obrolan AI Rispicy. */
/* Fitur ini hanya tersedia untuk pengguna yang sudah masuk, agar kuota AI tidak dihabiskan oleh bot tanpa akun. */
/* Widget mengirim pertanyaan ke Edge Function bernama rispicy-ai. */
/* Kunci API Groq tidak pernah ada di kode frontend. Kunci itu disimpan sebagai rahasia di Edge Function. */

const PESAN_AI_BELUM_AKTIF =
  'Fitur AI Rispicy belum aktif saat ini. Silakan tanya langsung ke admin toko atau coba lagi nanti setelah admin mengaktifkan fitur ini.';

const PESAN_KUOTA_HABIS =
  'Kuota AI untuk hari ini sudah habis. Silakan coba lagi besok atau tanya langsung ke admin toko.';

const PESAN_SAPAAN =
  'Halo. Saya asisten Rispicy. Kamu bisa tanya rekomendasi risoles, misalnya risoles yang pedas, yang isi keju, atau yang cocok untuk stok di rumah. Silakan tulis pertanyaan kamu.';

/* Fungsi ini menebak tingkat pedas satu produk dari nama kategori dan keterangan produk. */
function tebakPedas(product, namaKategori) {
  const teks = (product.nama + ' ' + (product.deskripsi || '') + ' ' + namaKategori).toLowerCase();
  if (teks.includes('pedas') || teks.includes('seblak') || teks.includes('cabai')) {
    return 'pedas';
  }
  return 'tidak pedas';
}

export default function AiChat() {
  const { user, loading: authLoading } = useAuth();
  const [terbuka, setTerbuka] = useState(false);
  const [pesanList, setPesanList] = useState([{ peran: 'ai', teks: PESAN_SAPAAN }]);
  const [input, setInput] = useState('');
  const [mengirim, setMengirim] = useState(false);
  const [konteksProduk, setKonteksProduk] = useState([]);
  const kotakRef = useRef(null);

  useEffect(() => {
    muatKonteks();
  }, []);

  useEffect(() => {
    /* Kotak pesan selalu digulir ke pesan paling baru. */
    if (kotakRef.current) {
      kotakRef.current.scrollTop = kotakRef.current.scrollHeight;
    }
  }, [pesanList, terbuka]);

  /* Fungsi ini mengambil produk aktif dari Supabase lalu menyusun ringkasannya untuk AI. */
  async function muatKonteks() {
    const hasilKategori = await supabase.from('categories').select('*');
    const kategoriList = hasilKategori.error ? [] : hasilKategori.data || [];
    const hasilProduk = await supabase
      .from('products')
      .select('*')
      .eq('aktif', true)
      .order('id_product', { ascending: true });
    if (hasilProduk.error) {
      setKonteksProduk([]);
      return;
    }
    const ringkas = (hasilProduk.data || []).map((product) => {
      const kategori = kategoriList.find((item) => {
        return item.id_kategori === product.category_id;
      });
      const namaKategori = kategori ? kategori.nama_kategori : 'Tanpa kategori';
      return {
        nama: product.nama,
        kategori: namaKategori,
        harga: rp(product.harga),
        stok: product.stok,
        rasa: tebakPedas(product, namaKategori),
      };
    });
    setKonteksProduk(ringkas);
  }

  /* Fungsi ini menambahkan satu pesan AI ke daftar obrolan. */
  function tambahPesanAi(teks) {
    setPesanList((lama) => {
      return [...lama, { peran: 'ai', teks: teks }];
    });
  }

  /* Fungsi ini membaca pesan ramah dari badan jawaban Edge Function saat statusnya bukan sukses. */
  async function bacaPesanDariError(error) {
    if (error && error.context && typeof error.context.json === 'function') {
      try {
        const badan = await error.context.json();
        if (badan && badan.pesan) {
          return badan.pesan;
        }
      } catch (err) {
        return '';
      }
    }
    return '';
  }

  /* Fungsi ini mengirim pertanyaan pengunjung ke Edge Function rispicy-ai. */
  async function kirimPesan(event) {
    event.preventDefault();
    const teks = input.trim();
    if (!teks || mengirim) {
      return;
    }
    const riwayatBaru = [...pesanList, { peran: 'user', teks: teks }];
    setPesanList(riwayatBaru);
    setInput('');
    setMengirim(true);

    const riwayatKirim = riwayatBaru.slice(-8).map((item) => {
      return { role: item.peran === 'user' ? 'user' : 'assistant', content: item.teks };
    });

    const hasil = await supabase.functions.invoke('rispicy-ai', {
      body: {
        messages: riwayatKirim,
        products: konteksProduk,
      },
    });

    if (hasil.error) {
      const pesanDariServer = await bacaPesanDariError(hasil.error);
      if (pesanDariServer) {
        tambahPesanAi(pesanDariServer);
      } else if (hasil.error.message && hasil.error.message.toLowerCase().includes('429')) {
        tambahPesanAi(PESAN_KUOTA_HABIS);
      } else {
        tambahPesanAi(PESAN_AI_BELUM_AKTIF);
      }
      setMengirim(false);
      return;
    }

    const data = hasil.data || {};
    if (data.pesan) {
      tambahPesanAi(data.pesan);
    } else if (data.jawaban) {
      tambahPesanAi(data.jawaban);
    } else {
      tambahPesanAi(PESAN_AI_BELUM_AKTIF);
    }
    setMengirim(false);
  }

  if (authLoading) {
    return null;
  }

  if (!user) {
    return (
      <a className="ai-fab" href="#/login">
        Masuk untuk Tanya AI
      </a>
    );
  }

  if (!terbuka) {
    return (
      <button
        type="button"
        className="ai-fab"
        onClick={() => {
          setTerbuka(true);
        }}
      >
        Tanya AI Rispicy
      </button>
    );
  }

  return (
    <div>
      <button
        type="button"
        className="ai-fab"
        onClick={() => {
          setTerbuka(false);
        }}
      >
        Tutup Obrolan
      </button>
      <section className="ai-panel" aria-label="Obrolan AI Rispicy">
        <div className="ai-panel-head">
          <div>
            <strong>Asisten Rispicy</strong>
            <p>Asisten ini menjawab pertanyaan tentang menu dan cara memesan.</p>
          </div>
          <button
            type="button"
            className="ai-close"
            aria-label="Tutup obrolan"
            onClick={() => {
              setTerbuka(false);
            }}
          >
            ×
          </button>
        </div>
        <div className="ai-messages" ref={kotakRef}>
          {pesanList.map((item, indeks) => {
            return (
              <div key={indeks} className={item.peran === 'user' ? 'ai-msg ai-msg-user' : 'ai-msg ai-msg-ai'}>
                {item.teks}
              </div>
            );
          })}
          {mengirim ? <div className="ai-msg ai-msg-ai">Asisten sedang menulis jawaban. Mohon tunggu sebentar.</div> : null}
        </div>
        <form className="ai-form" onSubmit={kirimPesan}>
          <input
            className="ai-input"
            type="text"
            value={input}
            placeholder="Contoh: risoles apa yang paling pedas?"
            onChange={(event) => {
              setInput(event.target.value);
            }}
          />
          <button type="submit" className="ai-send" disabled={mengirim}>
            Kirim
          </button>
        </form>
      </section>
    </div>
  );
}
