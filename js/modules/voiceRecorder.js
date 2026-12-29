// Per-scene teacher microphone narration recorder & audio uploader.
(() => {
  const Y = window.YVM;
  const MAX_VOICE_BYTES = 10 * 1024 * 1024;
  let active = null;

  function pickAudioMime() {
    if (typeof MediaRecorder === 'undefined') return '';
    const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
    return candidates.find(t => MediaRecorder.isTypeSupported?.(t)) || '';
  }

  async function probeAudioDuration(dataUrl) {
    return new Promise(resolve => {
      const audio = new Audio(dataUrl);
      const done = () => {
        const d = Number.isFinite(audio.duration) && audio.duration > 0 ? Math.round(audio.duration * 10) / 10 : 0;
        resolve(d);
      };
      audio.onloadedmetadata = done;
      audio.onerror = () => resolve(0);
      setTimeout(done, 1500);
    });
  }

  Y.readVoiceFile = async file => {
    if (!/\.(mp3|wav|ogg|webm|m4a)$/i.test(file.name)) {
      throw new Error('MP3, WAV, OGG, WEBM, M4A 음성 파일을 선택하세요.');
    }
    if (file.size > MAX_VOICE_BYTES) {
      throw new Error('장면 음성은 10MB 이하로 올려주세요.');
    }
    const ext = file.name.split('.').pop().toLowerCase();
    const mime = { mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', webm: 'audio/webm', m4a: 'audio/mp4' }[ext] || 'audio/webm';
    const raw = await Y.readDataURL(file);
    const src = raw.replace(/^data:[^;]*;/, `data:${mime};`);
    const duration = await probeAudioDuration(src);
    return { name: file.name, src, duration };
  };

  Y.voiceRecorder = {
    isRecording: () => !!active,
    sceneId: () => active?.sceneId || null,
    async start(sceneId, { onLevel, onTick, onStop, onError } = {}) {
      if (active) this.stop();
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        const msg = location.protocol === 'file:'
          ? '파일(file://) 직접 열기에서는 브라우저 보안상 마이크 녹음이 제한됩니다. GitHub Pages 주소에서 열거나 음성 파일을 업로드해 주세요.'
          : '이 브라우저에서는 마이크 녹음을 지원하지 않습니다. 음성 파일을 업로드해 주세요.';
        onError?.(msg);
        return false;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mimeType = pickAudioMime();
        const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
        const chunks = [];
        const startedAt = Date.now();
        let audioCtx = null, analyser = null, raf = 0;

        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (AC) {
            audioCtx = new AC();
            const source = audioCtx.createMediaStreamSource(stream);
            analyser = audioCtx.createAnalyser();
            analyser.fftSize = 256;
            source.connect(analyser);
            const buf = new Uint8Array(analyser.frequencyBinCount);
            const meter = () => {
              if (!active || active.recorder !== recorder) return;
              analyser.getByteTimeDomainData(buf);
              let sum = 0;
              for (let i = 0; i < buf.length; i++) {
                const v = (buf[i] - 128) / 128;
                sum += v * v;
              }
              const rms = Math.min(1, Math.sqrt(sum / buf.length) * 3.5);
              onLevel?.(rms);
              onTick?.((Date.now() - startedAt) / 1000);
              raf = requestAnimationFrame(meter);
            };
            raf = requestAnimationFrame(meter);
          }
        } catch { /* Level meter is optional */ }

        const tickTimer = setInterval(() => onTick?.((Date.now() - startedAt) / 1000), 200);
        recorder.ondataavailable = ev => { if (ev.data?.size) chunks.push(ev.data); };
        recorder.onstop = async () => {
          clearInterval(tickTimer);
          cancelAnimationFrame(raf);
          stream.getTracks().forEach(t => t.stop());
          audioCtx?.close().catch(() => {});
          const elapsed = Math.max(0.5, Math.round((Date.now() - startedAt) / 100) / 10);
          const cleanMime = (mimeType || recorder.mimeType || 'audio/webm').split(';')[0];
          const blob = new Blob(chunks, { type: cleanMime });
          const raw = await Y.readDataURL(blob);
          const src = raw.replace(/^data:[^;]*;/, `data:${cleanMime};`);
          const probed = await probeAudioDuration(src);
          const duration = probed || elapsed;
          const ext = cleanMime.includes('mp4') ? 'm4a' : cleanMime.includes('ogg') ? 'ogg' : 'webm';
          active = null;
          onStop?.({ name: `내레이션 녹음 (${duration}초).${ext}`, src, duration });
        };

        active = { sceneId, recorder, stream };
        recorder.start(250);
        return true;
      } catch (err) {
        active = null;
        const msg = err?.name === 'NotAllowedError'
          ? '마이크 권한이 거부되었습니다. 브라우저 주소창에서 마이크 허용 후 다시 시도하세요.'
          : '마이크를 사용할 수 없습니다. 기기 연결을 확인하거나 음성 파일을 업로드해 주세요.';
        onError?.(msg);
        return false;
      }
    },
    stop() {
      if (!active) return;
      try {
        if (active.recorder.state !== 'inactive') active.recorder.stop();
      } catch {
        active.stream?.getTracks().forEach(t => t.stop());
        active = null;
      }
    }
  };
})();
