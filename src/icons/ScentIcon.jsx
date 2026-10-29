// Duft ausgeben: Kreis mit Nase und Duftlinien
export default function ScentIcon() {
  return (
    <svg viewBox="0 0 48 48" width="52" aria-hidden="true">
      <circle cx="24" cy="24" r="21.5" fill="none" stroke="currentColor" strokeWidth="3" />
      {/* Nase: Nasenrücken links/rechts und Nasenflügel unten */}
      <path
        d="M20.5 11 C20.5 16 18.5 19.5 16.5 22 C14.6 24.4 15.6 27.6 18.4 27.3 C20 27.1 21 28.6 22.6 29 C23.6 29.2 24.4 29.2 25.4 29 C27 28.6 28 27.1 29.6 27.3 C32.4 27.6 33.4 24.4 31.5 22 C29.5 19.5 27.5 16 27.5 11"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Duftlinien, die aus der Nase strömen */}
      <path
        d="M19.5 31.5 C17.5 33.5 19.5 35 17.5 37.5 M23.5 32 C21.5 34.5 23.5 36.5 21 39.5 M27.5 31.5 C25.5 33.5 27.5 35 25.5 37.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  )
}
