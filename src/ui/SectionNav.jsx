// -----------------------------------------------------------------------------
// Abschnitts-Navigation am rechten Rand: ein Segment pro Abschnitt, wie Reiter.
//   besucht (vor dem aktuellen) – orange gefüllt
//   aktuell                     – orange gefüllt mit gelbem Rand
//   noch nicht besucht          – weiß mit orangem Rand
// Hover/Tastaturfokus: Segment hell-orange, links daneben der Name in Grau.
// Klick: springt direkt in den Abschnitt (goToSection – laufende Abläufe wie
// Video oder Wüste/Winter brechen dabei ab, genau wie beim Scrollen).
// Für Screenreader: <nav> mit Knöpfen, der aktuelle mit aria-current.
// -----------------------------------------------------------------------------

import { sections } from '../config/sections.js'
import { useStore } from '../store/useStore.js'

export default function SectionNav() {
  const current = useStore((s) => s.sectionIndex)
  const goToSection = useStore((s) => s.goToSection)

  return (
    <nav className="section-nav" aria-label="Abschnitte">
      <ol>
        {sections.map((section, i) => {
          const name = section.title ?? section.navLabel
          const state = i < current ? 'visited' : i === current ? 'current' : 'upcoming'
          return (
            <li key={section.id}>
              <button
                type="button"
                className={`section-nav-item ${state}`}
                aria-current={i === current ? 'step' : undefined}
                aria-label={`Zu Abschnitt ${name} springen`}
                onClick={() => goToSection(i)}
              >
                <span className="section-nav-name" aria-hidden="true">
                  {name}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
