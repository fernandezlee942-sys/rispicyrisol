import { useEffect, useRef } from 'react';

/* Komponen ini menampilkan kotak captcha Cloudflare Turnstile. */
/* Kunci situs dibaca dari file env frontend dengan nama VITE_TURNSTILE_SITE_KEY. */
/* Kunci situs bersifat publik dan memang boleh tampil di halaman web. */
/* Kunci rahasia Turnstile tidak pernah ada di frontend. Kunci itu diatur di Supabase Dashboard. */
export const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || '';

export default function Turnstile({ onToken, resetKey }) {
  const kotakRef = useRef(null);
  const widgetRef = useRef(null);
  const tokenRef = useRef(onToken);

  tokenRef.current = onToken;

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) {
      return;
    }

    /* Fungsi ini menggambar widget Turnstile setelah pustakanya siap. */
    function gambarWidget() {
      if (window.turnstile && kotakRef.current && widgetRef.current === null) {
        widgetRef.current = window.turnstile.render(kotakRef.current, {
          sitekey: TURNSTILE_SITE_KEY,
          callback: (token) => {
            tokenRef.current(token);
          },
          'expired-callback': () => {
            tokenRef.current('');
          },
          'error-callback': () => {
            tokenRef.current('');
          },
        });
      }
    }

    if (window.turnstile) {
      gambarWidget();
      return;
    }
    const skrip = document.createElement('script');
    skrip.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
    skrip.async = true;
    skrip.defer = true;
    skrip.onload = gambarWidget;
    document.head.appendChild(skrip);
  }, []);

  /* Efek ini mengulang captcha setelah token sebelumnya terpakai oleh percobaan yang gagal. */
  /* Token captcha hanya berlaku satu kali, jadi widget harus digambar ulang untuk percobaan berikutnya. */
  useEffect(() => {
    if (resetKey && window.turnstile && widgetRef.current !== null) {
      window.turnstile.reset(widgetRef.current);
      tokenRef.current('');
    }
  }, [resetKey]);

  if (!TURNSTILE_SITE_KEY) {
    return (
      <p className="info-box">
        Captcha belum diatur di web ini. Formulir tetap dapat dipakai untuk pengujian. Pemilik toko perlu mengatur captcha sebelum toko dibuka untuk umum.
      </p>
    );
  }

  return <div ref={kotakRef} className="turnstile-box"></div>;
}
