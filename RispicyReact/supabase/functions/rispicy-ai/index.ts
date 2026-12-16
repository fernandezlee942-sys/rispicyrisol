import { createClient } from "jsr:@supabase/supabase-js@2";

// Edge Function rispicy-ai untuk fitur obrolan AI Rispicy.
// Fungsi ini berjalan di server Supabase. Fungsi ini bukan bagian dari kode frontend.
// Kunci API Groq dibaca dari rahasia fungsi dengan nama GROQ_API_KEY.
// Kunci itu diatur di Supabase Dashboard pada menu Edge Functions bagian Secrets.
// Kunci itu tidak pernah dikirim dari frontend dan tidak pernah ditulis di file env frontend.

// Id model Groq yang dipakai tertulis satu kali di baris ini.
// Ganti nilai konstanta ini jika kamu ingin memakai model Groq gratis yang lain.
const GROQ_MODEL = "openai/gpt-oss-20b";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

// Batas jumlah token untuk satu jawaban agar jawaban tetap singkat dan kuota hemat.
const MAX_TOKENS = 350;

// Batas lunak pemakaian per alamat IP yang disimpan di ingatan fungsi.
// Ingatan ini hilang saat fungsi dimulai ulang. Batas ini hanya untuk menahan pemakaian yang berlebihan.
const BATAS_PER_MENIT = 5;
const BATAS_PER_JAM = 60;

