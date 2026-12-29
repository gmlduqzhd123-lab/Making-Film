// 100% offline browser Canvas 2D + Web Audio + MediaRecorder video exporter (MP4 / WebM).
(() => {
  const Y = window.YVM;
  const THEMES = {
    Adventure: ['#142e4e', '#76e1c0', '#ffffff'],
    Emotional: ['#422e43', '#ffd6be', '#ffffff'],
    'Modern Education': ['#162e62', '#9ebeff', '#ffffff'],
    Game: ['#25204f', '#aff46a', '#ffffff'],
    Cinematic: ['#131c2b', '#e1be85', '#ffffff'],
    'Traditional Korea': ['#302d28', '#ead6a2', '#ffffff'],
    Retro: ['#4b3432', '#ffd168', '#ffffff'],
    Minimal: ['#eef2f8', '#3867f4', '#1e293b']
  };

  function pickVideoCodec() {
    if (typeof MediaRecorder === 'undefined') return null;
    const candidates = [
      { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4', label: 'MP4' },
      { mime: 'video/mp4', ext: 'mp4', label: 'MP4' },
      { mime: 'video/webm;codecs=vp9,opus', ext: 'webm', label: 'WebM' },
      { mime: 'video/webm;codecs=vp8,opus', ext: 'webm', label: 'WebM' },
      { mime: 'video/webm', ext: 'webm', label: 'WebM' }
    ];
    return candidates.find(c => MediaRecorder.isTypeSupported?.(c.mime)) || { mime: '', ext: 'webm', label: 'WebM' };
  }

  function dimensions(ratio, hd = '720p') {
    const high = hd === '1080p';
    if (ratio === '9:16') return high ? [1080, 1920] : [720, 1280];
    if (ratio === '1:1') return high ? [1080, 1080] : [720, 720];
    return high ? [1920, 1080] : [1280, 720];
  }

  async function loadImage(src) {
    if (!src) return null;
    return new Promise(resolve => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function wrapLines(ctx, text, maxWidth) {
    const lines = [];
    for (const para of String(text || '').split('\n')) {
      const words = para.split(/\s+/).filter(Boolean);
      if (!words.length) { lines.push(''); continue; }
      let line = '';
      for (const word of words) {
        const test = line ? line + ' ' + word : word;
        if (ctx.measureText(test).width <= maxWidth) {
          line = test;
        } else {
          if (line) lines.push(line);
          if (ctx.measureText(word).width <= maxWidth) {
            line = word;
          } else {
            let cur = '';
            for (const ch of Array.from(word)) {
              if (ctx.measureText(cur + ch).width > maxWidth && cur) { lines.push(cur); cur = ch; }
              else cur += ch;
            }
            line = cur;
          }
        }
      }
      if (line) lines.push(line);
    }
    return lines;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function drawImageFit(ctx, img, boxX, boxY, boxW, boxH, fit = 'contain') {
    const iw = img.naturalWidth || img.width || 1;
    const ih = img.naturalHeight || img.height || 1;
    const scale = fit === 'cover' ? Math.max(boxW / iw, boxH / ih) : Math.min(boxW / iw, boxH / ih);
    const dw = iw * scale, dh = ih * scale;
    ctx.drawImage(img, boxX + (boxW - dw) / 2, boxY + (boxH - dh) / 2, dw, dh);
  }

  function renderSceneFrame(ctx, W, H, project, scene, sceneIndex, local, imgMap, qrImg, showSubs) {
    const [bg, accent, defaultText] = THEMES[project.style] || THEMES['Modern Education'];
    const layout = scene.layout || 'overlay';
    const img = layout !== 'typo' ? imgMap.get(scene.imageId) : null;
    const hasImg = !!img;
    const progress = Math.min(1, local / Math.max(0.1, scene.duration));
    const ease = Math.min(1, local / 0.7);
    const unit = Math.min(W, H);
    const isPortrait = H > W;
    const fontFamily = "Arial, 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif";
    const subStyle = project.subtitleStyle || { position: 'bottom', size: 'normal', theme: 'box' };

    // Backdrop
    ctx.save();
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    const grad = ctx.createRadialGradient(W * 0.85, H * 0.1, 10, W * 0.85, H * 0.1, W * 0.65);
    grad.addColorStop(0, accent + '3b');
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = accent + '33';
    ctx.lineWidth = W * 0.04;
    ctx.beginPath();
    ctx.arc(W * 0.95, H * 0.95, W * 0.2, 0, Math.PI * 2);
    ctx.stroke();

    const drawAnimatedImage = (bx, by, bw, bh, radius = 0) => {
      if (!img) return;
      ctx.save();
      if (radius > 0) { roundRectPath(ctx, bx, by, bw, bh, radius); ctx.clip(); }
      else { ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.clip(); }
      let sx = 1, sy = 1, tx = 0, ty = 0, alpha = 1;
      switch (scene.animation) {
        case 'slowZoom': sx = sy = 1 + progress * 0.12; break;
        case 'zoomOut': sx = sy = 1.12 - progress * 0.12; break;
        case 'panLeft': sx = sy = 1.12; tx = (0.04 - progress * 0.08) * bw; break;
        case 'panRight': sx = sy = 1.12; tx = (-0.04 + progress * 0.08) * bw; break;
        case 'slideUp': ty = (1 - ease) * 0.18 * bh; alpha = ease; break;
        case 'slideDown': ty = -(1 - ease) * 0.18 * bh; alpha = ease; break;
        case 'parallax': sx = sy = 1.1; tx = (progress - 0.5) * 0.05 * bw; ty = (progress - 0.5) * -0.03 * bh; break;
        case 'float': sx = sy = 1.04; ty = Math.sin(local) * 0.012 * bh; break;
        case 'pulse': sx = sy = 1.025 + Math.sin(local * 2) * 0.025; break;
        case 'blurIn': alpha = ease; ctx.filter = `blur(${((1 - ease) * 10).toFixed(1)}px)`; break;
        case 'fade': case 'crossfade': alpha = ease; break;
      }
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.translate(bx + bw / 2 + tx, by + bh / 2 + ty);
      ctx.scale(sx, sy);
      ctx.translate(-(bx + bw / 2), -(by + bh / 2));
      drawImageFit(ctx, img, bx, by, bw, bh, scene.imageFit || 'contain');
      ctx.restore();
    };

    const shadeStrength = Math.max(0, Math.min(1, (scene.shade ?? 65) / 100));
    if (hasImg && layout === 'split') {
      const mx = W * 0.06, topY = H * 0.16, subReserve = showSubs && scene.narration && subStyle.position !== 'top' ? H * 0.16 : H * 0.08;
      const box = isPortrait
        ? { x: mx, y: H * 0.44, w: W - mx * 2, h: H - H * 0.44 - subReserve }
        : { x: W * 0.48, y: topY, w: W * 0.46, h: H - topY - subReserve };
      ctx.save();
      roundRectPath(ctx, box.x, box.y, box.w, box.h, unit * 0.024);
      ctx.fillStyle = '#0f172a33';
      ctx.fill();
      ctx.restore();
      drawAnimatedImage(box.x, box.y, box.w, box.h, unit * 0.024);
    } else if (hasImg) {
      drawAnimatedImage(0, 0, W, H, 0);
      const sg = ctx.createLinearGradient(0, layout === 'focus' ? H * 0.45 : 0, layout === 'focus' ? 0 : W, layout === 'focus' ? H : 0);
      if (layout === 'focus') {
        sg.addColorStop(0, `rgba(11,25,61,${(shadeStrength * 0.1).toFixed(2)})`);
        sg.addColorStop(1, `rgba(11,25,61,${(shadeStrength * 0.92).toFixed(2)})`);
      } else {
        sg.addColorStop(0, `rgba(11,25,61,${(shadeStrength * 1.05).toFixed(2)})`);
        sg.addColorStop(0.65, `rgba(11,25,61,${(shadeStrength * 0.62).toFixed(2)})`);
        sg.addColorStop(1, `rgba(11,25,61,${(shadeStrength * 0.18).toFixed(2)})`);
      }
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, W, H);
    }

    const textColor = (hasImg && layout !== 'split') ? '#ffffff' : defaultText;
    const kickerColor = (hasImg && layout !== 'split') ? '#c7e9ed' : accent;

    // Header brand & scene number
    ctx.fillStyle = textColor;
    ctx.font = `700 ${Math.round(unit * 0.032)}px ${fontFamily}`;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText(project.title || '나의 웹앱', W * 0.06, H * 0.055);
    ctx.globalAlpha = 0.78;
    ctx.textAlign = 'right';
    ctx.fillText(`${String(sceneIndex + 1).padStart(2, '0')} / ${String(project.scenes.length).padStart(2, '0')}`, W * 0.94, H * 0.055);
    ctx.globalAlpha = 1;

    // Caption & kicker with text animation
    let shownCaption = scene.caption || '';
    let textAlpha = 1, textDy = 0, textScale = 1, clipProgress = 1;
    switch (scene.textAnimation) {
      case 'typewriter': shownCaption = shownCaption.slice(0, Math.ceil(local * 18)); break;
      case 'slide': textDy = (1 - ease) * 30; textAlpha = ease; break;
      case 'scale': textScale = 0.9 + ease * 0.1; textAlpha = ease; break;
      case 'wordReveal': { const words = shownCaption.split(' '); shownCaption = words.slice(0, Math.ceil(local * 3)).join(' '); break; }
      case 'lineReveal': clipProgress = ease; break;
      default: textAlpha = ease;
    }
    if (scene.animation === 'textReveal') clipProgress = ease;

    const copyX = W * 0.07;
    const hasQr = scene.type === 'cta' && project.showEndingQr !== false && !!qrImg;
    const copyMaxW = (hasImg && layout === 'split' && !isPortrait) ? W * 0.37 : (hasQr && !isPortrait ? W * 0.6 : W * 0.84);
    const captionSize = Math.round(layout === 'focus' ? unit * 0.052 : (layout === 'split' ? unit * 0.058 : unit * 0.078));
    const kickerSize = Math.round(unit * 0.03);
    const titleSize = Math.round(unit * 0.028);
    const copyY = layout === 'focus'
      ? H * (showSubs && scene.narration && subStyle.position !== 'top' ? 0.62 : 0.72)
      : (layout === 'split' && isPortrait ? H * 0.14 : H * 0.24);

    ctx.save();
    if (clipProgress < 1) {
      ctx.beginPath();
      ctx.rect(copyX, 0, copyMaxW * clipProgress, H);
      ctx.clip();
    }
    ctx.globalAlpha = Math.max(0, Math.min(1, textAlpha));
    ctx.translate(copyX, copyY + textDy);
    if (textScale !== 1) ctx.scale(textScale, textScale);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = kickerColor;
    ctx.font = `700 ${kickerSize}px ${fontFamily}`;
    const kickerText = scene.type === 'cta' ? '지금 시작해 보세요' : `${project.style} / ${scene.title}`;
    ctx.fillText(kickerText, 0, 0);

    ctx.fillStyle = textColor;
    ctx.font = `800 ${captionSize}px ${fontFamily}`;
    const lines = wrapLines(ctx, shownCaption, copyMaxW).slice(0, 4);
    const lineH = captionSize * 1.32;
    lines.forEach((line, idx) => ctx.fillText(line, 0, kickerSize * 1.7 + idx * lineH));

    // Wrapped subline (prevents long URLs from colliding with QR card)
    ctx.globalAlpha *= 0.86;
    ctx.font = `500 ${titleSize}px ${fontFamily}`;
    const subline = scene.type === 'cta' ? (project.url || project.title) : project.title;
    const sublineLines = wrapLines(ctx, subline, copyMaxW).slice(0, 2);
    const subBaseY = kickerSize * 1.7 + lines.length * lineH + unit * 0.02;
    sublineLines.forEach((line, idx) => ctx.fillText(line, 0, subBaseY + idx * titleSize * 1.35));
    ctx.restore();

    // Spotlight callout annotation
    if (scene.callout && Number(scene.callout.w) > 0) {
      const c = scene.callout;
      const cx = (Number(c.x) || 0) / 100 * W;
      const cy = (Number(c.y) || 0) / 100 * H;
      const cw = Math.max(20, (Number(c.w) || 24) / 100 * W);
      const ch = Math.max(20, (Number(c.h) || 16) / 100 * H);
      ctx.save();
      roundRectPath(ctx, cx, cy, cw, ch, 12);
      ctx.fillStyle = 'rgba(255, 184, 77, 0.16)';
      ctx.fill();
      ctx.lineWidth = Math.max(3, unit * 0.005);
      ctx.strokeStyle = '#ffb84d';
      ctx.stroke();
      if (String(c.label || '').trim()) {
        const lblFont = Math.round(unit * 0.026);
        ctx.font = `800 ${lblFont}px ${fontFamily}`;
        const tw = ctx.measureText(c.label).width;
        const pw = tw + lblFont * 1.4, ph = lblFont * 1.75;
        const px = Math.min(W - pw - 10, Math.max(10, cx));
        const py = Math.max(10, cy - ph - 8);
        roundRectPath(ctx, px, py, pw, ph, ph / 2);
        ctx.fillStyle = '#ffb84d';
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(c.label, px + lblFont * 0.7, py + ph / 2);
      }
      ctx.restore();
    }

    // CTA QR code card
    if (hasQr) {
      const compactQr = layout === 'split' || isPortrait;
      const qrBox = Math.round(unit * (compactQr ? 0.21 : 0.26));
      const pad = Math.round(qrBox * 0.09);
      const qx = W * 0.95 - qrBox;
      const qy = compactQr ? H * 0.83 - qrBox - pad * 2.2 : H * 0.22;
      ctx.save();
      roundRectPath(ctx, qx, qy, qrBox, qrBox + pad * 2.2, unit * 0.02);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.drawImage(qrImg, qx + pad, qy + pad, qrBox - pad * 2, qrBox - pad * 2);
      ctx.fillStyle = '#0f172a';
      ctx.font = `700 ${Math.round(unit * (compactQr ? 0.019 : 0.023))}px ${fontFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('스캔해서 바로 열기', qx + qrBox / 2, qy + qrBox + pad * 1.1);
      ctx.restore();
    }

    // Subtitle with customizable position, size, and theme
    if (showSubs && scene.narration) {
      const large = subStyle.size === 'large';
      const subFont = Math.round(unit * (large ? 0.044 : 0.032));
      ctx.font = `${large ? '700' : '600'} ${subFont}px ${fontFamily}`;
      const subLines = wrapLines(ctx, scene.narration, W * 0.82).slice(0, 2);
      const boxH = subLines.length * subFont * 1.45 + subFont * 0.9;
      const boxW = Math.min(W * 0.88, Math.max(...subLines.map(l => ctx.measureText(l).width)) + subFont * 2.4);
      const bx = (W - boxW) / 2;
      const by = subStyle.position === 'top' ? H * 0.125 : H * 0.94 - boxH;
      ctx.save();
      if (subStyle.theme !== 'outline') {
        roundRectPath(ctx, bx, by, boxW, boxH, 10);
        ctx.fillStyle = 'rgba(10, 18, 43, 0.82)';
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      subLines.forEach((line, idx) => {
        const ty = by + subFont * 0.45 + (idx + 0.5) * subFont * 1.45;
        if (subStyle.theme === 'outline') {
          ctx.lineWidth = Math.max(4, subFont * 0.18);
          ctx.strokeStyle = 'rgba(0, 0, 0, 0.92)';
          ctx.lineJoin = 'round';
          ctx.strokeText(line, W / 2, ty);
        }
        ctx.fillText(line, W / 2, ty);
      });
      ctx.restore();
    }

    ctx.restore();
  }

  async function decodeAudio(ctx, dataUrl) {
    if (!dataUrl || !dataUrl.startsWith('data:audio/')) return null;
    try {
      const bytes = Y.dataBytes(dataUrl);
      return await ctx.decodeAudioData(bytes.buffer.slice(0));
    } catch {
      return null;
    }
  }

  Y.canExportVideo = () => typeof HTMLCanvasElement !== 'undefined' && typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement.prototype.captureStream === 'function';

  Y.exportVideo = async (project, { quality = '720p', showSubtitles = true, onProgress, onTabHidden, previewCanvas, signal } = {}) => {
    if (!Y.canExportVideo()) throw new Error('이 브라우저는 로컬 동영상 녹화를 지원하지 않습니다. 최신 Chrome 또는 Edge를 사용해 주세요.');
    if (!project.scenes.length) throw new Error('먼저 영상 구성을 만들어 주세요.');

    const codec = pickVideoCodec();
    const [W, H] = dimensions(project.ratio || '16:9', quality);
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');

    const prevCanvas = document.createElement('canvas');
    prevCanvas.width = W; prevCanvas.height = H;
    const prevCtx = prevCanvas.getContext('2d');

    const shotCanvas = document.createElement('canvas');
    shotCanvas.width = W; shotCanvas.height = H;
    const shotCtx = shotCanvas.getContext('2d');

    const imgMap = new Map();
    await Promise.all(project.images.map(async item => {
      const loaded = await loadImage(item.src);
      if (loaded) imgMap.set(item.id, loaded);
    }));
    const safeUrl = Y.safeURL(project.url);
    const qrUrl = (project.showEndingQr !== false && safeUrl && Y.qrSvgDataUrl) ? Y.qrSvgDataUrl(safeUrl) : '';
    const qrImg = qrUrl ? await loadImage(qrUrl) : null;

    // Optional Wake Lock & background-tab warning
    let wakeLock = null;
    try { wakeLock = await navigator.wakeLock?.request?.('screen'); } catch {}
    const onVisibility = () => { if (document.hidden) onTabHidden?.(); };
    document.addEventListener('visibilitychange', onVisibility);

    // Prepare mixed audio stream (BGM with automatic ducking + scene SFX + scene Voice)
    let audioCtx = null, dest = null;
    const scheduledSources = [];
    const totalDuration = Math.max(0.5, Number(project.duration) || 5);
    const hasAnyAudio = !!(project.bgm?.src || project.scenes.some(s => s.sfx?.src || s.voice?.src));

    if (hasAnyAudio && (window.AudioContext || window.webkitAudioContext)) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AC();
        await audioCtx.resume().catch(() => {});
        dest = audioCtx.createMediaStreamDestination();
        const now = audioCtx.currentTime + 0.08;

        // Decode voice clips first so BGM ducking windows are exact
        const voiceWindows = [];
        for (const s of project.scenes) {
          if (s.voice?.src) {
            const buf = await decodeAudio(audioCtx, s.voice.src);
            if (buf) {
              const dur = Math.min(buf.duration, s.duration);
              const src = audioCtx.createBufferSource();
              src.buffer = buf;
              const gain = audioCtx.createGain();
              gain.gain.value = 1;
              src.connect(gain);
              gain.connect(dest);
              src.start(now + s.start, 0, dur);
              scheduledSources.push(src);
              voiceWindows.push([s.start, s.start + dur]);
            }
          }
          if (s.sfx?.src) {
            const buf = await decodeAudio(audioCtx, s.sfx.src);
            if (buf) {
              const src = audioCtx.createBufferSource();
              src.buffer = buf;
              const gain = audioCtx.createGain();
              gain.gain.value = Math.max(0.25, Math.min(1, (project.bgmVolume ?? 50) / 100));
              src.connect(gain);
              gain.connect(dest);
              src.start(now + s.start);
              scheduledSources.push(src);
            }
          }
        }

        if (project.bgm?.src) {
          const buf = await decodeAudio(audioCtx, project.bgm.src);
          if (buf) {
            const src = audioCtx.createBufferSource();
            src.buffer = buf;
            src.loop = !!project.bgmLoop;
            const fadeGain = audioCtx.createGain();
            const duckGain = audioCtx.createGain();
            const vol = Math.max(0, Math.min(1, (project.bgmVolume ?? 35) / 100));
            const fi = Math.max(0.02, Math.min(totalDuration / 2, Number(project.bgmFadeIn) || 0.02));
            const fo = Math.max(0.02, Math.min(totalDuration / 2, Number(project.bgmFadeOut) || 0.02));
            fadeGain.gain.setValueAtTime(0.0001, now);
            fadeGain.gain.linearRampToValueAtTime(vol, now + fi);
            fadeGain.gain.setValueAtTime(vol, Math.max(now + fi, now + totalDuration - fo));
            fadeGain.gain.linearRampToValueAtTime(0.0001, now + totalDuration);

            // Automatic BGM ducking (32%) during teacher voice narration
            duckGain.gain.setValueAtTime(1, now);
            for (const [vs, ve] of voiceWindows) {
              const ramp = 0.15;
              duckGain.gain.setValueAtTime(1, now + Math.max(0, vs - ramp));
              duckGain.gain.linearRampToValueAtTime(0.32, now + vs);
              duckGain.gain.setValueAtTime(0.32, now + Math.max(vs, ve - ramp));
              duckGain.gain.linearRampToValueAtTime(1, now + Math.min(totalDuration, ve + ramp));
            }
            src.connect(fadeGain);
            fadeGain.connect(duckGain);
            duckGain.connect(dest);
            src.start(now, 0, totalDuration);
            scheduledSources.push(src);
          }
        }
      } catch {
        audioCtx?.close().catch(() => {});
        audioCtx = null;
        dest = null;
      }
    }

    const videoStream = canvas.captureStream(30);
    const tracks = [...videoStream.getVideoTracks(), ...(dest ? dest.stream.getAudioTracks() : [])];
    const combined = new MediaStream(tracks);
    const recorderOpts = codec?.mime ? { mimeType: codec.mime, videoBitsPerSecond: quality === '1080p' ? 5000000 : 2800000 } : {};
    const recorder = new MediaRecorder(combined, recorderOpts);
    const chunks = [];
    recorder.ondataavailable = ev => { if (ev.data?.size) chunks.push(ev.data); };

    const cleanup = () => {
      document.removeEventListener('visibilitychange', onVisibility);
      wakeLock?.release?.().catch(() => {});
      scheduledSources.forEach(s => { try { s.stop(); } catch {} });
      videoStream.getTracks().forEach(t => t.stop());
      audioCtx?.close().catch(() => {});
    };

    const finished = new Promise((resolve, reject) => {
      recorder.onstop = () => {
        cleanup();
        if (signal?.aborted) { reject(new Error('동영상 녹화를 취소했습니다.')); return; }
        const mime = (codec?.mime || recorder.mimeType || 'video/webm').split(';')[0];
        resolve({ blob: new Blob(chunks, { type: mime }), ext: mime.includes('mp4') ? 'mp4' : 'webm', label: mime.includes('mp4') ? 'MP4' : 'WebM' });
      };
      recorder.onerror = () => { cleanup(); reject(new Error('동영상 인코딩 중 오류가 발생했습니다.')); };
    });

    recorder.start(250);
    const startTs = performance.now();
    let lastSceneIdx = -1;

    await new Promise(resolve => {
      const step = () => {
        if (signal?.aborted) {
          if (recorder.state !== 'inactive') recorder.stop();
          resolve();
          return;
        }
        const elapsed = (performance.now() - startTs) / 1000;
        const t = Math.min(totalDuration, elapsed);
        let idx = project.scenes.findIndex(s => t < s.end);
        if (idx < 0) idx = project.scenes.length - 1;
        const scene = project.scenes[idx];
        const local = Math.max(0, t - scene.start);

        if (idx !== lastSceneIdx) {
          if (idx === lastSceneIdx + 1 && lastSceneIdx >= 0) {
            prevCtx.clearRect(0, 0, W, H);
            prevCtx.drawImage(shotCanvas, 0, 0);
          } else {
            prevCtx.clearRect(0, 0, W, H);
          }
          lastSceneIdx = idx;
        }

        shotCtx.clearRect(0, 0, W, H);
        renderSceneFrame(shotCtx, W, H, project, scene, idx, local, imgMap, qrImg, showSubtitles);

        ctx.clearRect(0, 0, W, H);
        const tr = Math.min(1, local / 0.65);
        if (scene.transition === 'crossfade' && idx > 0 && tr < 1) {
          ctx.globalAlpha = 1;
          ctx.drawImage(prevCanvas, 0, 0);
          ctx.globalAlpha = tr;
          ctx.drawImage(shotCanvas, 0, 0);
          ctx.globalAlpha = 1;
        } else if (scene.transition === 'slide' && tr < 1) {
          ctx.drawImage(prevCanvas, 0, 0);
          ctx.drawImage(shotCanvas, (1 - tr) * W * 0.15, 0);
        } else if (scene.transition === 'fade' && tr < 1) {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(0, 0, W, H);
          ctx.globalAlpha = tr;
          ctx.drawImage(shotCanvas, 0, 0);
          ctx.globalAlpha = 1;
        } else {
          ctx.drawImage(shotCanvas, 0, 0);
        }

        if (previewCanvas) {
          if (previewCanvas.width !== W || previewCanvas.height !== H) {
            previewCanvas.width = W; previewCanvas.height = H;
          }
          previewCanvas.getContext('2d').drawImage(canvas, 0, 0);
        }

        onProgress?.({ percent: Math.min(100, Math.round(t / totalDuration * 100)), currentTime: t, totalDuration, sceneIndex: idx, totalScenes: project.scenes.length });

        if (elapsed >= totalDuration) {
          if (recorder.state !== 'inactive') recorder.stop();
          resolve();
          return;
        }
        setTimeout(step, 33);
      };
      step();
    });

    return finished;
  };
})();
