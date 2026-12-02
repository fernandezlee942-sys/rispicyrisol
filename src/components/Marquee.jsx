import './css/Marquee.css'

const items = [
  'Risol Cheese Mayo', 'Ayam Mayo', 'Ragout Ayam Creamy', 'Ayam Pedas', 'Crab Mentai',
  'Sausage Bolognese', 'Matcha & Cokelat', 'Dimsum Original', 'Dimsum Mentai', 'Udang Keju',
]

export default function Marquee() {
  const row = [...items, ...items]
  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee-track">
        {row.map((t, i) => (
          <span key={i} className="marquee-item">✦ {t}</span>
        ))}
      </div>
    </div>
  )
}
