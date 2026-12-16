import { useEffect, useState } from 'react';
import Header from './components/Header';
import Home from './pages/Home';
import Item from './pages/Item';
import Troli from './pages/Troli';
import Pembayaran from './pages/Pembayaran';
import Account from './pages/Account';
import Login from './pages/Login';
import Register from './pages/Register';
import Admin from './pages/Admin';
import AiChat from './components/AiChat';
import TombolWhatsAppToko from './components/WhatsApp';
import { AuthProvider } from './logic/AuthContext';

/* Komponen ini mengatur halaman yang tampil berdasarkan alamat hash. */
/* Cara ini dipilih agar proyek tidak membutuhkan pustaka router tambahan. */
function parseRoute(hash) {
  const bersih = (hash || '#/').replace(/^#/, '');
  const bagian = bersih.split('/').filter((potong) => {
    return potong.length > 0;
  });
  if (bagian.length === 0) {
    return { nama: 'home' };
  }
  if (bagian[0] === 'item' && bagian[1]) {
    return { nama: 'item', id: Number(bagian[1]) };
  }
  if (bagian[0] === 'pembayaran' && bagian[1]) {
    return { nama: 'pembayaran', id: Number(bagian[1]) };
  }
  return { nama: bagian[0] };
}

function Shell() {
  const [route, setRoute] = useState(parseRoute(window.location.hash));

  useEffect(() => {
    /* Fungsi ini memperbarui halaman saat alamat hash berubah. */
    function onChange() {
      setRoute(parseRoute(window.location.hash));
      window.scrollTo(0, 0);
    }
    window.addEventListener('hashchange', onChange);
    return () => {
      window.removeEventListener('hashchange', onChange);
    };
  }, []);

  let halaman = <Home />;
  if (route.nama === 'item') {
    halaman = <Item id={route.id} />;
  }
  if (route.nama === 'troli') {
    halaman = <Troli />;
  }
  if (route.nama === 'pembayaran') {
    halaman = <Pembayaran orderId={route.id} />;
  }
  if (route.nama === 'akun') {
    halaman = <Account />;
  }
  if (route.nama === 'login') {
    halaman = <Login />;
  }
  if (route.nama === 'daftar') {
    halaman = <Register />;
  }
  if (route.nama === 'admin') {
    halaman = <Admin />;
  }

  return (
    <div>
      <Header route={route.nama} />
      {halaman}
      <footer className="site-footer">
        <p>Rispicy menjual risoles buatan rumahan yang dibuat segar setiap hari.</p>
        <p>Silakan hubungi admin toko jika kamu membutuhkan bantuan untuk pesanan kamu.</p>
      </footer>
      <TombolWhatsAppToko />
      <AiChat />
    </div>
  );
}

/* Komponen utama membungkus seluruh aplikasi dengan penyedia data akun Supabase Auth. */
export default function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  );
}
