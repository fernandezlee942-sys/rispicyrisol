import { useState } from 'react';
import { supabase } from '../supabase';
import Turnstile, { TURNSTILE_SITE_KEY } from '../components/Turnstile';
import { pesanErrorAuth } from '../logic/utils';

/* Halaman ini menampilkan formulir masuk. */
/* Pemeriksaan email dan kata sandi dilakukan oleh Supabase Auth. */
/* Setelah masuk, pengguna menerima token JWT sendiri dari Supabase Auth. */
export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaReset, setCaptchaReset] = useState(0);
  const [pesan, setPesan] = useState('');
  const [sedangProses, setSedangProses] = useState(false);

  /* Fungsi ini mengirim email dan kata sandi ke Supabase Auth. */
  async function handleSubmit(e) {
    e.preventDefault();
    if (TURNSTILE_SITE_KEY && !captchaToken) {
      setPesan('Silakan selesaikan captcha terlebih dahulu sebelum masuk.');
      return;
    }
    setSedangProses(true);
    setPesan('');
    const pilihan = {};
    if (captchaToken) {
      pilihan.captchaToken = captchaToken;
    }
    const hasil = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password: password,
      options: pilihan,
    });
    setSedangProses(false);
    if (hasil.error) {
      setPesan(pesanErrorAuth(hasil.error, 'Proses masuk'));
      setCaptchaToken('');
      setCaptchaReset(captchaReset + 1);
      return;
    }
    window.location.hash = '#/akun';
  }

  return (
    <main className="page narrow">
      <h1>Masuk ke Rispicy</h1>
      {pesan ? <p className="info-box">{pesan}</p> : null}
      <form onSubmit={handleSubmit} className="form">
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
            placeholder="Tulis kata sandi kamu di sini."
          />
        </label>
        <Turnstile onToken={setCaptchaToken} resetKey={captchaReset} />
        <button type="submit" className="btn-main" disabled={sedangProses}>
          {sedangProses ? 'Sedang memeriksa akun kamu.' : 'Masuk'}
        </button>
      </form>
      <p>
        Belum punya akun? <a href="#/daftar">Daftar di sini</a>.
      </p>
    </main>
  );
}
