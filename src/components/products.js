import mayoImg from '../assets/mayo.jpg'
import ragoutImg from '../assets/ragout.jpg'
import cheeseImg from '../assets/cheese.jpg'

/* >>> GANTI nomor WhatsApp toko kamu di sini (format: kode negara + nomor, tanpa +) */
export const WA_NUMBER = '6281234567890'

export const formatIDR = (n) => 'Rp' + n.toLocaleString('id-ID')

/* Produk dengan foto = menu andalan. Produk tanpa foto tampil di daftar "Varian Lainnya".
   category: 'risol' | 'dimsum' | 'topping'   ·   unit: satuan harga yang tampil di UI */
const risol = (id, name, desc, tag) => ({ id, name, desc, price: 5000, img: null, tag, category: 'risol', unit: '/pcs' })
const dimsum = (id, name, desc, price, tag) => ({ id, name, desc, price, img: null, tag, category: 'dimsum', unit: '/porsi' })

export const products = [
  // ===== RISOL (semua Rp5.000) — 3 pertama punya foto =====
  { ...risol('cheese-mayo', 'Risol Cheese Mayo', 'Perpaduan keju dan mayo yang creamy dalam kulit tipis renyah. Lumer di setiap gigitan.', 'Paling Laris'), img: cheeseImg, rating: '5.0' },
  { ...risol('ayam-mayo', 'Risol Ayam Mayo', 'Ayam gurih dengan mayo creamy, sekali gigit langsung lumer. Pilihan favorit sejak hari pertama.', 'Best Seller'), img: mayoImg, rating: '4.9' },
  { ...risol('ragout', 'Risol Ragout Ayam Creamy', 'Ragout ayam creamy resep klasik yang gurihnya nagih dan nggak pelit isi.', 'Klasik'), img: ragoutImg, rating: '4.8' },
  risol('ayam-pedas', 'Risol Ayam Pedas', 'Isian ayam pedas yang nampol, cocok buat kamu yang suka tantangan.', 'Pedas'),
  risol('crab-mentai', 'Risol Crab Mentai', 'Isian crab dengan saus mentai yang gurih dan creamy.', 'Mentai'),
  risol('sausage-bolognese', 'Risol Sausage Bolognese', 'Sosis dengan saus bolognese yang kaya rasa dalam kulit renyah.', 'Gurih'),
  risol('matcha', 'Risol Matcha', 'Varian manis dengan isian matcha yang lembut, buat kamu yang mau risol rasa dessert.', 'Manis'),
  risol('cokelat', 'Risol Cokelat', 'Isian cokelat yang meleleh di mulut. Manis, hangat, dan bikin nagih.', 'Manis'),

  // ===== DIMSUM (harga per porsi) =====
  dimsum('dimsum-original-6', 'Dimsum Original 6 pcs', 'Dimsum original isi 6 pcs.', 23000, 'Original'),
  dimsum('dimsum-original-8', 'Dimsum Original 8 pcs', 'Dimsum original isi 8 pcs.', 28000, 'Original'),
  dimsum('dimsum-original-10', 'Dimsum Original 10 pcs', 'Dimsum original isi 10 pcs.', 32000, 'Original'),
  dimsum('dimsum-original-12', 'Dimsum Original 12 pcs', 'Dimsum original isi 12 pcs.', 35000, 'Original'),
  dimsum('dimsum-mentai-3', 'Dimsum Mentai 3 pcs', 'Dimsum dengan saus mentai, isi 3 pcs.', 15000, 'Mentai'),
  dimsum('dimsum-mentai-6', 'Dimsum Mentai 6 pcs', 'Dimsum dengan saus mentai, isi 6 pcs.', 25000, 'Mentai'),
  dimsum('dimsum-mentai-8', 'Dimsum Mentai 8 pcs', 'Dimsum dengan saus mentai, isi 8 pcs.', 32000, 'Mentai'),
  dimsum('dimsum-mentai-10', 'Dimsum Mentai 10 pcs', 'Dimsum dengan saus mentai, isi 10 pcs.', 40000, 'Mentai'),
  dimsum('udang-keju-3', 'Udang Keju 3 pcs', 'Dimsum udang dengan keju, isi 3 pcs.', 12000, 'Udang Keju'),
  dimsum('dimsum-goreng-3', 'Dimsum Goreng 3 pcs', 'Dimsum digoreng renyah, isi 3 pcs.', 20000, 'Goreng'),

  // ===== ADD TOPPING (+Rp5.000) =====
  { id: 'topping-mozzarella', name: 'Topping Mozzarella', desc: 'Tambahan mozzarella untuk risol atau dimsum pilihanmu.', price: 5000, img: null, tag: 'Add-on', category: 'topping', unit: '/topping' },
  { id: 'topping-cheddar', name: 'Topping Cheese Melt Cheddar', desc: 'Tambahan cheese melt cheddar untuk risol atau dimsum pilihanmu.', price: 5000, img: null, tag: 'Add-on', category: 'topping', unit: '/topping' },
]

export const testimonials = [
  {
    name: ' Nadia P.',
    role: 'Pelanggan tetap — Jakarta',
    text: 'Mayo-nya juara! Kulitnya renyah banget, nggak berminyak. Udah langganan tiap Jumat buat kantor.',
    stars: 5,
  },
  {
    name: 'Farhan A.',
    role: 'Order buat acara kampus',
    text: 'Pesan 150 pcs buat acara, datang masih hangat dan rapi. Yang cheese molor banget, langsung habis duluan.',
    stars: 5,
  },
  {
    name: 'Citra M.',
    role: 'Ibu rumah tangga',
    text: 'Frozen pack-nya praktis banget buat stok di rumah. Tinggal goreng 5 menit, anak-anak doyan semua.',
    stars: 5,
  },
]
