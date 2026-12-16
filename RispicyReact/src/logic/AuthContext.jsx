import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { supabase } from '../supabase';

/* Konteks ini membagikan data akun yang sedang masuk ke semua halaman. */
/* Sesi berasal dari Supabase Auth. Setiap pengguna memiliki token JWT sendiri. */
/* Profil dibaca dari tabel profiles berdasarkan nomor identitas akun. */
const AuthContext = createContext(null);

/* Komponen ini membungkus aplikasi dan menjaga data sesi serta profil tetap segar. */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const userIdRef = useRef(null);

  /* Fungsi ini membaca baris profil milik akun yang sedang masuk. */
  async function loadProfile(akun) {
    if (!akun) {
      setProfile(null);
      return;
    }
    const hasil = await supabase.from('profiles').select('*').eq('id', akun.id).single();
    if (hasil.error) {
      setProfile(null);
      return;
    }
    setProfile(hasil.data);
  }

  useEffect(() => {
    /* Fungsi ini menangani setiap perubahan keadaan masuk dan keluar. */
    async function tanganiSesi(session) {
      const akun = session && session.user ? session.user : null;
      const idBaru = akun ? akun.id : null;
      if (idBaru !== userIdRef.current) {
        userIdRef.current = idBaru;
        setUser(akun);
        await loadProfile(akun);
      }
      setLoading(false);
    }

    supabase.auth.getSession().then((hasil) => {
      tanganiSesi(hasil.data.session);
    });

    const langganan = supabase.auth.onAuthStateChange((_event, session) => {
      tanganiSesi(session);
    });

    return () => {
      langganan.data.subscription.unsubscribe();
    };
  }, []);

  const nilai = {
    user: user,
    profile: profile,
    loading: loading,
    isAdmin: Boolean(profile && profile.user_privilege === 'admin'),
    segarkanProfil: () => {
      return loadProfile(user);
    },
  };

  return <AuthContext.Provider value={nilai}>{children}</AuthContext.Provider>;
}

/* Fungsi ini memudahkan halaman membaca data akun dari konteks. */
export function useAuth() {
  return useContext(AuthContext);
}
