'use client';
// A recording from the microphone with the phone's own processing switched off (echo
// cancellation, noise suppression and automatic gain would each reshape the machine's sound
// between clips). Reports the level as it goes, for the meter, and hands out an analyser for the
// live print.
export interface Recording { x: Float32Array; sr: number }
export interface Recorder { done: Promise<Recording>; cancel: () => void; analyser: AnalyserNode; seconds: number }

export async function record(seconds: number, onLevel: (rms: number, elapsed: number) => void): Promise<Recorder> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
  const { audio } = await import('@/lib/audio/context');
  const { ctx } = audio();
  if (ctx.state === 'suspended') await ctx.resume();
  const src = ctx.createMediaStreamSource(stream);
  const node = ctx.createScriptProcessor(4096, 1, 1);
  const mute = ctx.createGain();
  mute.gain.value = 0;
  // a tap for the picture only: the recording itself is the raw samples below
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 8192; analyser.smoothingTimeConstant = 0.15;
  analyser.minDecibels = -105; analyser.maxDecibels = -25;
  const chunks: Float32Array[] = [];
  let got = 0, stopped = false;
  const need = Math.round(seconds * ctx.sampleRate);
  let finish: (r: Recording) => void = () => {}, fail: (e: Error) => void = () => {};
  const done = new Promise<Recording>((ok, no) => { finish = ok; fail = no; });
  const stop = () => {
    if (stopped) return;
    stopped = true;
    node.onaudioprocess = null;
    try { src.disconnect(); node.disconnect(); mute.disconnect(); analyser.disconnect(); } catch { /* already */ }
    stream.getTracks().forEach((t) => t.stop());
  };
  node.onaudioprocess = (e) => {
    if (stopped) return;
    const d = new Float32Array(e.inputBuffer.getChannelData(0));
    chunks.push(d);
    got += d.length;
    let ss = 0;
    for (const v of d) ss += v * v;
    onLevel(Math.sqrt(ss / d.length), got / ctx.sampleRate);
    if (got >= need) {
      stop();
      const x = new Float32Array(need);
      let o = 0;
      for (const c of chunks) { const take = Math.min(c.length, need - o); x.set(c.subarray(0, take), o); o += take; if (o >= need) break; }
      finish({ x, sr: ctx.sampleRate });
    }
  };
  src.connect(node).connect(mute).connect(ctx.destination);
  src.connect(analyser);
  // a track that ends (the mic unplugged, permission revoked) ends the recording with an error
  stream.getTracks().forEach((t) => t.addEventListener('ended', () => { if (!stopped) { stop(); fail(new Error('the microphone stopped')); } }));
  return { done, analyser, seconds, cancel: () => { if (!stopped) { stop(); fail(new Error('cancelled')); } } };
}
