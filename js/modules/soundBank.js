// Procedural classroom-friendly WAV sound effects (7 presets) + royalty-free looping BGM pack (5 presets), 0KB external assets.
(() => {
  const Y = window.YVM;
  const SFX_RATE = 22050;
  const BGM_RATE = 16000;
  const sfxCache = new Map();
  const bgmCache = new Map();
  let previewAudio = null;

  function encodeWavBase64(samples, sampleRate) {
    const len = samples.length;
    const buffer = new ArrayBuffer(44 + len * 2);
    const view = new DataView(buffer);
    const writeStr = (off, str) => { for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i)); };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + len * 2, true);
    writeStr(8, 'WAVEfmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, len * 2, true);
    for (let i = 0; i < len; i++) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(44 + i * 2, s < 0 ? s * 32768 : s * 32767, true);
    }
    const bytes = new Uint8Array(buffer);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 8192) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
    }
    return 'data:audio/wav;base64,' + btoa(bin);
  }

  function renderTone(durationSec, fn, sampleRate = SFX_RATE) {
    const total = Math.floor(sampleRate * durationSec);
    const out = new Float32Array(total);
    for (let i = 0; i < total; i++) out[i] = fn(i / sampleRate, i / total);
    return encodeWavBase64(out, sampleRate);
  }

  function synthNotes(notes, durationSec) {
    return renderTone(durationSec, t => {
      let sum = 0;
      for (const [start, len, freq, vol = 0.25] of notes) {
        if (t < start || t > start + len) continue;
        const local = t - start;
        const env = Math.min(1, local / 0.012) * Math.exp(-local * (4.5 / len));
        sum += (Math.sin(2 * Math.PI * freq * local) + 0.25 * Math.sin(4 * Math.PI * freq * local)) * env * vol;
      }
      return sum;
    }, SFX_RATE);
  }

  const SFX_PRESETS = [
    { id: 'chime', label: '맑은 차임벨 (도입·안내)', build: () => synthNotes([[0, 0.55, 587.33, 0.28], [0.1, 0.65, 880, 0.24]], 0.8) },
    { id: 'dingdong', label: '정답 딩동 (기능 강조)', build: () => synthNotes([[0, 0.35, 659.25, 0.28], [0.16, 0.55, 1046.5, 0.28]], 0.75) },
    {
      id: 'pop', label: '경쾌한 팝 (화면 전환)',
      build: () => renderTone(0.22, t => {
        const freq = 260 + 520 * Math.exp(-t * 22);
        const env = Math.min(1, t / 0.008) * Math.exp(-t * 18);
        return Math.sin(2 * Math.PI * freq * t) * env * 0.42;
      })
    },
    {
      id: 'whoosh', label: '부드러운 스우시 (슬라이드)',
      build: () => {
        let lp = 0, seed = 1337;
        const rand = () => { seed = (seed * 16807) % 2147483647; return (seed / 1073741823.5) - 1; };
        return renderTone(0.45, (_, p) => {
          const cutoff = 0.04 + 0.18 * Math.sin(Math.PI * p);
          lp += cutoff * (rand() - lp);
          return lp * Math.sin(Math.PI * p) ** 2 * 0.55;
        });
      }
    },
    { id: 'sparkle', label: '반짝임 멜로디 (가치·감동)', build: () => synthNotes([[0, 0.3, 523.25, 0.22], [0.09, 0.35, 659.25, 0.22], [0.18, 0.4, 783.99, 0.24], [0.27, 0.55, 1046.5, 0.26]], 0.85) },
    {
      id: 'pageTurn', label: '책장 넘김 (설명·흐름)',
      build: () => {
        let prev = 0, seed = 4242;
        const rand = () => { seed = (seed * 16807) % 2147483647; return (seed / 1073741823.5) - 1; };
        return renderTone(0.32, (_, p) => {
          const n = rand(), hp = n - prev * 0.82; prev = n;
          return hp * Math.sin(Math.PI * p) * Math.exp(-p * 2.2) * 0.24;
        });
      }
    },
    { id: 'fanfare', label: '마무리 팡파레 (엔딩·CTA)', build: () => synthNotes([[0, 0.25, 523.25, 0.22], [0.12, 0.25, 659.25, 0.22], [0.24, 0.3, 783.99, 0.24], [0.36, 0.7, 1046.5, 0.28], [0.36, 0.7, 783.99, 0.16]], 1.1) }
  ];

  // Musical loop builder (seamless 8-second PCM WAV loops)
  const midiFreq = n => 440 * Math.pow(2, (n - 69) / 12);

  function buildBgmLoop({ bpm, bars = 4, chords, arp, bass, voice = 'piano', pulse = 0 }) {
    const beatSec = 60 / bpm;
    const totalSec = bars * 4 * beatSec;
    const total = Math.floor(BGM_RATE * totalSec);
    const out = new Float32Array(total);
    const addNote = (startSec, durSec, midi, vol, type) => {
      const s0 = Math.floor(startSec * BGM_RATE);
      const count = Math.floor(durSec * BGM_RATE);
      const freq = midiFreq(midi);
      for (let i = 0; i < count; i++) {
        const idx = (s0 + i) % total;
        const lt = i / BGM_RATE;
        const attack = Math.min(1, lt / (type === 'pad' ? 0.12 : 0.014));
        const release = Math.exp(-lt * (type === 'pad' ? 1.4 : type === 'chip' ? 5.5 : 3.2));
        let w = 0;
        if (type === 'chip') {
          const ph = (freq * lt) % 1;
          w = (ph < 0.25 ? 1 : -1) * 0.55 + Math.sin(2 * Math.PI * freq * lt) * 0.45;
        } else if (type === 'pluck') {
          w = Math.sin(2 * Math.PI * freq * lt) + 0.4 * Math.sin(4 * Math.PI * freq * lt) * Math.exp(-lt * 8) + 0.15 * Math.sin(6 * Math.PI * freq * lt) * Math.exp(-lt * 12);
        } else if (type === 'pad') {
          w = Math.sin(2 * Math.PI * freq * lt) + 0.22 * Math.sin(4 * Math.PI * freq * lt);
        } else {
          w = Math.sin(2 * Math.PI * freq * lt) + 0.3 * Math.sin(4 * Math.PI * freq * lt) * Math.exp(-lt * 4) + 0.1 * Math.sin(6 * Math.PI * freq * lt) * Math.exp(-lt * 7);
        }
        out[idx] += w * attack * release * vol;
      }
    };

    for (let bar = 0; bar < bars; bar++) {
      const barStart = bar * 4 * beatSec;
      const chord = chords[bar % chords.length];
      // Warm pad chord
      chord.forEach(note => addNote(barStart, 3.9 * beatSec, note, 0.07, 'pad'));
      // Bass foundation
      if (bass) {
        const root = bass[bar % bass.length];
        addNote(barStart, 1.8 * beatSec, root, 0.13, voice === 'chip' ? 'chip' : 'pad');
        addNote(barStart + 2 * beatSec, 1.8 * beatSec, root + (bar % 2 ? 7 : 0), 0.1, voice === 'chip' ? 'chip' : 'pad');
      }
      // Arpeggio / melody
      for (let step = 0; step < 8; step++) {
        const idx = arp[step % arp.length];
        if (idx < 0) continue;
        const note = chord[idx % chord.length] + (idx >= chord.length ? 12 : 0);
        addNote(barStart + step * 0.5 * beatSec, 0.65 * beatSec, note, voice === 'chip' ? 0.08 : 0.12, voice);
      }
      // Soft rhythmic pulse
      if (pulse > 0) {
        for (let b = 0; b < 4; b++) {
          const s0 = Math.floor((barStart + b * beatSec) * BGM_RATE);
          const len = Math.floor(0.08 * BGM_RATE);
          for (let i = 0; i < len; i++) {
            const lt = i / BGM_RATE;
            const env = Math.exp(-lt * 38);
            const f = b % 2 === 0 ? 110 * Math.exp(-lt * 18) + 42 : 240;
            out[(s0 + i) % total] += Math.sin(2 * Math.PI * f * lt) * env * pulse;
          }
        }
      }
    }

    // Soft limiter + micro edge fade for clickless seamless loop
    const fade = Math.min(240, Math.floor(total * 0.01));
    for (let i = 0; i < total; i++) {
      let v = Math.tanh(out[i] * 1.15) * 0.72;
      if (i < fade) v *= i / fade;
      else if (i > total - fade) v *= (total - i) / fade;
      out[i] = v;
    }
    return encodeWavBase64(out, BGM_RATE);
  }

  const BGM_PRESETS = [
    {
      id: 'bright-piano',
      label: '밝은 교실 피아노 (교육·모험 추천)',
      build: () => buildBgmLoop({ bpm: 112, chords: [[60, 64, 67], [65, 69, 72], [67, 71, 74], [60, 64, 67]], bass: [48, 53, 55, 48], arp: [0, 1, 2, 3, 2, 1, 2, 3], voice: 'piano', pulse: 0.09 })
    },
    {
      id: 'calm-lofi',
      label: '차분한 스터디 로파이 (미니멀·감동 추천)',
      build: () => buildBgmLoop({ bpm: 84, chords: [[60, 64, 67, 71], [57, 60, 64, 67], [62, 65, 69, 72], [55, 59, 62, 65]], bass: [48, 45, 50, 43], arp: [0, -1, 2, 1, -1, 3, 2, -1], voice: 'pad', pulse: 0.06 })
    },
    {
      id: 'energetic-synth',
      label: '경쾌한 모던 신스 (IT·AI·홍보 추천)',
      build: () => buildBgmLoop({ bpm: 120, chords: [[62, 66, 69], [59, 62, 66], [55, 59, 62], [57, 61, 64]], bass: [50, 47, 43, 45], arp: [0, 2, 1, 3, 0, 2, 3, 2], voice: 'piano', pulse: 0.14 })
    },
    {
      id: 'warm-acoustic',
      label: '따뜻한 어쿠스틱 멜로디 (전통·이야기 추천)',
      build: () => buildBgmLoop({ bpm: 96, chords: [[60, 62, 67], [57, 60, 64], [65, 67, 72], [62, 67, 69]], bass: [48, 45, 53, 50], arp: [0, 1, 2, 1, 0, 2, 3, 2], voice: 'pluck', pulse: 0 })
    },
    {
      id: 'retro-chiptune',
      label: '신나는 게임 칩튠 (게임·놀이·복고 추천)',
      build: () => buildBgmLoop({ bpm: 128, chords: [[60, 64, 67], [67, 71, 74], [69, 72, 76], [65, 69, 72]], bass: [48, 55, 57, 53], arp: [0, 1, 2, 3, 2, 3, 1, 2], voice: 'chip', pulse: 0.12 })
    }
  ];

  Y.sfxPresets = SFX_PRESETS.map(({ id, label }) => ({ id, label }));
  Y.bgmPresets = BGM_PRESETS.map(({ id, label }) => ({ id, label }));

  Y.buildSfxPreset = id => {
    const preset = SFX_PRESETS.find(p => p.id === id);
    if (!preset) return null;
    if (!sfxCache.has(id)) sfxCache.set(id, preset.build());
    return { name: `내장 효과음: ${preset.label}`, src: sfxCache.get(id), preset: id };
  };

  Y.buildBgmPreset = id => {
    const preset = BGM_PRESETS.find(p => p.id === id);
    if (!preset) return null;
    if (!bgmCache.has(id)) bgmCache.set(id, preset.build());
    return { name: `내장 BGM: ${preset.label}`, src: bgmCache.get(id), preset: id };
  };

  let previewCtx = null, previewGain = null, previewSrcNode = null;

  Y.stopAudioPreview = () => {
    if (previewAudio) {
      previewAudio.pause();
      previewAudio.removeAttribute('src');
      previewAudio = null;
    }
    try { previewSrcNode?.disconnect(); } catch {}
    try { previewGain?.disconnect(); } catch {}
    previewSrcNode = null;
    previewGain = null;
  };

  Y.setAudioPreviewVolume = pct => {
    if (!previewAudio) return;
    const g = Math.max(0, Math.min(1.5, (Number(pct) || 0) / 100));
    if (previewGain) {
      previewAudio.volume = 1;
      previewGain.gain.value = g;
    } else {
      previewAudio.volume = Math.min(1, g);
    }
  };

  Y.playVoicePreview = (src, pct = 100) => {
    if (!src) return;
    Y.stopAudioPreview();
    previewAudio = new Audio(src);
    const g = Math.max(0, Math.min(1.5, (Number(pct) || 100) / 100));
    if (g > 1 && (window.AudioContext || window.webkitAudioContext)) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!previewCtx || previewCtx.state === 'closed') previewCtx = new AC();
        previewCtx.resume?.().catch(() => {});
        previewSrcNode = previewCtx.createMediaElementSource(previewAudio);
        previewGain = previewCtx.createGain();
        previewGain.gain.value = g;
        previewSrcNode.connect(previewGain);
        previewGain.connect(previewCtx.destination);
        previewAudio.volume = 1;
      } catch {
        previewAudio.volume = 1;
      }
    } else {
      previewAudio.volume = Math.min(1, g);
    }
    previewAudio.play().catch(() => Y.toast('음성을 재생할 수 없습니다.'));
  };

  Y.previewSfxPreset = (id, pct = 65) => {
    const sfx = Y.buildSfxPreset(id);
    if (!sfx) return;
    Y.stopAudioPreview();
    previewAudio = new Audio(sfx.src);
    previewAudio.volume = Math.max(0, Math.min(1, (Number(pct) || 65) / 100));
    previewAudio.play().catch(() => Y.toast('효과음을 재생할 수 없습니다. 브라우저 소리 설정을 확인하세요.'));
  };

  Y.previewBgmPreset = (id, pct = 42) => {
    const bgm = Y.buildBgmPreset(id);
    if (!bgm) return;
    Y.stopAudioPreview();
    previewAudio = new Audio(bgm.src);
    previewAudio.volume = Math.max(0, Math.min(1, (Number(pct) || 42) / 100));
    previewAudio.loop = true;
    previewAudio.play().catch(() => Y.toast('배경음악을 재생할 수 없습니다. 브라우저 소리 설정을 확인하세요.'));
  };

  Y.recommendSfx = sceneType => ({
    hook: 'chime', problem: 'pageTurn', service: 'sparkle', demo: 'whoosh',
    feature: 'pop', value: 'dingdong', emotion: 'sparkle', cta: 'fanfare'
  })[sceneType] || 'pop';

  Y.recommendBgm = style => ({
    Adventure: 'bright-piano',
    'Modern Education': 'energetic-synth',
    Emotional: 'warm-acoustic',
    'Traditional Korea': 'warm-acoustic',
    Cinematic: 'calm-lofi',
    Minimal: 'calm-lofi',
    Game: 'retro-chiptune',
    Retro: 'retro-chiptune'
  })[style] || 'bright-piano';

  Y.applyRecommendedSfx = project => {
    if (!project.scenes.length) return 0;
    project.scenes.forEach(s => { s.sfx = Y.buildSfxPreset(Y.recommendSfx(s.type)); });
    return project.scenes.length;
  };
})();
