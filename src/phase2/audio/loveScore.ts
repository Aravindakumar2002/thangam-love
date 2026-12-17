/**
 * "Our Little Universe" — an original instrumental score, synthesised live with Web Audio.
 *
 * Nothing is sampled or downloaded, and the melody is composed for this site (D major pentatonic,
 * Mohanam-like colour), so there is nothing to license. The arrangement leans on the sound of a
 * Tamil romantic film score: soft piano arpeggios, a bamboo-flute (bansuri-style) lead with gliding
 * ornaments, a tanpura-like drone, warm strings, delicate bells, and a crescendo for the finale.
 *
 * The AudioContext is created only after the visitor has interacted with the page (Phase 1 taps or
 * the sound button), and the music fades in. Everything stops and is released by dispose().
 */

type AC = AudioContext

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12)

const BPM = 66
const BEAT = 60 / BPM
const BAR = BEAT * 4

/** 8-bar progression in D: D | Bm7 | Gmaj7 | A | D | F#m7 | Em7 | A (MIDI voicings, bass first). */
const CHORDS: number[][] = [
  [38, 50, 57, 62, 66, 69],
  [35, 47, 54, 59, 62, 66],
  [31, 43, 50, 55, 59, 66],
  [33, 45, 52, 57, 61, 64],
  [38, 50, 57, 62, 66, 69],
  [30, 42, 49, 54, 57, 61],
  [28, 40, 47, 52, 55, 59],
  [33, 45, 52, 57, 61, 64],
]

/** Flute phrases: [beat within the 8-bar phrase, MIDI note, length in beats]. Original melodies. */
type Phrase = [number, number, number][]
const PHRASE_A: Phrase = [
  [0, 78, 1.5], [1.5, 76, 0.5], [2, 74, 2],
  [4, 71, 1], [5, 74, 1], [6, 78, 2],
  [8, 79, 1.5], [9.5, 78, 0.5], [10, 76, 2],
  [12, 76, 1], [13, 78, 0.5], [13.5, 76, 0.5], [14, 73, 2],
  [16, 81, 2], [18, 78, 1], [19, 81, 1],
  [20, 83, 1.5], [21.5, 81, 0.5], [22, 78, 2],
  [24, 79, 1], [25, 78, 1], [26, 76, 2],
  [28, 76, 1], [29, 73, 1], [30, 76, 2],
]
const PHRASE_B: Phrase = [
  [0, 81, 1], [1, 83, 1], [2, 86, 2],
  [4, 83, 1.5], [5.5, 81, 0.5], [6, 78, 2],
  [8, 79, 1], [9, 81, 1], [10, 83, 1], [11, 81, 1],
  [12, 81, 3], [15, 76, 1],
  [16, 78, 1.5], [17.5, 81, 0.5], [18, 86, 2],
  [20, 85, 1], [21, 83, 1], [22, 81, 2],
  [24, 79, 1], [25, 78, 1], [26, 76, 1], [27, 78, 1],
  [28, 76, 2], [30, 74, 2],
]

/** The bonus chapter's love theme: a sweeter, singing Tamil-film-style melody over the same chords. */
const PHRASE_C: Phrase = [
  [0, 74, 1], [1, 76, 0.5], [1.5, 78, 0.5], [2, 81, 2],
  [4, 83, 1.5], [5.5, 81, 0.5], [6, 78, 2],
  [8, 79, 1], [9, 78, 0.5], [9.5, 76, 0.5], [10, 74, 2],
  [12, 76, 1], [13, 78, 1], [14, 76, 2],
  [16, 78, 1], [17, 81, 1], [18, 86, 2],
  [20, 85, 1.5], [21.5, 83, 0.5], [22, 81, 2],
  [24, 79, 1], [25, 78, 1], [26, 76, 1], [27, 79, 1],
  [28, 78, 2], [30, 76, 1], [31, 73, 1],
]
/** The violin's answer to it, an octave lower and only on long notes. */
const VIOLIN_C: Phrase = [
  [2, 69, 2], [6, 66, 2], [10, 67, 2], [14, 64, 2],
  [18, 74, 2], [22, 69, 2], [26, 67, 2], [29, 69, 3],
]

interface Section { flute: Phrase | null; strings: number; piano: number; guitar?: number; violin?: Phrase | null }
/** Intro, then the body loops (sections 1..4) for as long as the visitor explores. */
const SECTIONS: Section[] = [
  { flute: null, strings: 0, piano: 0.85 },
  { flute: PHRASE_A, strings: 0, piano: 0.8 },
  { flute: PHRASE_B, strings: 0.55, piano: 0.75 },
  { flute: PHRASE_A, strings: 0.85, piano: 0.7 },
  { flute: null, strings: 0.4, piano: 0.85 },
]

