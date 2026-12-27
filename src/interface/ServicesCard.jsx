/** Opens at the Our Services pavilion. It only lists what the owner has supplied. */
export function ServicesCard({ services, contact, onClose }) {
  const ways = [
    contact.whatsapp && { label: 'Message us on WhatsApp', href: `https://wa.me/${contact.whatsapp.replace(/\D/g, '')}` },
    contact.phone && { label: `Call ${contact.phone}`, href: `tel:${contact.phone.replace(/\s/g, '')}` },
    contact.email && { label: `Write to ${contact.email}`, href: `mailto:${contact.email}` },
  ].filter(Boolean)

  return (
    <section className="card" aria-labelledby="services-title">
      <h2 id="services-title">Our Services</h2>
      {services.length > 0 ? (
        <ul>
          {services.map(({ title, text }) => (
            <li key={title}>
              <strong>{title}</strong> {text}
            </li>
          ))}
        </ul>
      ) : (
        <p>The list of services will appear here.</p>
      )}
      {ways.map(({ label, href }) => (
        <a key={href} className="button button--main" href={href}>
          {label}
        </a>
      ))}
      <button type="button" onClick={onClose}>
        Close
      </button>
    </section>
  )
}
