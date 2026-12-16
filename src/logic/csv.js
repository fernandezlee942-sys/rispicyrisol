/* Berkas ini berisi fungsi bantu untuk membuat dan membaca teks CSV. */
/* Fungsi di berkas ini tidak bergantung pada peramban atau Supabase agar isinya mudah diperiksa. */

/* Fungsi ini meloloskan satu nilai agar aman ditulis di dalam sel CSV. */
/* Nilai yang mengandung koma, tanda kutip, atau baris baru dibungkus tanda kutip ganda. */
/* Tanda kutip di dalam nilai digandakan mengikuti aturan CSV. */
export function csvEscape(nilai) {
  const teks = nilai === null || nilai === undefined ? '' : String(nilai);
  if (/[",\n\r]/.test(teks)) {
    return '"' + teks.replace(/"/g, '""') + '"';
  }
  return teks;
}

/* Fungsi ini menyusun teks CSV dari judul kolom dan daftar baris data. */
/* Setiap baris data adalah daftar nilai yang urutannya mengikuti judul kolom. */
/* Tanda BOM ditambahkan di awal agar berkas terbaca benar di aplikasi lembar kerja. */
export function buatCsv(judul, barisBaris) {
  const barisTeks = [judul.map(csvEscape).join(',')];
  (barisBaris || []).forEach((baris) => {
    barisTeks.push(baris.map(csvEscape).join(','));
  });
  return '\uFEFF' + barisTeks.join('\r\n') + '\r\n';
}

/* Fungsi ini membaca teks CSV menjadi daftar baris. */
/* Setiap baris adalah daftar teks sel. */
/* Sel yang dibungkus tanda kutip dapat berisi koma dan baris baru. */
export function parseCsv(teks) {
  const bersih = String(teks || '').replace(/^\uFEFF/, '');
  const hasil = [];
  let baris = [];
  let sel = '';
  let dalamKutip = false;
  for (let i = 0; i < bersih.length; i++) {
    const c = bersih[i];
    if (dalamKutip) {
      if (c === '"') {
        if (bersih[i + 1] === '"') {
          sel += '"';
          i++;
        } else {
          dalamKutip = false;
        }
      } else {
        sel += c;
      }
    } else if (c === '"') {
      dalamKutip = true;
    } else if (c === ',') {
      baris.push(sel);
      sel = '';
    } else if (c === '\n') {
      baris.push(sel);
      sel = '';
      hasil.push(baris);
      baris = [];
    } else if (c !== '\r') {
      sel += c;
    }
  }
  if (sel !== '' || baris.length > 0) {
    baris.push(sel);
    hasil.push(baris);
  }
  return hasil;
}

/* Fungsi ini mengubah hasil parseCsv menjadi daftar objek berdasarkan baris judul. */
/* Nama kolom dinormalisasi menjadi huruf kecil dan tanpa spasi di tepi. */
/* Baris yang seluruh selnya kosong dilewati. */
export function barisKeObjek(barisBaris) {
  if (!barisBaris || barisBaris.length === 0) {
    return { judul: [], data: [] };
  }
  const judul = barisBaris[0].map((nama) => {
    return String(nama || '').trim().toLowerCase();
  });
  const data = [];
  for (let i = 1; i < barisBaris.length; i++) {
    const sel = barisBaris[i];
    const kosong = sel.every((isi) => {
      return String(isi || '').trim() === '';
    });
    if (kosong) {
      continue;
    }
    const objek = {};
    judul.forEach((nama, idx) => {
      if (nama) {
        objek[nama] = sel[idx] !== undefined ? sel[idx] : '';
      }
    });
    data.push(objek);
  }
  return { judul, data };
}

/* Fungsi ini membaca teks angka dari satu sel CSV. */
/* Hasilnya adalah bilangan bulat nol atau positif. */
/* Hasilnya null bila teks kosong atau bukan angka yang sah. */
/* Teks wajib berupa deretan digit saja tanpa titik dan tanpa koma. */
/* Aturan ini mencegah tulisan ribuan seperti 15.000 terbaca sebagai angka 15. */
export function angkaCsv(teks) {
  const bersih = String(teks || '').trim();
  if (!/^\d+$/.test(bersih)) {
    return null;
  }
  const angka = Number(bersih);
  if (!Number.isFinite(angka)) {
    return null;
  }
  return angka;
}

/* Fungsi ini mencari kategori berdasarkan nama pada daftar kategori yang sudah dimuat. */
/* Nama dibandingkan tanpa membedakan huruf besar dan kecil. */
/* Hasil ketemu bernilai true dan id bernilai null bila nama kategori kosong. */
/* Hasil ketemu bernilai false bila nama terisi tetapi tidak ada kategori yang cocok. */
export function cariKategori(daftarKategori, namaKategori) {
  const target = String(namaKategori || '').trim().toLowerCase();
  if (!target) {
    return { ketemu: true, id: null };
  }
  const cocok = (daftarKategori || []).find((kategori) => {
    return String(kategori.nama_kategori || '').trim().toLowerCase() === target;
  });
  if (!cocok) {
    return { ketemu: false, id: null };
  }
  return { ketemu: true, id: cocok.id_kategori };
}
