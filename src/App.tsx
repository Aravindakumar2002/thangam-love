import { useState } from 'react'
import { DreamDimensionEntrance } from './experience/DreamDimensionEntrance'
import { resetExperience } from './experience/bootstrap'

resetExperience()

/**
 * Host for the birthday site. The entrance hands over via `onComplete`;
 * later chapters will mount where the placeholder is.
 */
export default function App() {
  const [chapter, setChapter] = useState<'entrance' | 'next'>('entrance')
  const [run, setRun] = useState(0)

  if (chapter === 'next') {
    return (
      <main className="next-chapter">
        <p className="next-chapter__eyebrow">Chapter II</p>
        <h1 className="next-chapter__title">Your world awaits</h1>
        <p className="next-chapter__note">The next chapter will appear here.</p>
        <button className="ghost-btn" onClick={() => { resetExperience(); setRun((r) => r + 1); setChapter('entrance') }}>Replay the entrance</button>
      </main>
    )
  }

  return (
    <DreamDimensionEntrance
      key={run}
      onComplete={() => {
        console.info('[DreamDimension] onComplete — hand over to the next chapter')
        setChapter('next')
      }}
    />
  )
}
