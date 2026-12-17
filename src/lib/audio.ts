/**
 * Procedural atmospheric sound via Web Audio — no audio files to download.
 * The AudioContext is only created inside a user gesture (autoplay-policy safe).
 */
type AC = AudioContext

class DreamAudio {
  private ctx: AC | null = null
  private master: GainNode | null = null
  private reverb: ConvolverNode | null = null
  private padGain: GainNode | null = null
  private padFilter: BiquadFilterNode | null = null
  private windGain: GainNode | null = null
  private windFilter: BiquadFilterNode | null = null
  private muted = true
  private musicOn = true
  private musicBus: GainNode | null = null
  private noiseBuf: AudioBuffer | null = null
  private lastWind = -1
  private nodes: AudioScheduledSourceNode[] = []
  /** Bumped by release(), so timers from a released context stop rescheduling. */
  private generation = 0

  get started() { return this.ctx !== null }

  /** Call from a pointer/keyboard handler. Safe to call repeatedly. */
  start(muted: boolean, musicOn = this.musicOn) {
    this.muted = muted
    this.musicOn = musicOn
    if (this.ctx) { this.applyMute(); void this.ctx.resume(); return }
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return
    const ctx = new Ctor()
    this.ctx = ctx

    this.master = ctx.createGain()
    this.master.gain.value = 0
    this.master.connect(ctx.destination)

    this.reverb = ctx.createConvolver()
    this.reverb.buffer = this.impulse(ctx, 4.5, 2.6)
    const wet = ctx.createGain()
    wet.gain.value = 0.55
    this.reverb.connect(wet).connect(this.master)

    // Music (pad + generative melody) gets its own bus so it can be toggled separately from effects.
    this.musicBus = ctx.createGain()
    this.musicBus.gain.value = this.musicOn ? 1 : 0
    this.musicBus.connect(this.master)
    this.musicBus.connect(this.reverb)
    this.noiseBuf = this.makeNoise(ctx)
    this.buildPad(ctx)
    this.scheduleMelody()
    this.buildWind(ctx)
    this.applyMute()
    void ctx.resume()
  }

  setMuted(muted: boolean) {
    this.muted = muted
    this.applyMute()
  }

  private applyMute() {
    if (!this.ctx || !this.master) return
    const t = this.ctx.currentTime
    this.master.gain.cancelScheduledValues(t)
    this.master.gain.setTargetAtTime(this.muted ? 0 : 0.8, t, this.muted ? 0.15 : 1.2)
  }