/** Arrangement moods (see setMood). */
export type ScoreMood = 'journey' | 'letter' | 'celebrate' | 'dawn' | 'gang'
const MOOD_DUCK: Record<ScoreMood, number> = { journey: 1, celebrate: 1, letter: 0.5, dawn: 0.78, gang: 0.8 }

/** Lighter arrangement for low-end devices (fewer simultaneous oscillators). */
export interface ScoreOptions { lite?: boolean }

class LoveScore {
  private ctx: AC | null = null
  private master: GainNode | null = null
  private musicBus: GainNode | null = null
  private sfxBus: GainNode | null = null
  private reverb: ConvolverNode | null = null
  private noise: AudioBuffer | null = null
  private drone: { gain: GainNode; nodes: AudioScheduledSourceNode[] } | null = null
  private timer: number | null = null
  private nextBar = 0
  private bar = 0
  private finale = false
  private muted = false
  private musicOn = true
  private lite = false
  private volume = 0.55
  /** 0..1 how far along the journey: the strings grow gently as she travels. */
  private energy = 0
  /** Music duck (letter mode lowers the music under the words). */
  private duck: GainNode | null = null
  private mood: ScoreMood = 'journey'
  /** Extra level on top of the mood's (Phase 4 lets the music breathe out and back in). */
  private level = 1
  private fluteAmp = 1
  private ambience: { gain: GainNode; nodes: AudioScheduledSourceNode[]; timer: number } | null = null
  /** A recorded track (the bonus chapter's, when one is provided) replaces the synthesised music. */
  private track: { el: HTMLAudioElement; node: MediaElementAudioSourceNode; gain: GainNode } | null = null

  get started() { return this.ctx !== null }
  get running() { return this.ctx?.state === 'running' }

  /** Create the audio graph. Call after a user gesture has happened on the page. */
  start(opts: { muted: boolean; musicOn: boolean } & ScoreOptions) {
    this.muted = opts.muted
    this.musicOn = opts.musicOn
    this.lite = !!opts.lite
    if (this.ctx) { this.applyGain(); void this.ctx.resume(); return }
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return
    let ctx: AC
    try { ctx = new Ctor() } catch { return }
    this.ctx = ctx

    // Gentle limiter so the crescendo can never get harsh.
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -16
    comp.knee.value = 12
    comp.ratio.value = 3
    comp.attack.value = 0.02
    comp.release.value = 0.4
    comp.connect(ctx.destination)

    this.master = ctx.createGain()
    this.master.gain.value = 0
    this.master.connect(comp)

    this.reverb = ctx.createConvolver()
    this.reverb.buffer = this.impulse(ctx, 3.8, 2.4)
    const wet = ctx.createGain()
    wet.gain.value = 0.42
    this.reverb.connect(wet).connect(this.master)

    this.musicBus = ctx.createGain()
    this.musicBus.gain.value = this.musicOn ? 1 : 0
    this.duck = ctx.createGain()
    this.duck.gain.value = MOOD_DUCK[this.mood] * this.level
    this.musicBus.connect(this.duck)
    this.duck.connect(this.master)
    this.duck.connect(this.reverb)

    this.sfxBus = ctx.createGain()
    this.sfxBus.gain.value = 0.7
    this.sfxBus.connect(this.master)
    this.sfxBus.connect(this.reverb)

    this.noise = this.makeNoise(ctx)
    this.buildDrone(ctx)

    this.bar = 0
    this.nextBar = ctx.currentTime + 0.4
    this.timer = window.setInterval(() => this.tick(), 120)
    this.applyGain(4)
    void ctx.resume()
  }

  /** Resume a context the browser left suspended (call from any user gesture). */
  resume() { if (this.ctx && this.ctx.state !== 'closed') void this.ctx.resume() }
  suspend() { if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend() }

  setMuted(muted: boolean) { this.muted = muted; this.applyGain(muted ? 0.25 : 1.5) }

