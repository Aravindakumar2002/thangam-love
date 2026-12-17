import { AmbientBackdrop } from '../../phase2/ui/AmbientBackdrop'
import { CANDLES } from '../fx'
import { useCeleb } from '../celebStore'

/**
 * The celebration without WebGL: the same flow, drawn in 2D. Its animated values arrive as CSS
 * variables (--doors, --light, --f0…, --ribbon, --lid, --glow, --rise, --name) set by the host.
 */
export function FlatCelebration({ calm, lite }: { calm: boolean; lite: boolean }) {
  const scene = useCeleb((s) => s.scene)
  const theme = scene === 'cake' || scene === 'gift' ? 'goldenSunset' : 'moonGarden'
  return (
    <div className={`flat-celeb flat-celeb--${scene}`}>
      <AmbientBackdrop key={theme} theme={theme} calm={calm} lite={lite} />
      {scene === 'castle' && (
        <svg className="flat-celeb__art flat-castle" viewBox="0 0 400 300" aria-hidden="true">
          <defs>
            <radialGradient id="fc-light"><stop offset="0" stopColor="#fff2cf" /><stop offset="1" stopColor="#ffb86b" stopOpacity="0" /></radialGradient>
          </defs>
          <circle cx="200" cy="220" r="160" fill="url(#fc-light)" style={{ opacity: 'var(--light)' }} />
          <g fill="#e9ddf5" stroke="#f2c66d" strokeWidth="1.5">
            <rect x="70" y="150" width="260" height="110" />
            <rect x="40" y="110" width="44" height="150" /><rect x="316" y="110" width="44" height="150" />
            <rect x="160" y="80" width="80" height="180" />
          </g>
          <g fill="#9a4fb0">
            <polygon points="34,112 62,52 90,112" /><polygon points="310,112 338,52 366,112" /><polygon points="152,82 200,10 248,82" />
          </g>
          <rect x="178" y="196" width="44" height="64" fill="#fff3d6" style={{ opacity: 'var(--light)' }} />
          <rect className="flat-castle__door flat-castle__door--l" x="178" y="196" width="22" height="64" fill="#5b2a6e" stroke="#f2c66d" />
          <rect className="flat-castle__door flat-castle__door--r" x="200" y="196" width="22" height="64" fill="#5b2a6e" stroke="#f2c66d" />
        </svg>
      )}
      {scene === 'cake' && (
        <svg className="flat-celeb__art flat-cake" viewBox="0 0 300 300" aria-hidden="true">
          <ellipse cx="150" cy="270" rx="120" ry="14" fill="#8f5fc4" />
          <rect x="45" y="190" width="210" height="76" rx="12" fill="#f7c4d8" />
          <rect x="75" y="128" width="150" height="66" rx="10" fill="#ddc6f4" />
          <rect x="102" y="76" width="96" height="56" rx="9" fill="#fbe3ec" />
          <g fill="#f3c76f">{Array.from({ length: 22 }, (_, i) => <circle key={i} cx={50 + i * 9.6} cy={262} r={3} />)}</g>
          {Array.from({ length: CANDLES }, (_, i) => {
            const x = 112 + i * 12.6
            return (
              <g key={i}>
                <rect x={x - 2.5} y={50} width={5} height={28} fill="#fff6fa" stroke="#ff8fb8" />
                <ellipse className="flat-cake__flame" cx={x} cy={42} rx={4} ry={8} fill="#ffcf6b" style={{ opacity: `var(--f${i})` }} />
              </g>
            )
          })}
        </svg>
      )}
      {scene === 'gift' && (
        <svg className="flat-celeb__art flat-gift" viewBox="0 0 300 300" aria-hidden="true">
          <circle cx="150" cy="140" r="130" fill="#ffd27a" style={{ opacity: 'calc(var(--glow) * 0.45)' }} />
          <rect x="85" y="140" width="130" height="110" rx="8" fill="#c8a6f0" />
          <g style={{ opacity: 'calc(1 - var(--ribbon))' }}>
            <rect x="141" y="140" width="18" height="110" fill="#f3c76f" />
            <rect x="85" y="186" width="130" height="18" fill="#f3c76f" />
            <ellipse cx="132" cy="112" rx="22" ry="12" fill="none" stroke="#f3c76f" strokeWidth="8" />
            <ellipse cx="168" cy="112" rx="22" ry="12" fill="none" stroke="#f3c76f" strokeWidth="8" />
          </g>
          <rect className="flat-gift__lid" x="78" y="116" width="144" height="28" rx="6" fill="#b893e8" />
        </svg>
      )}
      {scene === 'sky' && (
        <div className="flat-celeb__sky">
          <div className="flat-celeb__heart" aria-hidden="true">❤</div>
          <p className="flat-celeb__name">HARSU <span role="img" aria-label="love">❤️</span></p>
        </div>
      )}
    </div>
  )
}
