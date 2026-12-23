type PlaceholderPageProps = {
  badge: string
  heading: string
  description: string
}

export default function PlaceholderPage({
  badge,
  heading,
  description,
}: PlaceholderPageProps) {
  return (
    <section className="placeholder">
      <span className="placeholder-badge">{badge}</span>
      <h2>{heading}</h2>
      <p>{description}</p>
    </section>
  )
}
