// audio.js — every sound is synthesised with WebAudio: no audio files.
// A sawtooth engine whose pitch follows speed, filtered noise for rain and
// skids, and short beeps for the countdown and the lap chime.

export function makeAudio() {
  const audio = {
    ctx: null, master: null, engineOsc: null, engineGain: null,
    engineFilter: null, skidGain: null, rainGain: null, muted: false,
    started: false,
  };

  audio.ensure = function ensure() {
    if (audio.started) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audio.ctx = new Ctx();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = 0.5;
      audio.master.connect(audio.ctx.destination);

      audio.engineOsc = audio.ctx.createOscillator();
      audio.engineOsc.type = 'sawtooth';
      audio.engineOsc.frequency.value = 60;
      audio.engineFilter = audio.ctx.createBiquadFilter();
      audio.engineFilter.type = 'lowpass';
      audio.engineFilter.frequency.value = 700;
      audio.engineGain = audio.ctx.createGain();
      audio.engineGain.gain.value = 0;
      audio.engineOsc.connect(audio.engineFilter);
      audio.engineFilter.connect(audio.engineGain);
      audio.engineGain.connect(audio.master);
      audio.engineOsc.start();

      // One shared noise buffer feeds both the skid and the rain.
      const len = audio.ctx.sampleRate * 2;
      const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = (filterType, freq) => {
        const src = audio.ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const filt = audio.ctx.createBiquadFilter();
        filt.type = filterType;
        filt.frequency.value = freq;
        const gain = audio.ctx.createGain();
        gain.gain.value = 0;
        src.connect(filt);
        filt.connect(gain);
        gain.connect(audio.master);
        src.start();
        return gain;
      };
      audio.skidGain = noise('bandpass', 900);
      audio.rainGain = noise('highpass', 3200);
      audio.rainGain.gain.value = 0.035;
      audio.started = true;
    } catch {
      // Sound is garnish: a browser without WebAudio still plays the game.
      audio.started = false;
    }
  };

  audio.update = function update(speed, topSpeed, drifting, racing) {
    if (!audio.started || audio.muted) return;
    const t = audio.ctx.currentTime;
    const rev = 55 + (Math.abs(speed) / topSpeed) * 165;
    audio.engineOsc.frequency.setTargetAtTime(rev, t, 0.06);
    audio.engineFilter.frequency.setTargetAtTime(500 + (Math.abs(speed) / topSpeed) * 2200, t, 0.1);
    audio.engineGain.gain.setTargetAtTime(racing ? 0.055 : 0.02, t, 0.1);
    audio.skidGain.gain.setTargetAtTime(drifting ? 0.075 : 0, t, 0.05);
  };

  audio.beep = function beep(freq, ms) {
    if (!audio.started || audio.muted) return;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.16, audio.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.ctx.currentTime + ms / 1000);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start();
    osc.stop(audio.ctx.currentTime + ms / 1000);
  };

  audio.toggleMute = function toggleMute() {
    audio.muted = !audio.muted;
    if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
    return audio.muted;
  };

  return audio;
}