  setMusic(on: boolean) {
    this.musicOn = on
    if (!this.ctx || !this.musicBus) return
    this.musicBus.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, on ? 1.5 : 0.3)
  }

  private makeNoise(ctx: AC) {
    const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    return buf
  }

  /** Generative, slowly wandering melody in D major pentatonic — original, royalty-free by construction. */
  private scheduleMelody() {
    const notes = [587.33, 659.25, 739.99, 880, 987.77, 1174.66, 1318.51, 1479.98]
    let idx = 3
    const gen = this.generation
    const step = () => {
      const ctx = this.ctx
      if (!ctx || !this.musicBus || gen !== this.generation) return
      if (ctx.state === 'running' && this.musicOn && !this.muted) {
        idx = Math.max(0, Math.min(notes.length - 1, idx + [-2, -1, -1, 1, 1, 2][(Math.random() * 6) | 0]))
        const voices = Math.random() < 0.25 ? [notes[idx], notes[Math.max(0, idx - 2)] / 2] : [notes[idx] / 2]
        voices.forEach((f, i) => {
          const t = ctx.currentTime + i * 0.04
          const o = ctx.createOscillator()
          o.type = i === 0 ? 'sine' : 'triangle'
          o.frequency.value = f
          const g = ctx.createGain()
          g.gain.setValueAtTime(0, t)
          g.gain.linearRampToValueAtTime(0.045, t + 0.6)
          g.gain.exponentialRampToValueAtTime(0.0001, t + 5.5)
          o.connect(g).connect(this.musicBus!)
          o.start(t)
          o.stop(t + 5.6)
        })
      }
      window.setTimeout(step, 2200 + Math.random() * 2600)
    }
    window.setTimeout(step, 4000)
  }

  /** Soft papery wing-beats: a short train of filtered noise taps. */
  flutter(volume = 1) {
    if (!this.ctx || this.muted || !this.noiseBuf) return
    const ctx = this.ctx
    for (let k = 0; k < 9; k++) {
      const t = ctx.currentTime + k * 0.055
      const src = ctx.createBufferSource()
      src.buffer = this.noiseBuf
      const f = ctx.createBiquadFilter()
      f.type = 'bandpass'
      f.frequency.value = 1800 + Math.random() * 900
      f.Q.value = 1.2
      const g = ctx.createGain()
      const peak = 0.05 * volume * (1 - k / 10)
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(peak, t + 0.008)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045)
      src.connect(f).connect(g)
      g.connect(this.master!)
      src.start(t, Math.random() * 0.5, 0.06)
    }
  }

  /** Airy whoosh for transitions: a noise sweep through a moving band-pass filter. */
  whoosh(seconds = 1.6) {
    if (!this.ctx || this.muted || !this.noiseBuf) return
    const ctx = this.ctx
    const t = ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuf
    src.loop = true
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.Q.value = 0.9
    f.frequency.setValueAtTime(250, t)
    f.frequency.exponentialRampToValueAtTime(2600, t + seconds * 0.7)
    f.frequency.exponentialRampToValueAtTime(600, t + seconds)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.16, t + seconds * 0.6)
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds)
    src.connect(f).connect(g)
    g.connect(this.master!)
    g.connect(this.reverb!)
    src.start(t)
    src.stop(t + seconds + 0.05)
  }

  /**
   * Hand the soundscape over to the next chapter: fade everything out, then close the context.
   * A later start() (e.g. replaying the entrance) builds a fresh one.
   */
  release(seconds = 2.5) {
    const ctx = this.ctx
    if (!ctx || !this.master) return
    this.generation++
    const t = ctx.currentTime
    this.master.gain.cancelScheduledValues(t)
    this.master.gain.setValueAtTime(this.master.gain.value, t)
    this.master.gain.linearRampToValueAtTime(0, t + seconds)
    this.ctx = null
    this.master = this.reverb = this.padGain = this.padFilter = this.windGain = this.windFilter = this.musicBus = null
    this.noiseBuf = null
    this.lastWind = -1
    const nodes = this.nodes
    this.nodes = []
    window.setTimeout(() => {
      nodes.forEach((n) => { try { n.stop() } catch { /* already stopped */ } })
      void ctx.close().catch(() => undefined)
    }, seconds * 1000 + 100)
  }

  suspend() { void this.ctx?.suspend() }
  resume() { if (this.ctx && !this.muted) void this.ctx.resume() }

  private impulse(ctx: AC, seconds: number, decay: number) {
    const rate = ctx.sampleRate
    const len = Math.floor(rate * seconds)
    const buf = ctx.createBuffer(2, len, rate)
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch)
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay)
    }
    return buf
  }

  private buildPad(ctx: AC) {
    // Dmaj9-ish voicing, gently detuned pairs.
    const freqs = [73.42, 146.83, 220.0, 277.18, 329.63, 440.0]
    this.padFilter = ctx.createBiquadFilter()
    this.padFilter.type = 'lowpass'
    this.padFilter.frequency.value = 700
    this.padFilter.Q.value = 0.6
    this.padGain = ctx.createGain()
    this.padGain.gain.value = 0.0
    this.padFilter.connect(this.padGain)
    this.padGain.connect(this.musicBus!)

    freqs.forEach((f, i) => {
      for (const detune of [-6, 7]) {
        const o = ctx.createOscillator()
        o.type = i < 2 ? 'sine' : 'triangle'
        o.frequency.value = f
        o.detune.value = detune
        const g = ctx.createGain()
        g.gain.value = (i < 2 ? 0.09 : 0.035) / (1 + i * 0.15)
        o.connect(g).connect(this.padFilter!)
        o.start()
        this.nodes.push(o)
      }
    })
    // Slow breathing on the filter.
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.05
    const lfoGain = ctx.createGain()
    lfoGain.gain.value = 320
    lfo.connect(lfoGain).connect(this.padFilter.frequency)
    lfo.start()
    this.nodes.push(lfo)
    this.padGain.gain.setTargetAtTime(0.55, ctx.currentTime, 3)
  }

  private buildWind(ctx: AC) {
    const len = ctx.sampleRate * 2
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = buf.getChannelData(0)
    let last = 0
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5 }
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.loop = true
    this.windFilter = ctx.createBiquadFilter()
    this.windFilter.type = 'bandpass'
    this.windFilter.frequency.value = 400
    this.windFilter.Q.value = 0.7
    this.windGain = ctx.createGain()
    this.windGain.gain.value = 0
    src.connect(this.windFilter).connect(this.windGain)
    this.windGain.connect(this.master!)
    this.windGain.connect(this.reverb!)
    src.start()
    this.nodes.push(src)
  }

  /** 0..1 — rushing air during the fall. */
  setWind(intensity: number) {
    if (!this.ctx || !this.windGain || !this.windFilter) return
    if (Math.abs(intensity - this.lastWind) < 0.02) return
    this.lastWind = intensity
    const t = this.ctx.currentTime
    this.windGain.gain.setTargetAtTime(intensity * 0.5, t, 0.25)
    this.windFilter.frequency.setTargetAtTime(300 + intensity * 900, t, 0.3)
  }

  /** 0..1 — brightness of the pad per scene. */
  setBrightness(v: number) {
    if (!this.ctx || !this.padFilter) return
    this.padFilter.frequency.setTargetAtTime(500 + v * 1400, this.ctx.currentTime, 2)
  }

  /** Crystalline chime. `kind` picks the voicing. */
  chime(kind: 'touch' | 'pulse' | 'butterfly' | 'reveal' = 'touch') {
    if (!this.ctx || this.muted) return
    const ctx = this.ctx
    const scale = [587.33, 659.25, 739.99, 880, 987.77, 1174.66, 1318.51, 1479.98]
    const notes =
      kind === 'pulse' ? [293.66, 440, 587.33, 880, 1174.66]
      : kind === 'reveal' ? [440, 554.37, 659.25, 880, 1108.73, 1318.51]
      : kind === 'butterfly' ? [scale[(Math.random() * scale.length) | 0], scale[(Math.random() * scale.length) | 0] * 1.5]
      : [scale[(Math.random() * 4) | 0] * 2]
    notes.forEach((f, i) => {
      const t = ctx.currentTime + i * (kind === 'reveal' ? 0.18 : 0.07)
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = f
      const g = ctx.createGain()
      const peak = kind === 'pulse' ? 0.12 : 0.07
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(peak, t + 0.015)
      g.gain.exponentialRampToValueAtTime(0.0001, t + (kind === 'pulse' ? 4 : 2.4))
      o.connect(g)
      g.connect(this.master!)
      g.connect(this.reverb!)
      o.start(t)
      o.stop(t + 4.2)
    })
  }

  /** Glittering shimmer: a cloud of tiny, very high sine pings (the wing particles). */
  sparkle(seconds = 3) {
    if (!this.ctx || this.muted) return
    const ctx = this.ctx
    const notes = [1174.66, 1318.51, 1479.98, 1760, 1975.53, 2349.32, 2637.02]
    const n = Math.round(seconds * 16)
    for (let i = 0; i < n; i++) {
      const t = ctx.currentTime + Math.pow(i / n, 1.4) * seconds + Math.random() * 0.05
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = notes[(Math.random() * notes.length) | 0] * (Math.random() < 0.2 ? 2 : 1)
      const g = ctx.createGain()
      const peak = 0.018 * (1 - (i / n) * 0.6)
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(peak, t + 0.006)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5 + Math.random() * 0.6)
      o.connect(g)
      g.connect(this.reverb!)
      g.connect(this.master!)
      o.start(t)
      o.stop(t + 1.3)
    }
  }

  /**
   * Emotional reveal cue on the music bus (so the Music toggle controls it): a warm string-like
   * progression with a slow bell melody. Composed procedurally here — original and royalty-free.
   */
  theme() {
    if (!this.ctx || !this.musicBus) return
    const ctx = this.ctx
    const bus = this.musicBus
    // D - Bm - G - A - D (add9), 3.6 s per chord.
    const chords = [[146.83, 220, 293.66, 369.99, 440], [123.47, 185, 246.94, 293.66, 369.99], [98, 146.83, 196, 246.94, 293.66], [110, 164.81, 220, 277.18, 329.63], [146.83, 220, 293.66, 329.63, 440]]
    const melody = [[0, 739.99], [1.8, 659.25], [3.6, 587.33], [5.4, 554.37], [7.2, 493.88], [9.0, 587.33], [10.8, 659.25], [12.6, 554.37], [14.4, 587.33], [15.6, 739.99], [16.8, 880]]
    const start = ctx.currentTime + 0.1
    const len = 3.6
    chords.forEach((chord, ci) => {
      const t = start + ci * len
      const last = ci === chords.length - 1
      const dur = last ? len * 2.2 : len + 1.2
      chord.forEach((f, k) => {
        for (const det of [-6, 6]) {
          const o = ctx.createOscillator()
          o.type = 'sawtooth'
          o.frequency.value = f
          o.detune.value = det + (k - 2) * 1.5
          const flt = ctx.createBiquadFilter()
          flt.type = 'lowpass'
          flt.frequency.setValueAtTime(500, t)
          flt.frequency.linearRampToValueAtTime(1100 + ci * 160, t + len * 0.6)
          flt.Q.value = 0.4
          const g = ctx.createGain()
          const peak = 0.011 * (k === 0 ? 1.4 : 1)
          g.gain.setValueAtTime(0, t)
          g.gain.linearRampToValueAtTime(peak, t + 1.2)
          g.gain.setValueAtTime(peak, t + dur - 1.4)
          g.gain.linearRampToValueAtTime(0, t + dur)
          o.connect(flt).connect(g).connect(bus)
          o.start(t)
          o.stop(t + dur + 0.05)
        }
      })
    })
    melody.forEach(([at, f]) => {
      const t = start + 1.2 + at
      for (const [mult, amp] of [[1, 0.05], [2, 0.012], [3.01, 0.006]] as const) {
        const o = ctx.createOscillator()
        o.type = 'sine'
        o.frequency.value = f * mult
        const g = ctx.createGain()
        g.gain.setValueAtTime(0, t)
        g.gain.linearRampToValueAtTime(amp, t + 0.02)
        g.gain.exponentialRampToValueAtTime(0.0001, t + 3.2)
        o.connect(g).connect(bus)
        o.start(t)
        o.stop(t + 3.3)
      }
    })
  }

  /** Low swell used for the light pulse and final transition. */
  swell(seconds = 2.5) {
    if (!this.ctx || this.muted) return
    const ctx = this.ctx
    const t = ctx.currentTime
    const o = ctx.createOscillator()
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(55, t)
    o.frequency.exponentialRampToValueAtTime(110, t + seconds)
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.setValueAtTime(120, t)
    f.frequency.exponentialRampToValueAtTime(2400, t + seconds)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.12, t + seconds * 0.7)
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds * 1.6)
    o.connect(f).connect(g)
    g.connect(this.reverb!)
    g.connect(this.master!)
    o.start(t)
    o.stop(t + seconds * 1.7)
  }
}

export const audio = new DreamAudio()
