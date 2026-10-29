// Video: Dreieck (abspielen) bzw. zwei Striche (anhalten, während es läuft)
export default function PlayPauseIcon({ playing }) {
  return (
    <svg viewBox="0 0 24 24" width="26" aria-hidden="true">
      {playing ? (
        <>
          <line x1="8" y1="5" x2="8" y2="19" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          <line x1="16" y1="5" x2="16" y2="19" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </>
      ) : (
        <path d="M7 4 L19 12 L7 20 Z" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      )}
    </svg>
  )
}
