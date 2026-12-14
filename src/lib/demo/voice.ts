'use client';
// The demo's narrator. Every line is a pre-rendered clip (scripts/demo-voice.py, Kokoro) with
// its exact duration in public/demo/voice/manifest.json. A clip is the scene's clock: the player
// starts the clip and the scene's actions together and moves on when both are done, and the
// captions follow the clip's own playback position, so picture, sound and words stay in step.
// Without the clip (not rendered, failed to load, or the browser blocks sound until a click) the
// same clock runs silently for the clip's duration, or for the words at a reading pace: the
// captions keep time and nothing ever falls back to a robotic browser voice.
interface Manifest { engine?: string; voice?: string; lines: Record<string, { file: string; duration: number }> }

export type Book = 'en' | 'hi' | 'stories' | 'stories-hi';
const BOOKS: Record<Book, string> = {
  en: '/demo/voice/manifest.json', hi: '/demo/voice/hi/manifest.json',
  stories: '/demo/stories/manifest.json', 'stories-hi': '/demo/stories/hi/manifest.json',
};

export interface Clip {
  /** resolves when the line has been said (or its silent time has run) */
  done: Promise<void>;
  /** 0 to 1: how far through the line */
  progress: () => number;
}

class Narrator {
  private manifest: Manifest | null = null;
  private loading: Promise<void> | null = null;
  private loadedFor: string | null = null;
  private audio = new Map<string, HTMLAudioElement>();
  private current: { el: HTMLAudioElement | null; dur: number; startedAt: number; pausedAt: number | null; pausedFor: number; resolve: () => void; timer: number } | null = null;
  muted = false;
  /** playback speed: the clip plays faster or slower, pitch kept, and the scene's clock follows */
  rate = 1;
  /** true once a clip has really played aloud; false when the browser blocked sound */
  audible: boolean | null = null;

  /** Fetch the manifest for a book of narration and start loading every clip, so no line waits on
   *  the network: the demo ('en', or 'hi' for its Hindi narration) or the scenarios ('stories',
   *  'stories-hi'). One book is loaded at a time. */
  load(voice: Book = 'en') {
    if (this.loading && this.loadedFor === voice) return this.loading;
    this.stop();
    this.loadedFor = voice;
    this.manifest = null;
    this.audio.clear();
    this.loading = (async () => {
      try {
        const r = await fetch(BOOKS[voice], { cache: 'no-cache' });
        if (!r.ok) return;
        this.manifest = (await r.json()) as Manifest;
        for (const [id, l] of Object.entries(this.manifest.lines)) {
          const a = new Audio(l.file);
          a.preload = 'auto';
          this.audio.set(id, a);
        }
      } catch { /* no narration: the clock runs silently */ }
    })();
    return this.loading;
  }

  get hasVoice() { return !!this.manifest && Object.keys(this.manifest.lines).length > 0; }
  /** the book whose clips are loaded (or loading) */
  get book() { return this.loadedFor; }

  /** How long a line lasts: the clip's measured length, else a reading pace for its words. */
  duration(id: string, text: string) {
    return this.manifest?.lines[id]?.duration ?? Math.max(2.4, text.split(/\s+/).length / 2.6 + 0.6);
  }

  play(id: string, text: string): Clip {
    this.stop();
    const dur = this.duration(id, text) / this.rate;
    const el = this.muted ? null : this.audio.get(id) ?? null;
    let resolve!: () => void;
    const done = new Promise<void>((r) => { resolve = r; });
    const cur = { el, dur, startedAt: performance.now(), pausedAt: null as number | null, pausedFor: 0, resolve, timer: 0 };
    this.current = cur;
    const finish = () => { if (this.current === cur) { window.clearTimeout(cur.timer); this.current = null; } resolve(); };
    // the silent clock: also a safety net if a clip never reports its end
    const arm = (ms: number) => { window.clearTimeout(cur.timer); cur.timer = window.setTimeout(finish, ms); };
    arm(dur * 1000 + 600);
    if (el) {
      el.currentTime = 0;
      el.playbackRate = this.rate;
      el.preservesPitch = true;
      el.onended = finish;
      el.play().then(() => { this.audible = true; }).catch(() => { this.audible = false; cur.el = null; });
    }
    const progress = () => {
      if (cur.el && !cur.el.paused && cur.el.duration) return Math.min(1, cur.el.currentTime / cur.el.duration);
      const now = cur.pausedAt ?? performance.now();
      return Math.min(1, (now - cur.startedAt - cur.pausedFor) / (dur * 1000));
    };
    return { done, progress };
  }

  pause() {
    const c = this.current;
    if (!c || c.pausedAt !== null) return;
    c.pausedAt = performance.now();
    window.clearTimeout(c.timer);
    c.el?.pause();
  }

  resume() {
    const c = this.current;
    if (!c || c.pausedAt === null) return;
    c.pausedFor += performance.now() - c.pausedAt;
    c.pausedAt = null;
    const left = c.dur * 1000 - (performance.now() - c.startedAt - c.pausedFor);
    c.timer = window.setTimeout(() => { if (this.current === c) this.current = null; c.resolve(); }, Math.max(0, left) + 600);
    c.el?.play().catch(() => { c.el = null; });
  }

  /** End the current line now (skip). */
  skip() { const c = this.current; if (!c) return; c.el?.pause(); window.clearTimeout(c.timer); this.current = null; c.resolve(); }

  stop() { const c = this.current; if (!c) return; c.el?.pause(); window.clearTimeout(c.timer); this.current = null; c.resolve(); }

  /** Change speed mid-line: the clip and the silent clock both follow. */
  setRate(r: number) {
    const c = this.current;
    if (c) {
      const done = (performance.now() - c.startedAt - c.pausedFor) / (c.dur * 1000);
      const leftAt = (1 - Math.min(1, done)) * c.dur * this.rate / r;
      c.dur = c.dur * this.rate / r;
      c.startedAt = performance.now() - done * c.dur * 1000 - c.pausedFor;
      if (c.el) c.el.playbackRate = r;
      if (c.pausedAt === null) { window.clearTimeout(c.timer); const cc = c; c.timer = window.setTimeout(() => { if (this.current === cc) this.current = null; cc.resolve(); }, leftAt * 1000 + 600); }
    }
    this.rate = r;
  }

  setMuted(m: boolean) {
    this.muted = m;
    const c = this.current;
    if (c?.el) c.el.muted = m;
  }
}

let narrator: Narrator | null = null;
export const getNarrator = () => (narrator ??= new Narrator());
