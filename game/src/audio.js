// SKYHAUL RIDGE — procedural sound, no audio files.
// A two-oscillator engine note that follows the throttle, wind noise
// that follows the airspeed, a soft chime through a ring and a dull
// thud on touchdown. Everything is synthesised with WebAudio and only
// starts after the first user gesture, as browsers require.

export function createAudio() {
  let ctx = null;
  let engineOsc = null, engineOsc2 = null, engineGain = null;
  let windSource = null, windGain = null, windFilter = null;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch { return false; }
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc2 = ctx.createOscillator();
    engineOsc2.type = 'square';
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineOsc.connect(engineFilter);
    engineOsc2.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
    engineOsc2.start();

    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    windSource = ctx.createBufferSource();
    windSource.buffer = buffer;
    windSource.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 600;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(ctx.destination);
    windSource.start();
    return true;
  }

  // Called every frame with the plane's state; gains are kept tiny —
  // this is a cockpit murmur, not a concert.
  function update(plane, running) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const rpm = 40 + plane.throttle * 55 + plane.speed * 0.12;
    engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
    engineOsc2.frequency.setTargetAtTime(rpm * 1.5 + 3, t, 0.08);
    engineGain.gain.setTargetAtTime(running ? 0.028 + plane.throttle * 0.03 : 0, t, 0.1);
    windFilter.frequency.setTargetAtTime(300 + plane.speed * 14, t, 0.1);
    windGain.gain.setTargetAtTime(running ? Math.min(0.05, plane.speed * 0.0007) : 0, t, 0.1);
  }

  function blip(freq, dur, gain, type = 'sine', when = 0) {
    if (!ensure()) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime + when);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + when + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(ctx.currentTime + when);
    osc.stop(ctx.currentTime + when + dur);
  }

  return {
    ensure,
    update,
    ring() { blip(880, 0.16, 0.06); blip(1318, 0.22, 0.05, 'sine', 0.07); },
    miss() { blip(196, 0.25, 0.05, 'triangle'); },
    stall() { blip(220, 0.12, 0.045, 'square'); },
    touchdown(hard) { blip(hard ? 70 : 95, 0.3, 0.09, 'sine'); },
    crash() { blip(55, 0.7, 0.12, 'sawtooth'); blip(38, 0.9, 0.1, 'square', 0.05); },
  };
}