  setMusic(on: boolean) {
    this.musicOn = on
    if (this.ctx && this.musicBus) this.musicBus.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, on ? 1.2 : 0.3)
  }

  private applyGain(fade = 1.2) {
    if (!this.ctx || !this.master) return
    const t = this.ctx.currentTime
    this.master.gain.cancelScheduledValues(t)
    this.master.gain.setValueAtTime(this.master.gain.value, t)
    // linear ramp gives a smooth, predictable fade-in when Phase 2 begins
    this.master.gain.linearRampToValueAtTime(this.muted ? 0 : this.volume, t + fade)
  }

  /** The finale: strings swell, the flute plays its high theme. */
  crescendo() {
    this.finale = true
    if (this.ctx && this.drone) this.drone.gain.gain.setTargetAtTime(0.06, this.ctx.currentTime, 3)
  }

  /** Back to the exploring arrangement (e.g. replay). */
  calm() { this.finale = false }

  /**
   * Journey progress 0..1. Takes effect from the next bar, and the strings swell in slowly,
   * so travelling between chapters never restarts or jolts the music.
   */
  setEnergy(e: number) { this.energy = Math.min(1, Math.max(0, e)) }

  /**
   * Mood of the arrangement, changed smoothly (never restarts the music):
   *  journey / celebrate — the full arrangement;
   *  letter — music lowered under the words, a softer flute and warm strings, a gentle ambient air;
   *  dawn — the final chapter: a little quieter, tender piano and flute, gentle strings.
   */
  setMood(mood: ScoreMood) {
    if (mood === this.mood) return
    this.mood = mood
    this.fluteAmp = mood === 'letter' ? 0.55 : mood === 'dawn' ? 0.8 : mood === 'gang' ? 0.85 : 1
    this.applyDuck(1.4)
    if (mood === 'letter') this.startAmbience()
    else this.stopAmbience()
  }

  /**
   * Let the music breathe without restarting it: 1 is the mood's own level, lower values fade it
   * gently (e.g. 0.45 while the universe falls silent), and back. `seconds` is the time constant.
   */
  setLevel(level: number, seconds = 2) {
    this.level = Math.min(1.2, Math.max(0, level))
    this.applyDuck(seconds)
  }

  private applyDuck(seconds: number) {
    if (!this.ctx || !this.duck) return
    const t = this.ctx.currentTime
    this.duck.gain.cancelScheduledValues(t)
    this.duck.gain.setTargetAtTime(MOOD_DUCK[this.mood] * this.level, t, seconds)
  }

  /** Lower the music a little under a sound effect, then bring it smoothly back. */
  private dip(depth = 0.68, hold = 0.45) {
    const ctx = this.ctx
    if (!ctx || !this.duck) return
    const t = ctx.currentTime
    const base = MOOD_DUCK[this.mood] * this.level
    this.duck.gain.cancelScheduledValues(t)
    this.duck.gain.setTargetAtTime(base * depth, t, 0.06)
    this.duck.gain.setTargetAtTime(base, t + hold, 0.5)
  }

  /**
   * Play a recorded track (e.g. a licensed Tamil instrumental) instead of the synthesised score,
   * through the same music level, mute and music switch. Resolves false (and changes nothing) if
   * the file can't be played, so the original score simply carries on.
   */
  playTrack(src: string, volume = 0.75): Promise<boolean> {
    const ctx = this.ctx
    if (!ctx || !this.musicBus) return Promise.resolve(false)
    if (this.track) return Promise.resolve(true)
    return new Promise((resolve) => {
      const el = new Audio()
      el.preload = 'auto'
      el.loop = true
      let settled = false
      const fail = () => { if (!settled) { settled = true; el.removeAttribute('src'); resolve(false) } }
      el.addEventListener('error', fail, { once: true })
      window.setTimeout(fail, 8000)
      el.addEventListener('canplay', () => {
        if (settled || !this.ctx || !this.musicBus) return fail()
        settled = true
        const node = ctx.createMediaElementSource(el)
        const gain = ctx.createGain()
        gain.gain.value = 0
        node.connect(gain).connect(this.musicBus)
        this.track = { el, node, gain }
        void el.play().then(() => {
          gain.gain.setTargetAtTime(volume, ctx.currentTime, 1.2)
          // the synthesised score bows out underneath
          if (this.drone) this.drone.gain.gain.setTargetAtTime(0, ctx.currentTime, 1)
          resolve(true)
        }, () => { this.stopTrack(0); resolve(false) })
      }, { once: true })
      el.src = src
    })
  }

  get playingTrack() { return this.track !== null }

  /** Fade the recorded track out and let the synthesised score come back. */
  stopTrack(seconds = 1.5) {
    const tr = this.track
    const ctx = this.ctx
    this.track = null
    if (!tr) return
    if (ctx) {
      tr.gain.gain.setTargetAtTime(0, ctx.currentTime, Math.max(0.01, seconds / 3))
      if (this.drone) this.drone.gain.gain.setTargetAtTime(this.finale ? 0.06 : 0.035, ctx.currentTime, 2)
    }
    window.setTimeout(() => { tr.el.pause(); tr.el.removeAttribute('src'); tr.node.disconnect(); tr.gain.disconnect() }, seconds * 1000 + 100)
  }

  // ---------- playful accents for the bonus chapter (quiet, rare, and the music dips under them) ----------

  /** A soft bubble "pop" as a photo lands. */
  pop(volume = 1) {
    const ctx = this.ctx
    if (!ctx || !this.sfxBus || this.muted) return
    const t = ctx.currentTime + 0.01
    const o = ctx.createOscillator()
    o.type = 'sine'
    o.frequency.setValueAtTime(820, t)
    o.frequency.exponentialRampToValueAtTime(240, t + 0.09)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.11 * volume, t + 0.005)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14)
    o.connect(g).connect(this.sfxBus)
    o.start(t)
    o.stop(t + 0.16)
    this.dip(0.78, 0.25)
  }

  /** A gentle cartoon "boing". */
  boing(volume = 1) {
    const ctx = this.ctx
    if (!ctx || !this.sfxBus || this.muted) return
    const t = ctx.currentTime + 0.01
    const o = ctx.createOscillator()
    o.type = 'triangle'
    o.frequency.setValueAtTime(150, t)
    o.frequency.exponentialRampToValueAtTime(430, t + 0.09)
    o.frequency.exponentialRampToValueAtTime(190, t + 0.5)
    const wob = ctx.createOscillator()
    wob.frequency.value = 17
    const wobG = ctx.createGain()
    wobG.gain.setValueAtTime(40, t)
    wobG.gain.exponentialRampToValueAtTime(2, t + 0.5)
    wob.connect(wobG).connect(o.frequency)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.07 * volume, t + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55)
    o.connect(g).connect(this.sfxBus)
    for (const n of [o, wob]) { n.start(t); n.stop(t + 0.6) }
    this.dip(0.65, 0.5)
  }

  /** A tiny comedic accent: three little descending "hee" notes, like a held-in giggle. */
  giggle(volume = 1) {
    const ctx = this.ctx
    if (!ctx || !this.sfxBus || this.muted) return
    ;[0, 0.11, 0.22].forEach((d, i) => {
      const t = ctx.currentTime + 0.02 + d
      const o = ctx.createOscillator()
      o.type = 'triangle'
      o.frequency.setValueAtTime(mtof(88 - i * 3), t)
      o.frequency.exponentialRampToValueAtTime(mtof(85 - i * 3), t + 0.08)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(0.045 * volume, t + 0.01)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1)
      o.connect(g).connect(this.sfxBus!)
      o.start(t)
      o.stop(t + 0.12)
    })
    this.dip(0.7, 0.45)
  }

  /** Soft night air with the occasional far-away chime, under the letter. */
  private startAmbience() {
    const ctx = this.ctx
    if (!ctx || !this.sfxBus || !this.noise || this.ambience) return
    const gain = ctx.createGain()
    gain.gain.value = 0
    gain.gain.setTargetAtTime(this.lite ? 0.05 : 0.07, ctx.currentTime, 2)
    gain.connect(this.sfxBus)
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    src.loop = true
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 520
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.07
    const lfoGain = ctx.createGain()
    lfoGain.gain.value = 180
    lfo.connect(lfoGain).connect(lp.frequency)
    src.connect(lp).connect(gain)
    src.start()
    lfo.start()
    const timer = window.setInterval(() => {
      if (!this.ctx || this.muted || Math.random() < 0.45) return
      this.bell(this.ctx.currentTime + Math.random() * 0.5, [93, 95, 98, 100][(Math.random() * 4) | 0], 0.006, this.sfxBus!)
    }, 2600)
    this.ambience = { gain, nodes: [src, lfo], timer }
  }

  private stopAmbience() {
    const a = this.ambience
    const ctx = this.ctx
    this.ambience = null
    if (!a) return
    window.clearInterval(a.timer)
    if (ctx) a.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.8)
    window.setTimeout(() => a.nodes.forEach((n) => { try { n.stop() } catch { /* stopped */ } }), 4000)
  }

  /** A soft breath of air: the candles being blown out. */
  whoosh() {
    const ctx = this.ctx
    if (!ctx || !this.sfxBus || !this.noise || this.muted) return
    const t = ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.Q.value = 0.7
    bp.frequency.setValueAtTime(500, t)
    bp.frequency.exponentialRampToValueAtTime(1500, t + 0.35)
    bp.frequency.exponentialRampToValueAtTime(700, t + 0.9)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.09, t + 0.12)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.0)
    src.connect(bp).connect(g).connect(this.sfxBus)
    src.start(t, 0, 1.05)
  }

  /** A distant, gentle firework: a soft low thump, then a faint crackle. `delay` in seconds. */
  firework(delay = 0, volume = 1) {
    const ctx = this.ctx
    if (!ctx || !this.sfxBus || !this.noise || this.muted) return
    const t = ctx.currentTime + delay
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.setValueAtTime(240, t)
    lp.frequency.exponentialRampToValueAtTime(70, t + 0.5)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.16 * volume, t + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7)
    src.connect(lp).connect(g).connect(this.sfxBus)
    src.start(t, Math.random() * 0.4, 0.75)
    if (this.lite) return
    for (let k = 0; k < 8; k++) {
      const tk = t + 0.18 + Math.random() * 0.7
      const c = ctx.createBufferSource()
      c.buffer = this.noise
      const hp = ctx.createBiquadFilter()
      hp.type = 'highpass'
      hp.frequency.value = 3500
      const cg = ctx.createGain()
      cg.gain.setValueAtTime(0, tk)
      cg.gain.linearRampToValueAtTime(0.012 * volume, tk + 0.004)
      cg.gain.exponentialRampToValueAtTime(0.0001, tk + 0.05)
      c.connect(hp).connect(cg).connect(this.sfxBus)
      c.start(tk, Math.random() * 0.5, 0.06)
    }
  }

  /** Big resolving chord with bells for the "HARSU" reveal. */
  finalChord() {
    const ctx = this.ctx
    if (!ctx || !this.musicBus) return
    const t = ctx.currentTime + 0.05
    const notes = [38, 50, 57, 62, 64, 66, 69, 74]
    notes.forEach((m, i) => this.strings(t, m, 9, 0.016 * (i === 0 ? 1.5 : 1), 1.8))
    ;[86, 90, 93, 98].forEach((m, i) => this.bell(t + 0.4 + i * 0.35, m, 0.05, this.musicBus!))
    ;[50, 57, 62, 66, 69, 74].forEach((m, i) => this.piano(t + i * 0.09, m, 0.5))
  }

  // ---------- sound effects (quiet, on their own bus) ----------
  chime(kind: 'open' | 'close' | 'soft' = 'soft') {
    if (!this.ctx || !this.sfxBus || this.muted) return
    const t = this.ctx.currentTime
    const set = kind === 'open' ? [81, 86, 90] : kind === 'close' ? [86, 81] : [93]
    set.forEach((m, i) => this.bell(t + i * 0.12, m, kind === 'soft' ? 0.018 : 0.028, this.sfxBus!))
  }

  sparkle(seconds = 1.6) {
    const ctx = this.ctx
    if (!ctx || !this.sfxBus || this.muted) return
    if (this.mood === 'gang') this.dip(0.85, Math.min(0.6, seconds * 0.4))
    const n = Math.round(seconds * (this.lite ? 6 : 11))
    const pool = [86, 88, 90, 93, 95, 98, 100]
    for (let i = 0; i < n; i++) {
      const t = ctx.currentTime + Math.pow(i / n, 1.3) * seconds + Math.random() * 0.04
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = mtof(pool[(Math.random() * pool.length) | 0])
      const g = ctx.createGain()
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(0.008 * (1 - (i / n) * 0.5), t + 0.006)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6)
      o.connect(g).connect(this.sfxBus)
      o.start(t)
      o.stop(t + 0.65)
    }
  }

  /** Soft papery wing-beats. */
  flutter(volume = 1) {
    const ctx = this.ctx
    if (!ctx || !this.sfxBus || !this.noise || this.muted) return
    for (let k = 0; k < 7; k++) {
      const t = ctx.currentTime + k * 0.06
      const src = ctx.createBufferSource()
      src.buffer = this.noise
      const f = ctx.createBiquadFilter()
      f.type = 'bandpass'
      f.frequency.value = 1600 + Math.random() * 800
      f.Q.value = 1.1
      const g = ctx.createGain()
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(0.022 * volume * (1 - k / 8), t + 0.008)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045)
      src.connect(f).connect(g).connect(this.sfxBus)
      src.start(t, Math.random() * 0.5, 0.06)
    }
  }

  /** Fade out and release everything. */
  dispose(seconds = 1.5) {
    const ctx = this.ctx
    if (!ctx) return
    if (this.timer !== null) window.clearInterval(this.timer)
    this.timer = null
    if (this.master) {
      const t = ctx.currentTime
      this.master.gain.cancelScheduledValues(t)
      this.master.gain.setValueAtTime(this.master.gain.value, t)
      this.master.gain.linearRampToValueAtTime(0, t + seconds)
    }
    const drone = this.drone
    this.stopAmbience()
    this.stopTrack(seconds)
    this.ctx = null
    this.master = this.musicBus = this.sfxBus = this.reverb = null
    this.drone = null
    this.noise = null
    this.finale = false
    this.energy = 0
    this.duck = null
    this.mood = 'journey'
    this.level = 1
    this.fluteAmp = 1
    window.setTimeout(() => {
      drone?.nodes.forEach((n) => { try { n.stop() } catch { /* stopped */ } })
      void ctx.close().catch(() => undefined)
    }, seconds * 1000 + 100)
  }

  // ---------- scheduler ----------
  private tick() {
    const ctx = this.ctx
    if (!ctx || ctx.state !== 'running') return
    // After a long stall (tab throttled), restart the bar grid instead of bursting notes.
    if (this.nextBar < ctx.currentTime - 0.05) this.nextBar = ctx.currentTime + 0.1
    while (this.nextBar < ctx.currentTime + 0.7) {
      this.scheduleBar(this.nextBar, this.bar)
      this.nextBar += BAR
      this.bar++
    }
  }

  private section(bar: number): Section {
    if (this.finale) return { flute: PHRASE_B, strings: 1.25, piano: 0.8 }
    // the letter: piano and warm strings carry it, the flute sings softly every other phrase
    if (this.mood === 'letter') return { flute: Math.floor(bar / 8) % 2 ? PHRASE_A : null, strings: 0.7, piano: 0.62 }
    // the final chapter: tender piano, the flute alternating its two themes, strings that grow with it
    // the bonus chapter: the sweet love theme, acoustic guitar, a violin answering the flute
    if (this.mood === 'gang') {
      const odd = Math.floor(bar / 8) % 2 === 1
      return { flute: odd ? PHRASE_A : PHRASE_C, strings: 0.4, piano: 0.5, guitar: 1, violin: odd ? null : VIOLIN_C }
    }
    if (this.mood === 'dawn') return { flute: Math.floor(bar / 8) % 2 ? PHRASE_B : PHRASE_A, strings: 0.35 + this.energy * 0.5, piano: 0.72 }
    const s = Math.floor(bar / 8)
    const sec = s === 0 ? SECTIONS[0] : SECTIONS[1 + ((s - 1) % (SECTIONS.length - 1))]
    return this.energy > 0 ? { ...sec, strings: Math.max(sec.strings, this.energy * 0.7) } : sec
  }

  private scheduleBar(t: number, bar: number) {
    if (!this.musicOn || this.track) return // the music bus is silent, or a recorded track plays instead
    const inPhrase = bar % 8
    const chord = CHORDS[inPhrase]
    const sec = this.section(bar)

    // Piano: bass on the downbeat, then a gentle rising/falling arpeggio in eighths.
    const pattern = this.lite ? [0, 2, 3, 4, 3, 2] : [0, 2, 3, 4, 5, 4, 3, 2]
    const step = (BEAT * 4) / pattern.length
    pattern.forEach((ci, i) => {
      const humanize = (Math.random() - 0.5) * 0.018
      const vel = (i === 0 ? 0.62 : 0.34 + 0.08 * Math.sin(i)) * sec.piano
      this.piano(t + i * step + humanize, chord[Math.min(ci, chord.length - 1)] + (i === 0 ? 0 : 12), vel)
    })

    // Strings: sustained upper chord tones.
    if (sec.strings > 0) {
      const tones = this.lite ? chord.slice(2, 5) : chord.slice(1, 6)
      tones.forEach((m, i) => this.strings(t, m + (i > 2 ? 12 : 0), BAR + 0.9, 0.0085 * sec.strings, 1.4))
    }

    // Flute lead.
    if (sec.flute) {
      const start = inPhrase * 4
      const notes = sec.flute.filter(([b]) => b >= start && b < start + 4)
      notes.forEach(([b, m, len]) => {
        const idx = sec.flute!.findIndex((n) => n[0] === b)
        const prev = idx > 0 ? sec.flute![idx - 1][1] : m - 2
        this.flute(t + (b - start) * BEAT, m, len * BEAT, prev)
      })
    }

    // Acoustic guitar: a fingerpicked pattern, a little behind the piano.
    if (sec.guitar) {
      const pick = this.lite ? [0, 3, 4, 3] : [0, 3, 4, 5, 2, 4, 3, 5]
      const gs = (BEAT * 4) / pick.length
      pick.forEach((ci, i) => this.guitar(t + i * gs + 0.012 + Math.random() * 0.01, chord[Math.min(ci, chord.length - 1)] + (i === 0 ? 12 : 0), (i % 2 ? 0.55 : 0.8) * sec.guitar!))
    }

    // Violin: long, singing answers to the flute.
    if (sec.violin && !this.lite) {
      const start = inPhrase * 4
      sec.violin.filter(([b]) => b >= start && b < start + 4).forEach(([b, m, len]) => this.violin(t + (b - start) * BEAT, m, len * BEAT))
    }

    // Bells mark the start of each phrase.
    if (inPhrase === 0 && bar > 0) this.bell(t + BEAT * 0.5, 86 + (Math.random() < 0.5 ? 0 : 7), 0.02, this.musicBus!)
  }

  // ---------- instruments ----------
  private piano(t: number, midi: number, vel: number) {
    const ctx = this.ctx
    if (!ctx || !this.musicBus) return
    const f = mtof(midi)
    const decay = 1.6 + Math.max(0, (72 - midi) / 24) * 2.2
    const out = ctx.createGain()
    out.gain.setValueAtTime(0, t)
    out.gain.linearRampToValueAtTime(0.085 * vel, t + 0.006)
    out.gain.exponentialRampToValueAtTime(0.0001, t + decay)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.setValueAtTime(Math.min(9000, f * 7), t)
    lp.frequency.exponentialRampToValueAtTime(Math.max(300, f * 1.6), t + decay * 0.6)
    lp.connect(out).connect(this.musicBus)
    const partials: [number, number, OscillatorType][] = this.lite
      ? [[1, 1, 'sine'], [2, 0.32, 'triangle']]
      : [[1, 1, 'sine'], [2, 0.38, 'triangle'], [3.005, 0.12, 'sine'], [4.02, 0.05, 'sine']]
    for (const [mult, amp, type] of partials) {
      const o = ctx.createOscillator()
      o.type = type
      o.frequency.value = f * mult
      const g = ctx.createGain()
      g.gain.value = amp
      o.connect(g).connect(lp)
      o.start(t)
      o.stop(t + decay + 0.05)
    }
  }

  /** Bamboo-flute voice: breathy attack, a glide into the note (gamaka) and delayed vibrato. */
  private flute(t: number, midi: number, dur: number, fromMidi: number) {
    const ctx = this.ctx
    if (!ctx || !this.musicBus) return
    const f = mtof(midi)
    const from = mtof(fromMidi === midi ? midi - 1 : fromMidi)
    const glide = Math.min(0.14, dur * 0.25)
    const end = t + dur
    const out = ctx.createGain()
    out.gain.setValueAtTime(0, t)
    const amp = 0.05 * this.fluteAmp
    out.gain.linearRampToValueAtTime(amp, t + 0.09)
    out.gain.setValueAtTime(amp, Math.max(t + 0.1, end - 0.22))
    out.gain.linearRampToValueAtTime(0.0, end + 0.12)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 3400
    lp.connect(out).connect(this.musicBus)

    const o = ctx.createOscillator()
    o.type = 'sine'
    o.frequency.setValueAtTime(from, t)
    o.frequency.exponentialRampToValueAtTime(f, t + glide)
    const o2 = ctx.createOscillator()
    o2.type = 'sine'
    o2.frequency.setValueAtTime(from * 2, t)
    o2.frequency.exponentialRampToValueAtTime(f * 2, t + glide)
    const g2 = ctx.createGain()
    g2.gain.value = 0.14

    // Vibrato blooms only on longer notes.
    const vib = ctx.createOscillator()
    vib.frequency.value = 5.1
    const vibDepth = ctx.createGain()
    vibDepth.gain.setValueAtTime(0, t)
    if (dur > BEAT * 0.9) vibDepth.gain.linearRampToValueAtTime(f * 0.006, t + Math.min(dur, 0.55))
    vib.connect(vibDepth)
    vibDepth.connect(o.frequency)

    o.connect(lp)
    o2.connect(g2).connect(lp)

    // Breath: band-passed noise, strongest at the attack.
    if (this.noise && !this.lite) {
      const n = ctx.createBufferSource()
      n.buffer = this.noise
      n.loop = true
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = f * 2
      bp.Q.value = 1.6
      const ng = ctx.createGain()
      ng.gain.setValueAtTime(0, t)
      ng.gain.linearRampToValueAtTime(0.022, t + 0.04)
      ng.gain.exponentialRampToValueAtTime(0.004, t + 0.25)
      ng.gain.linearRampToValueAtTime(0, end + 0.1)
      n.connect(bp).connect(ng).connect(out)
      n.start(t, Math.random() * 0.5)
      n.stop(end + 0.15)
    }
    for (const node of [o, o2, vib]) { node.start(t); node.stop(end + 0.15) }
  }

  /** Nylon-string guitar pluck: bright attack, quick decay, a little body resonance. */
  private guitar(t: number, midi: number, vel: number) {
    const ctx = this.ctx
    if (!ctx || !this.musicBus) return
    const f = mtof(midi)
    const decay = 1.1 + Math.max(0, (70 - midi) / 24)
    const out = ctx.createGain()
    out.gain.setValueAtTime(0, t)
    out.gain.linearRampToValueAtTime(0.05 * vel, t + 0.004)
    out.gain.exponentialRampToValueAtTime(0.0001, t + decay)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.Q.value = 1.2
    lp.frequency.setValueAtTime(Math.min(7000, f * 9), t)
    lp.frequency.exponentialRampToValueAtTime(Math.max(400, f * 2), t + 0.35)
    lp.connect(out).connect(this.musicBus)
    for (const [mult, amp, type] of [[1, 1, 'triangle'], [2, 0.3, 'sawtooth']] as const) {
      const o = ctx.createOscillator()
      o.type = type
      o.frequency.value = f * mult
      const g = ctx.createGain()
      g.gain.value = amp * (type === 'sawtooth' ? 0.25 : 1)
      o.connect(g).connect(lp)
      o.start(t)
      o.stop(t + decay + 0.05)
    }
  }

  /** Solo violin: a slow bow, warm body, vibrato that blooms. */
  private violin(t: number, midi: number, dur: number) {
    const ctx = this.ctx
    if (!ctx || !this.musicBus) return
    const f = mtof(midi)
    const end = t + dur
    const out = ctx.createGain()
    out.gain.setValueAtTime(0, t)
    out.gain.linearRampToValueAtTime(0.028, t + 0.35)
    out.gain.setValueAtTime(0.028, Math.max(t + 0.36, end - 0.4))
    out.gain.linearRampToValueAtTime(0, end + 0.3)
    const body = ctx.createBiquadFilter()
    body.type = 'peaking'
    body.frequency.value = 900
    body.gain.value = 5
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 2600
    body.connect(lp).connect(out).connect(this.musicBus)
    const o = ctx.createOscillator()
    o.type = 'sawtooth'
    o.frequency.value = f
    const vib = ctx.createOscillator()
    vib.frequency.value = 5.6
    const vd = ctx.createGain()
    vd.gain.setValueAtTime(0, t)
    vd.gain.linearRampToValueAtTime(f * 0.007, t + Math.min(dur, 0.8))
    vib.connect(vd).connect(o.frequency)
    o.connect(body)
    for (const n of [o, vib]) { n.start(t); n.stop(end + 0.35) }
  }

  private strings(t: number, midi: number, dur: number, amp: number, attack: number) {
    const ctx = this.ctx
    if (!ctx || !this.musicBus) return
    const f = mtof(midi)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(amp, t + attack)
    g.gain.setValueAtTime(amp, t + Math.max(attack, dur - 1.0))
    g.gain.linearRampToValueAtTime(0, t + dur)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.setValueAtTime(700, t)
    lp.frequency.linearRampToValueAtTime(this.finale ? 2200 : 1400, t + attack)
    lp.Q.value = 0.5
    lp.connect(g).connect(this.musicBus)
    const detunes = this.lite ? [0] : [-7, 6]
    for (const d of detunes) {
      const o = ctx.createOscillator()
      o.type = 'sawtooth'
      o.frequency.value = f
      o.detune.value = d
      o.connect(lp)
      o.start(t)
      o.stop(t + dur + 0.05)
    }
  }

  private bell(t: number, midi: number, amp: number, bus: AudioNode) {
    const ctx = this.ctx
    if (!ctx) return
    const f = mtof(midi)
    for (const [mult, a, d] of [[1, 1, 3.2], [2.76, 0.35, 1.6], [5.4, 0.12, 0.8]] as const) {
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = f * mult
      const g = ctx.createGain()
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(amp * a, t + 0.008)
      g.gain.exponentialRampToValueAtTime(0.0001, t + d)
      o.connect(g).connect(bus)
      o.start(t)
      o.stop(t + d + 0.05)
    }
  }

  /** Tanpura-like drone on D and A, softly shimmering. */
  private buildDrone(ctx: AC) {
    if (!this.musicBus) return
    const gain = ctx.createGain()
    gain.gain.value = 0
    gain.gain.setTargetAtTime(0.035, ctx.currentTime, 4)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 900
    lp.Q.value = 0.7
    lp.connect(gain).connect(this.musicBus)
    const nodes: AudioScheduledSourceNode[] = []
    const voices = this.lite ? [38, 45] : [38, 45, 50, 57]
    voices.forEach((m, i) => {
      const o = ctx.createOscillator()
      o.type = 'sawtooth'
      o.frequency.value = mtof(m)
      o.detune.value = (i % 2 ? 3 : -3)
      const g = ctx.createGain()
      g.gain.value = i < 2 ? 0.5 : 0.25
      // each string swells at its own slow rate, like a tanpura being plucked in turn
      const lfo = ctx.createOscillator()
      lfo.frequency.value = 0.11 + i * 0.037
      const lfoG = ctx.createGain()
      lfoG.gain.value = 0.22
      lfo.connect(lfoG).connect(g.gain)
      o.connect(g).connect(lp)
      o.start(); lfo.start()
      nodes.push(o, lfo)
    })
    // the "jawari" buzz: a slowly sweeping resonance
    const sweep = ctx.createOscillator()
    sweep.frequency.value = 0.07
    const sweepG = ctx.createGain()
    sweepG.gain.value = 350
    sweep.connect(sweepG).connect(lp.frequency)
    sweep.start()
    nodes.push(sweep)
    this.drone = { gain, nodes }
  }

  private makeNoise(ctx: AC) {
    const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    return buf
  }

  private impulse(ctx: AC, seconds: number, decay: number) {
    const len = Math.floor(ctx.sampleRate * seconds)
    const buf = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch)
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay)
    }
    return buf
  }
}

export const score = new LoveScore()
