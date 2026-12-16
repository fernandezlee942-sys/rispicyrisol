import { createClient } from '@supabase/supabase-js';

/* File ini adalah satu satunya koneksi Supabase di proyek Rispicy. */
/* Semua halaman mengambil koneksi dari file ini. */
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

/* Peringatan tampil di konsol jika file env belum diisi. */
if (!supabaseUrl || !supabaseKey) {
  console.warn('File .env belum lengkap. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY terlebih dahulu.');
}

export const supabase = createClient(supabaseUrl || '', supabaseKey || '');
