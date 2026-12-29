// Procedural classroom-friendly WAV sound effects (0KB external assets).
(() => {
  const Y = window.YVM;
  const SAMPLE_RATE = 22050;
  const cache = new Map();

  function encodeWavBase64(samples) {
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
    view.setUint32(24, SAMPLE_RATE, true);
    view.setUint32(28, SAMPLE_RATE * 2, true);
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

  function renderTone(durationSec, fn) {
    const total = Math.floor(SAMPLE_RATE * durationSec);
    const out = new Float32Array(total);
    for (let i = 0; i < total; i++) out[i] = fn(i / SAMPLE_RATE, i / total);
    return encodeWavBase64(out);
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
    });
  }

  const PRESETS = [
    {
      id: 'chime',
      label: '맑은 차임벨 (도입·안내)',
      build: () => synthNotes([[0, 0.55, 587.33, 0.28], [0.1, 0.65, 880, 0.24]], 0.8)
    },
    {
      id: 'dingdong',
      label: '정답 딩동 (기능 강조)',
      build: () => synthNotes([[0, 0.35, 659.25, 0.28], [0.16, 0.55, 1046.5, 0.28]], 0.75)
    },
    {
      id: 'pop',
      label: '경쾌한 팝 (화면 전환)',
      build: () => renderTone(0.22, t => {
        const freq = 260 + 520 * Math.exp(-t * 22);
        const env = Math.min(1, t / 0.008) * Math.exp(-t * 18);
        return Math.sin(2 * Math.PI * freq * t) * env * 0.42;
      })
    },
    {
      id: 'whoosh',
      label: '부드러운 스우시 (슬라이드)',
      build: () => {
        let lp = 0;
        let seed = 1337;
        const rand = () => { seed = (seed * 16807) % 2147483647; return (seed / 1073741823.5) - 1; };
        return renderTone(0.45, (t, p) => {
          const cutoff = 0.04 + 0.18 * Math.sin(Math.PI * p);
          lp += cutoff * (rand() - lp);
          const env = Math.sin(Math.PI * p) * Math.sin(Math.PI * p);
          return lp * env * 0.55;
        });
      }
    },
    {
      id: 'sparkle',
      label: '반짝임 멜로디 (가치·감동)',
      build: () => synthNotes([
        [0, 0.3, 523.25, 0.22],
        [0.09, 0.35, 659.25, 0.22],
        [0.18, 0.4, 783.99, 0.24],
        [0.27, 0.55, 1046.5, 0.26]
      ], 0.85)
    },
    {
      id: 'pageTurn',
      label: '책장 넘김 (설명·흐름)',
      build: () => {
        let prev = 0, seed = 4242;
        const rand = () => { seed = (seed * 16807) % 2147483647; return (seed / 1073741823.5) - 1; };
        return renderTone(0.32, (t, p) => {
          const n = rand();
          const hp = n - prev * 0.82;
          prev = n;
          const env = Math.sin(Math.PI * p) * Math.exp(-p * 2.2);
          return hp * env * 0.24;
        });
      }
    },
    {
      id: 'fanfare',
      label: '마무리 팡파레 (엔딩·CTA)',
      build: () => synthNotes([
        [0, 0.25, 523.25, 0.22],
        [0.12, 0.25, 659.25, 0.22],
        [0.24, 0.3, 783.99, 0.24],
        [0.36, 0.7, 1046.5, 0.28],
        [0.36, 0.7, 783.99, 0.16]
      ], 1.1)
    }
  ];

  Y.sfxPresets = PRESETS.map(({ id, label }) => ({ id, label }));

  Y.buildSfxPreset = id => {
    const preset = PRESETS.find(p => p.id === id);
    if (!preset) return null;
    if (!cache.has(id)) cache.set(id, preset.build());
    return { name: `내장 효과음: ${preset.label}`, src: cache.get(id), preset: id };
  };

  Y.previewSfxPreset = id => {
    const sfx = Y.buildSfxPreset(id);
    if (!sfx) return;
    const audio = new Audio(sfx.src);
    audio.volume = 0.55;
    audio.play().catch(() => Y.toast('효과음을 재생할 수 없습니다. 브라우저 소리 설정을 확인하세요.'));
  };

  Y.recommendSfx = sceneType => ({
    hook: 'chime',
    problem: 'pageTurn',
    service: 'sparkle',
    demo: 'whoosh',
    feature: 'pop',
    value: 'dingdong',
    emotion: 'sparkle',
    cta: 'fanfare'
  })[sceneType] || 'pop';

  Y.applyRecommendedSfx = project => {
    if (!project.scenes.length) return 0;
    project.scenes.forEach(s => {
      const id = Y.recommendSfx(s.type);
      s.sfx = Y.buildSfxPreset(id);
    });
    return project.scenes.length;
  };
})();
