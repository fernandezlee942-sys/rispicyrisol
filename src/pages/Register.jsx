import { useState } from 'react';
import { supabase } from '../supabase';
import Turnstile, { TURNSTILE_SITE_KEY } from '../components/Turnstile';
import { pesanErrorAuth } from '../logic/utils';

/* Halaman ini menampilkan formulir pendaftaran pelanggan baru. */
/* Akun dibuat oleh Supabase Auth. Baris profil dibuat otomatis oleh trigger di database. */
/* Hak akses akun baru selalu pelanggan. Hak akses tidak dapat dipilih dari halaman ini. */
export default function Register() {
  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [noHp, setNoHp] = useState('');
  const [alamat, setAlamat] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaReset, setCaptchaReset] = useState(0);
  const [pesan, setPesan] = useState('');
  const [berhasil, setBerhasil] = useState(false);
  const [sedangProses, setSedangProses] = useState(false);

  /* Fungsi ini mendaftarkan akun baru ke Supabase Auth. */
  /* Nama, nomor telepon, dan alamat dikirim sebagai data tambahan akun. */
  /* Trigger database menyalin data itu ke tabel profiles. */
  async function handleSubmit(e) {
    e.preventDefault();
    if (password.length < 6) {
      setPesan('Kata sandi terlalu pendek. Kata sandi harus terdiri dari minimal 6 karakter.');
      return;
    }
    if (TURNSTILE_SITE_KEY && !captchaToken) {
      setPesan('Silakan selesaikan captcha terlebih dahulu sebelum mendaftar.');
      return;
    }
    setSedangProses(true);
    setPesan('');
    const pilihan = {
      data: {
        nama_lengkap: nama.trim(),
        no_hp: noHp.trim(),
        alamat: alamat.trim(),
      },
    };
    if (captchaToken) {
      pilihan.captchaToken = captchaToken;
    }
    const hasil = await supabase.auth.signUp({
      email: email.trim(),
      password: password,
      options: pilihan,
    });
    setSedangProses(false);
    if (hasil.error) {
      setPesan(pesanErrorAuth(hasil.error, 'Pendaftaran'));
      setCaptchaToken('');
      setCaptchaReset(captchaReset + 1);
      return;
    }
    setBerhasil(true);
    if (hasil.data && hasil.data.session) {
      window.location.hash = '#/akun';
    }
  }

  if (berhasil) {
    return (
      <main className="page narrow">
        <h1>Pendaftaran Berhasil</h1>
        <p className="info-box">
          Akun kamu sudah dibuat. Jika halaman masuk belum terbuka, silakan periksa kotak masuk email kamu untuk
          mengonfirmasi alamat email, lalu masuk lewat halaman masuk.
        </p>
        <a className="btn-main link-btn" href="#/login">
          Ke Halaman Masuk
        </a>
      </main>
    );
  }

  return (
    <main className="page narrow">
      <h1>Daftar Akun Rispicy</h1>
      {pesan ? <p className="info-box">{pesan}</p> : null}
      <form onSubmit={handleSubmit} className="form">
        <label className="field">
          Nama lengkap
          <input
            required
            value={nama}
            onChange={(e) => {
              setNama(e.target.value);
            }}
            placeholder="Tulis nama lengkap kamu di sini."
          />
        </label>
        <label className="field">
          Email
          <input
            type="email"
            required
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
            }}
            placeholder="Tulis email kamu di sini."
          />
        </label>
        <label className="field">
          Kata sandi
          <input
            type="password"
            required
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
            }}
            placeholder="Buat kata sandi untuk akun kamu."
          />
        </label>
        <label className="field">
          Nomor telepon
          <input
            value={noHp}
            onChange={(e) => {
              setNoHp(e.target.value);
            }}
            placeholder="Tulis nomor telepon kamu di sini."
          />
        </label>
        <label className="field">
          Alamat
          <textarea
            value={alamat}
            onChange={(e) => {
              setAlamat(e.target.value);
            }}
            placeholder="Tulis alamat lengkap kamu di sini."
          />
        </label>
        <Turnstile onToken={setCaptchaToken} resetKey={captchaReset} />
        <button type="submit" className="btn-main" disabled={sedangProses}>
          {sedangProses ? 'Sedang membuat akun kamu.' : 'Daftar'}
        </button>
      </form>
      <p>
        Sudah punya akun? <a href="#/login">Masuk di sini</a>.
      </p>
    </main>
  );
}
