import './App.css'
import ModelView from './ModelView.jsx'
import { sections } from './sections.js'
import { useSectionNavigation } from './useSectionNavigation.js'

function BrandTitle() {
  return (
    <h1 className="brand-title">
      <span><b>M</b>ehrsinnlicher</span>
      <span><b>I</b>nteraktions</span>
      <span><b>R</b>aum</span>
    </h1>
  )
}

function ScrollHint() {
  return (
    <div className="scroll-hint" aria-hidden="true">
      <svg viewBox="0 0 40 72" width="34">
        <rect x="3" y="3" width="34" height="50" rx="17" fill="none" stroke="currentColor" strokeWidth="4" />
        <line x1="20" y1="13" x2="20" y2="23" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
        <polyline points="11,56 20,63 29,56" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points="11,64 20,71 29,64" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>Scrollen</span>
    </div>
  )
}

function SectionContent({ section }) {
  if (section.layout === 'text') {
    return (
      <p className="description">
        <span className="description-label">{section.label}</span> – {section.text}
      </p>
    )
  }

  if (section.layout === 'info') {
    return (
      <aside className="info-box">
        <h2>Info</h2>
        {section.info.map((line, i) => (
          <p key={i}>{line}</p>
        ))}
      </aside>
    )
  }

  return <ScrollHint />
}

export default function App() {
  const { index, goTo } = useSectionNavigation(sections.length)
  const section = sections[index]

  return (
    <main className={`stage layout-${section.layout}`}>
      <div className="model-area">
        <ModelView />
      </div>

      {/* key sorgt dafür, dass die Einblend-Animation bei jedem Wechsel neu startet */}
      <header className="stage-title" key={section.title ?? 'brand'}>
        {section.title ? <h1 className="section-title">{section.title}</h1> : <BrandTitle />}
      </header>

      <div className="stage-content" key={section.id}>
        <SectionContent section={section} />
      </div>

      <nav className="section-dots" aria-label="Abschnitte">
        {sections.map((s, i) => (
          <button
            key={s.id}
            className={i === index ? 'active' : ''}
            aria-label={s.title ?? s.label ?? 'Start'}
            aria-current={i === index}
            onClick={() => goTo(i)}
          />
        ))}
      </nav>
    </main>
  )
}
