import { useEffect, useState } from 'react';
import { loadCart, avatarUrl } from '../logic/utils';
import { supabase } from '../supabase';
import { useAuth } from '../logic/AuthContext';
import './css/Header.css';

/* Komponen ini menampilkan kepala halaman dan menu utama. */
/* Menu admin hanya tampil untuk pengguna dengan hak akses admin. */
/* Foto profil tampil di menu jika pengguna sudah masuk dan sudah mengunggah foto. */
export default function Header({ route }) {
  const { user, profile, isAdmin } = useAuth();
  const [cartCount, setCartCount] = useState(0);
  const [versiFoto, setVersiFoto] = useState(0);
  const [fotoGagal, setFotoGagal] = useState(false);
  const [tema, setTema] = useState(document.documentElement.dataset.theme || 'light');

  /* Fungsi ini menyegarkan tampilan jumlah keranjang. */
  function refresh() {
    const cart = loadCart();
    let total = 0;
    cart.forEach((item) => {
      total = total + item.qty;
    });
    setCartCount(total);
  }

  /* Fungsi ini menyegarkan foto profil setelah pengguna mengganti fotonya. */
  function refreshFoto() {
    setFotoGagal(false);
    setVersiFoto(Date.now());
  }

  useEffect(() => {
    refresh();
    window.addEventListener('hashchange', refresh);
    window.addEventListener('rispicy-cart-change', refresh);
    window.addEventListener('rispicy-avatar-change', refreshFoto);
    return () => {
      window.removeEventListener('hashchange', refresh);
      window.removeEventListener('rispicy-cart-change', refresh);
      window.removeEventListener('rispicy-avatar-change', refreshFoto);
    };
  }, [route]);

  /* Fungsi ini mengganti mode terang/gelap dan menyimpannya di browser. */
  function toggleTema() {
    const temaBaru = tema === 'dark' ? 'light' : 'dark';
    setTema(temaBaru);
    document.documentElement.dataset.theme = temaBaru;
    localStorage.setItem('rispicy-theme', temaBaru);
  }

  /* Fungsi ini mengeluarkan pengguna lewat Supabase Auth dan kembali ke halaman utama. */
  async function handleLogout() {
    await supabase.auth.signOut();
    window.location.hash = '#/';
  }

  return (
    <header className="site-header">
      <a className="brand" href="#/">
        Rispicy<span className="brand-dot">.</span>
      </a>
      <nav className="main-nav">
        <a href="#/">Beranda</a>
        <a href="#/troli">Troli ({cartCount})</a>
        {user ? (
          <a href="#/akun" className="nav-account">
            {!fotoGagal ? (
              <img
                src={avatarUrl(user.id, versiFoto)}
                alt="Foto profil pengguna"
                className="nav-avatar"
                onError={() => {
                  setFotoGagal(true);
                }}
              />
            ) : (
              <span className="nav-avatar-fallback">{profile && profile.nama_lengkap ? profile.nama_lengkap.charAt(0).toUpperCase() : '?'}</span>
            )}
            Akun Saya
          </a>
        ) : null}
        {isAdmin ? <a href="#/admin">Admin</a> : null}
        <button
          type="button"
          className="theme-toggle"
          onClick={toggleTema}
          aria-pressed={tema === 'dark'}
          aria-label={tema === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
        >
          {tema === 'dark' ? '☀️ Terang' : '🌙 Gelap'}
        </button>
        {user ? (
          <button type="button" className="nav-button" onClick={handleLogout}>
            Keluar
          </button>
        ) : (
          <a href="#/login">Masuk</a>
        )}
      </nav>
    </header>
  );
}