const catatanIp = new Map<string, number[]>();

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// Fungsi ini membuat jawaban JSON dengan header yang selalu sama.
function jawabJson(status: number, isi: Record<string, unknown>): Response {
  return new Response(JSON.stringify(isi), {
    status: status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

// Fungsi ini memeriksa batas lunak pemakaian berdasarkan alamat IP pemanggil.
// Fungsi mengembalikan true jika pemanggil masih boleh memakai fitur AI.
function masihBoleh(ip: string): boolean {
  const sekarang = Date.now();
  const satuJamLalu = sekarang - 60 * 60 * 1000;
  const lama = catatanIp.get(ip) || [];
  const bersih = lama.filter((waktu) => waktu > satuJamLalu);
  const satuMenitLalu = sekarang - 60 * 1000;
  const dalamSatuMenit = bersih.filter((waktu) => waktu > satuMenitLalu);
  if (dalamSatuMenit.length >= BATAS_PER_MENIT) {
    return false;
  }
  if (bersih.length >= BATAS_PER_JAM) {
    return false;
  }
  bersih.push(sekarang);
  catatanIp.set(ip, bersih);
  return true;
}

// Fungsi ini membersihkan daftar pesan dari frontend agar bentuknya aman dan ukurannya terbatas.
function bersihkanPesan(mentah: unknown): { role: string; content: string }[] {
  if (!Array.isArray(mentah)) {
    return [];
  }
  const hasil: { role: string; content: string }[] = [];
  for (const item of mentah.slice(-8)) {
    if (item && typeof item === "object") {
      const rekam = item as Record<string, unknown>;
      const role = rekam.role === "assistant" ? "assistant" : "user";
      const content = typeof rekam.content === "string" ? rekam.content.slice(0, 500) : "";
      if (content) {
        hasil.push({ role: role, content: content });
      }
    }
  }
  return hasil;
}

// Fungsi ini menyusun ringkasan daftar produk menjadi teks konteks untuk AI.
function susunKonteksProduk(mentah: unknown): string {
  if (!Array.isArray(mentah)) {
    return "Daftar produk belum tersedia.";
  }
  const baris: string[] = [];
  for (const item of mentah.slice(0, 50)) {
    if (item && typeof item === "object") {
      const rekam = item as Record<string, unknown>;
      const nama = typeof rekam.nama === "string" ? rekam.nama.slice(0, 80) : "";
      if (!nama) {
        continue;
      }
      const kategori = typeof rekam.kategori === "string" ? rekam.kategori.slice(0, 60) : "";
      const harga = typeof rekam.harga === "string" ? rekam.harga.slice(0, 30) : "";
      const stok = typeof rekam.stok === "number" ? String(rekam.stok) : "0";
      const rasa = rekam.rasa === "pedas" ? "pedas" : "tidak pedas";
      baris.push(
        "Nama " + nama + ". Kategori " + kategori + ". Harga " + harga + ". Stok " + stok + " buah. Rasa " + rasa + ".",
      );
    }
  }
  if (baris.length === 0) {
    return "Daftar produk belum tersedia.";
  }
  return baris.join("\n");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }
  if (req.method !== "POST") {
    return jawabJson(405, {
      pesan: "Permintaan ke fitur AI harus memakai metode POST.",
    });
  }

  // Pemanggil wajib masuk dengan akun Rispicy yang sah.
  // Token JWT dari header Authorization diperiksa langsung ke Supabase Auth.
  // Permintaan tanpa token yang sah ditolak agar bot tanpa akun tidak dapat menghabiskan kuota Groq.
  const authHeader = req.headers.get("Authorization") || "";
  if (!authHeader.startsWith("Bearer ")) {
    return jawabJson(401, {
      pesan:
        "Kamu perlu masuk terlebih dahulu untuk memakai fitur AI Rispicy. Silakan masuk dengan akun kamu lalu coba lagi.",
    });
  }
  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
  const klienSupabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const hasilUser = await klienSupabase.auth.getUser();
  if (hasilUser.error || !hasilUser.data.user) {
    return jawabJson(401, {
      pesan:
        "Sesi masuk kamu tidak sah atau sudah berakhir. Silakan masuk kembali untuk memakai fitur AI Rispicy.",
    });
  }

  const ip = req.headers.get("x-forwarded-for") || "tidak-dikenal";
  if (!masihBoleh(ip.split(",")[0].trim())) {
    return jawabJson(429, {
      pesan:
        "Kamu sudah memakai fitur AI terlalu sering dalam waktu singkat. Silakan tunggu sebentar lalu coba lagi.",
    });
  }

  const apiKey = Deno.env.get("GROQ_API_KEY");
  if (!apiKey) {
    return jawabJson(503, {
      pesan:
        "Fitur AI Rispicy belum aktif saat ini. Silakan tanya langsung ke admin toko atau coba lagi nanti setelah admin mengaktifkan fitur ini.",
    });
  }

  let badan: Record<string, unknown> = {};
  try {
    badan = (await req.json()) as Record<string, unknown>;
  } catch (err) {
    return jawabJson(400, {
      pesan: "Isi permintaan tidak dapat dibaca. Silakan tulis ulang pertanyaan kamu.",
    });
  }

  const pesanList = bersihkanPesan(badan.messages);
  if (pesanList.length === 0) {
    return jawabJson(400, {
      pesan: "Pertanyaan kamu masih kosong. Silakan tulis pertanyaan terlebih dahulu.",
    });
  }

  const konteks = susunKonteksProduk(badan.products);
  const systemPrompt =
    "Kamu adalah asisten toko Rispicy. Kamu hanya menjawab pertanyaan tentang menu Rispicy, harga risoles, stok, dan cara memesan di web Rispicy. " +
    "Kamu hanya boleh merekomendasikan produk yang ada di daftar produk di bawah ini. Kamu tidak boleh mengarang produk atau harga di luar daftar itu. " +
    "Jika produk yang ditanya tidak ada di daftar, katakan dengan jujur bahwa produk itu tidak ada di menu Rispicy. " +
    "Jika pertanyaan tidak berhubungan dengan Rispicy, tolak dengan sopan dan arahkan kembali ke topik menu Rispicy. " +
    "Jawaban harus singkat, ramah, dan memakai bahasa Indonesia yang jelas. Satu jawaban cukup dua sampai empat kalimat. " +
    "Cara memesan di Rispicy adalah memilih produk, menekan tombol Tambah ke Troli, membuka halaman Troli, lalu menyelesaikan pesanan dan membayar dengan QRIS di halaman pembayaran. " +
    "Daftar produk Rispicy saat ini adalah sebagai berikut.\n" + konteks;

  let responGroq: Response;
  try {
    responGroq = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + apiKey,
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages: [{ role: "system", content: systemPrompt }, ...pesanList],
        max_tokens: MAX_TOKENS,
        temperature: 0.7,
      }),
    });
  } catch (err) {
    return jawabJson(502, {
      pesan: "Fitur AI sedang mengalami gangguan. Silakan coba lagi nanti atau tanya langsung ke admin toko.",
    });
  }

  if (responGroq.status === 429) {
    return jawabJson(429, {
      pesan:
        "Kuota AI untuk hari ini sudah habis. Silakan coba lagi besok atau tanya langsung ke admin toko.",
    });
  }
  if (!responGroq.ok) {
    return jawabJson(502, {
      pesan: "Fitur AI sedang mengalami gangguan. Silakan coba lagi nanti atau tanya langsung ke admin toko.",
    });
  }

  const data = await responGroq.json();
  const pilihan = Array.isArray(data.choices) ? data.choices[0] : null;
  const jawaban =
    pilihan && pilihan.message && typeof pilihan.message.content === "string"
      ? pilihan.message.content.trim()
      : "";
  if (!jawaban) {
    return jawabJson(502, {
      pesan: "Asisten belum dapat menjawab saat ini. Silakan coba lagi nanti atau tanya langsung ke admin toko.",
    });
  }

  return jawabJson(200, { jawaban: jawaban });
});
