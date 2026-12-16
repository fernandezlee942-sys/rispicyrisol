import './css/LoadingSpinner.css';

/* Komponen ini menampilkan penanda loading yang sederhana. */
/* Komponen ini tampil selama halaman mengambil daftar data. */
export default function LoadingSpinner({ teks }) {
  return (
    <div className="loading-wrap">
      <div className="loading-spinner" />
      <p>{teks || 'Sedang memuat data. Mohon tunggu sebentar.'}</p>
    </div>
  );
}
