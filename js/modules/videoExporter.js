// 100% offline browser Canvas 2D + Web Audio + MediaRecorder video & cover PNG exporter.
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

  Y.canExportVideo = () => typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement !== 'undefined' && typeof HTMLCanvasElement.prototype.captureStream === 'function';

  Y.videoExportInfo = (project, quality = '720p', secOverride = null) => {
    const codec = pickVideoCodec() || { mime: '', ext: 'webm', label: 'WebM' };
    const bitrate = quality === '1080p' ? 5000000 : 2800000;
    const duration = Math.max(0.5, Number(secOverride ?? project?.duration) || 5);
    const estBytes = Math.round(((bitrate + 128000) / 8) * duration);
    return { ...codec, bitrate, duration, estBytes, estMB: Math.max(0.1, Math.round(estBytes / 104857.6) / 10) };
  };

  let mosaicCanvas = null;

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

  function parsePos(pos) {
    const m = String(pos || '50% 50%').match(/(\d{1,3})%\s+(\d{1,3})%/);
    return m ? [Number(m[1]) / 100, Number(m[2]) / 100] : [0.5, 0.5];
  }

  function drawImageFit(ctx, img, boxX, boxY, boxW, boxH, fit = 'contain', pos = '50% 50%') {
    const iw = img.naturalWidth || img.width || 1;
    const ih = img.naturalHeight || img.height || 1;
    const scale = fit === 'cover' ? Math.max(boxW / iw, boxH / ih) : Math.min(boxW / iw, boxH / ih);
    const dw = iw * scale, dh = ih * scale;
    const [px, py] = parsePos(pos);
    ctx.drawImage(img, boxX + (boxW - dw) * px, boxY + (boxH - dh) * py, dw, dh);
  }

  function hexLum(hex) {
    const m = String(hex || '').match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
    return m ? 0.299 * parseInt(m[1], 16) + 0.587 * parseInt(m[2], 16) + 0.114 * parseInt(m[3], 16) : 0;
  }

  function drawThemeBackdrop(ctx, W, H, style, bg, accent) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    const grad = ctx.createRadialGradient(W * 0.85, H * 0.1, 10, W * 0.85, H * 0.1, W * 0.65);
    grad.addColorStop(0, accent + '3b');
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    if (style === 'Modern Education') {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      const step = Math.round(W * 0.025);
      for (let x = step; x < W; x += step) {
        for (let y = step; y < H; y += step) ctx.fillRect(x, y, 2, 2);
      }
    } else if (style === 'Minimal') {
      ctx.strokeStyle = 'rgba(56,103,244,0.08)';
      ctx.lineWidth = 1;
      const step = Math.max(24, Math.round(W * 0.028));
      ctx.beginPath();
      for (let x = step; x < W; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
      for (let y = step; y < H; y += step) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
      ctx.stroke();
    } else if (style === 'Game') {
      const beam = ctx.createLinearGradient(0, 0, W, H);
      beam.addColorStop(0.35, 'transparent');
      beam.addColorStop(0.5, 'rgba(175,244,106,0.16)');
      beam.addColorStop(0.65, 'transparent');
      ctx.fillStyle = beam;
      ctx.fillRect(0, 0, W, H);
    } else if (style === 'Cinematic') {
      const vig = ctx.createRadialGradient(W / 2, H / 2, W * 0.25, W / 2, H / 2, W * 0.72);
      vig.addColorStop(0, 'transparent');
      vig.addColorStop(1, 'rgba(0,0,0,0.58)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
    } else if (style === 'Traditional Korea') {
      ctx.strokeStyle = accent + '55';
      ctx.lineWidth = 2;
      const m = Math.round(W * 0.03);
      ctx.strokeRect(m, m, W - m * 2, H - m * 2);
    } else if (style === 'Retro') {
      ctx.strokeStyle = 'rgba(255,209,104,0.08)';
      ctx.lineWidth = 10;
      for (let i = -H; i < W + H; i += 34) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i - H, H); ctx.stroke();
      }
    } else {
      ctx.strokeStyle = accent + '30';
      ctx.lineWidth = W * 0.04;
      ctx.beginPath();
      ctx.arc(W * 0.95, H * 0.95, W * 0.2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function renderSceneFrame(ctx, W, H, project, scene, sceneIndex, local, imgMap, qrImg, logoImg, showSubs, elapsedTotal = 0) {
    const baseTheme = THEMES[project.style] || THEMES['Modern Education'];
    const cc = project.customColors?.enabled ? project.customColors : null;
    const bg = cc?.bg || baseTheme[0];
    const accent = cc?.accent || baseTheme[1];
    const defaultText = cc ? (hexLum(bg) > 175 ? '#1e293b' : '#ffffff') : baseTheme[2];
    const layout = scene.layout || 'overlay';
    const dFrame = scene.deviceFrame || 'none';
    const img = layout !== 'typo' ? imgMap.get(scene.imageId) : null;
    const hasImg = !!img;
    const progress = Math.min(1, local / Math.max(0.1, scene.duration));
    const ease = Math.min(1, local / 0.7);
    const unit = Math.min(W, H);
    const isPortrait = H > W;
    const fontFamily = Y.fontFamilyOf ? Y.fontFamilyOf(project.fontStyle || 'modern') : "Arial,'Malgun Gothic',sans-serif";
    const subStyle = project.subtitleStyle || { position: 'bottom', size: 'normal', theme: 'box' };
    const hostText = (() => { try { return project.url ? new URL(project.url).host : ''; } catch { return ''; } })() || 'yeopssam-app';

    ctx.save();
    drawThemeBackdrop(ctx, W, H, project.style || 'Modern Education', bg, accent);

    const drawAnimatedImage = (bx, by, bw, bh, radius = 0, frameType = 'none') => {
      if (!img) return;
      let imgX = bx, imgY = by, imgW = bw, imgH = bh;
      ctx.save();
      if (frameType === 'tablet') {
        roundRectPath(ctx, bx, by, bw, bh, Math.max(14, radius));
        ctx.fillStyle = '#0f172a';
        ctx.fill();
        const pad = Math.round(unit * 0.015);
        imgX += pad; imgY += pad; imgW -= pad * 2; imgH -= pad * 2;
        radius = Math.max(8, radius - 4);
      } else if (frameType === 'browser') {
        const barH = Math.round(unit * 0.042);
        roundRectPath(ctx, bx, by, bw, bh, Math.max(12, radius));
        ctx.fillStyle = '#1e293b';
        ctx.fill();
        ctx.save();
        roundRectPath(ctx, bx, by, bw, bh, Math.max(12, radius));
        ctx.clip();
        ['#f87171', '#fbbf24', '#34d399'].forEach((col, i) => {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(bx + barH * 0.55 + i * barH * 0.5, by + barH / 2, barH * 0.16, 0, Math.PI * 2);
          ctx.fill();
        });
        const pillX = bx + barH * 2.1, pillW = Math.min(bw * 0.52, bw - barH * 2.6);
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        roundRectPath(ctx, pillX, by + barH * 0.22, pillW, barH * 0.56, barH * 0.28);
        ctx.fill();
        ctx.fillStyle = '#cbd5e1';
        ctx.font = `500 ${Math.max(10, Math.round(barH * 0.42))}px ${fontFamily}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.save();
        roundRectPath(ctx, pillX + barH * 0.2, by + barH * 0.22, Math.max(8, pillW - barH * 0.4), barH * 0.56, 2);
        ctx.clip();
        ctx.fillText(hostText, pillX + barH * 0.26, by + barH * 0.52);
        ctx.restore();
        ctx.restore();
        imgY += barH; imgH -= barH;
        radius = 0;
      } else if (frameType === 'card' || radius > 0) {
        roundRectPath(ctx, bx, by, bw, bh, Math.max(12, radius));
        ctx.fillStyle = 'rgba(15,23,42,0.28)';
        ctx.fill();
      }
      if (radius > 0) { roundRectPath(ctx, imgX, imgY, imgW, imgH, radius); ctx.clip(); }
      else { ctx.beginPath(); ctx.rect(imgX, imgY, imgW, imgH); ctx.clip(); }

      let sx = 1, sy = 1, tx = 0, ty = 0, alpha = 1;
      switch (scene.animation) {
        case 'slowZoom': sx = sy = 1 + progress * 0.12; break;
        case 'zoomOut': sx = sy = 1.12 - progress * 0.12; break;
        case 'panLeft': sx = sy = 1.12; tx = (0.04 - progress * 0.08) * imgW; break;
        case 'panRight': sx = sy = 1.12; tx = (-0.04 + progress * 0.08) * imgW; break;
        case 'slideUp': ty = (1 - ease) * 0.18 * imgH; alpha = ease; break;
        case 'slideDown': ty = -(1 - ease) * 0.18 * imgH; alpha = ease; break;
        case 'parallax': sx = sy = 1.1; tx = (progress - 0.5) * 0.05 * imgW; ty = (progress - 0.5) * -0.03 * imgH; break;
        case 'float': sx = sy = 1.04; ty = Math.sin(local) * 0.012 * imgH; break;
        case 'pulse': sx = sy = 1.025 + Math.sin(local * 2) * 0.025; break;
        case 'blurIn': alpha = ease; ctx.filter = `blur(${((1 - ease) * 10).toFixed(1)}px)`; break;
        case 'fade': case 'crossfade': alpha = ease; break;
      }
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.translate(imgX + imgW / 2 + tx, imgY + imgH / 2 + ty);
      ctx.scale(sx, sy);
      ctx.translate(-(imgX + imgW / 2), -(imgY + imgH / 2));
      drawImageFit(ctx, img, imgX, imgY, imgW, imgH, scene.imageFit || 'contain', scene.imagePos || '50% 50%');
      ctx.restore();
    };

    const shadeStrength = Math.max(0, Math.min(1, (scene.shade ?? 65) / 100));
    if (hasImg && layout === 'split') {
      const mx = W * 0.06, topY = H * 0.16, subReserve = showSubs && scene.narration && subStyle.position !== 'top' ? H * 0.16 : H * 0.08;
      const box = isPortrait
        ? { x: mx, y: H * 0.44, w: W - mx * 2, h: H - H * 0.44 - subReserve }
        : { x: W * 0.48, y: topY, w: W * 0.46, h: H - topY - subReserve };
      drawAnimatedImage(box.x, box.y, box.w, box.h, unit * 0.022, dFrame === 'none' ? 'card' : dFrame);
    } else if (hasImg) {
      if (dFrame !== 'none') {
        drawAnimatedImage(W * 0.07, H * 0.13, W * 0.86, H * 0.71, unit * 0.022, dFrame);
      } else {
        drawAnimatedImage(0, 0, W, H, 0, 'none');
      }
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

    // Student privacy mosaic / blur masks (reuses single offscreen scratch canvas to avoid per-frame allocations)
    if (Array.isArray(scene.masks) && scene.masks.length) {
      if (!mosaicCanvas) mosaicCanvas = document.createElement('canvas');
      const mCtx = mosaicCanvas.getContext('2d');
      for (const m of scene.masks) {
        if (!m || !(Number(m.w) > 0) || !(Number(m.h) > 0)) continue;
        const mx = Math.round(Math.max(0, Math.min(95, Number(m.x) || 0)) / 100 * W);
        const my = Math.round(Math.max(0, Math.min(95, Number(m.y) || 0)) / 100 * H);
        const mw = Math.max(12, Math.round(Math.min(100, Number(m.w) || 20) / 100 * W));
        const mh = Math.max(12, Math.round(Math.min(100, Number(m.h) || 10) / 100 * H));
        const pix = Math.max(6, Math.round(unit * 0.016));
        const sw = Math.max(2, Math.round(mw / pix)), sh = Math.max(2, Math.round(mh / pix));
        if (mosaicCanvas.width !== sw) mosaicCanvas.width = sw;
        if (mosaicCanvas.height !== sh) mosaicCanvas.height = sh;
        mCtx.clearRect(0, 0, sw, sh);
        mCtx.drawImage(ctx.canvas, mx, my, mw, mh, 0, 0, sw, sh);
        ctx.save();
        roundRectPath(ctx, mx, my, mw, mh, 8);
        ctx.clip();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(mosaicCanvas, 0, 0, sw, sh, mx, my, mw, mh);
        ctx.imageSmoothingEnabled = true;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
        ctx.fillRect(mx, my, mw, mh);
        ctx.restore();
      }
    }

    const textColor = (hasImg && layout !== 'split') ? '#ffffff' : defaultText;
    const kickerColor = (hasImg && layout !== 'split') ? '#c7e9ed' : accent;

    // Header brand + optional custom logo & scene number
    let brandX = W * 0.06;
    if (logoImg) {
      const ls = Math.round(unit * 0.045);
      ctx.save();
      roundRectPath(ctx, brandX, H * 0.05, ls, ls, ls * 0.2);
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fill();
      ctx.drawImage(logoImg, brandX + 2, H * 0.05 + 2, ls - 4, ls - 4);
      ctx.restore();
      brandX += ls + unit * 0.014;
    }
    ctx.fillStyle = textColor;
    ctx.font = `700 ${Math.round(unit * 0.032)}px ${fontFamily}`;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText(project.title || '나의 웹앱', brandX, H * 0.055);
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
    const captionSize = Math.round(layout === 'focus' ? unit * 0.052 : (layout === 'split' ? unit * 0.058 : unit * 0.076));
    const kickerSize = Math.round(unit * 0.03);
    const titleSize = Math.round(unit * 0.028);
    const copyY = layout === 'focus'
      ? H * (showSubs && scene.narration && subStyle.position !== 'top' ? 0.62 : 0.72)
      : (layout === 'split' && isPortrait ? H * 0.14 : H * 0.24);
    const capWeight = project.fontStyle === 'impact' ? 900 : (project.fontStyle === 'editorial' ? 700 : 800);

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
    ctx.font = `700 ${kickerSize}px ${fontFamily}`;
    const kickerText = scene.type === 'cta' ? '지금 시작해 보세요' : `${project.style} / ${scene.title}`;
    if (project.fontStyle === 'playful') {
      const kw = Math.min(copyMaxW, ctx.measureText(kickerText).width + kickerSize * 1.1);
      const kh = kickerSize * 1.45;
      roundRectPath(ctx, 0, -kickerSize * 0.2, kw, kh, kh / 2);
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fill();
      ctx.fillStyle = kickerColor;
      ctx.fillText(kickerText, kickerSize * 0.55, 0);
    } else {
      ctx.fillStyle = kickerColor;
      ctx.fillText(kickerText, 0, 0);
    }

    ctx.fillStyle = textColor;
    ctx.font = `${capWeight} ${captionSize}px ${fontFamily}`;
    const lines = wrapLines(ctx, shownCaption, copyMaxW).slice(0, 4);
    const lineH = captionSize * 1.32;
    lines.forEach((line, idx) => ctx.fillText(line, 0, kickerSize * 1.7 + idx * lineH));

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

    // Subtitle
    if (showSubs && scene.narration) {
      const large = subStyle.size === 'large';
      const subFont = Math.round(unit * (large ? 0.044 : 0.032));
      ctx.font = `${large ? '700' : '600'} ${subFont}px ${fontFamily}`;
      const subLines = wrapLines(ctx, scene.narration, W * 0.82).slice(0, 2);
      const boxH = subLines.length * subFont * 1.45 + subFont * 0.9;
      const boxW = Math.min(W * 0.88, Math.max(...subLines.map(l => ctx.measureText(l).width)) + subFont * 2.4);
      const bx = (W - boxW) / 2;
      const by = subStyle.position === 'top' ? H * 0.125 : H * 0.935 - boxH;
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

    // Creator / school watermark
    const wm = String(project.watermark || '').trim();
    if (wm) {
      const wf = Math.round(unit * 0.02);
      ctx.save();
      ctx.font = `600 ${wf}px ${fontFamily}`;
      const tw = ctx.measureText(wm).width;
      const pw = tw + wf * 1.4, ph = wf * 1.7;
      roundRectPath(ctx, W * 0.95 - pw, H * 0.98 - ph - 4, pw, ph, ph / 2);
      ctx.fillStyle = 'rgba(10, 18, 43, 0.55)';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(wm, W * 0.95 - pw / 2, H * 0.98 - ph / 2 - 4);
      ctx.restore();
    }

    // Bottom 3px accent progress bar
    if (project.showProgressBar !== false && project.duration > 0 && elapsedTotal > 0) {
      const barH = Math.max(4, Math.round(H * 0.005));
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(0, H - barH, W, barH);
      ctx.fillStyle = accent;
      ctx.fillRect(0, H - barH, W * Math.min(1, elapsedTotal / project.duration), barH);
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

  // High-res 1280x720 (or matching aspect ratio) cover thumbnail PNG exporter
  Y.exportThumbnailPNG = async (project, sceneIndex = 0, showSubtitles = false) => {
    if (!project.scenes.length) throw new Error('먼저 영상 구성을 만들어 주세요.');
    const [W, H] = dimensions(project.ratio || '16:9', '720p');
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    const idx = Math.max(0, Math.min(project.scenes.length - 1, sceneIndex));
    const scene = project.scenes[idx];
    const imgMap = new Map();
    const imgItem = project.images.find(i => i.id === scene.imageId);
    if (imgItem) { const loaded = await loadImage(imgItem.src); if (loaded) imgMap.set(imgItem.id, loaded); }
    const safeUrl = Y.safeURL(project.url);
    const qrUrl = (project.showEndingQr !== false && safeUrl && Y.qrSvgDataUrl) ? Y.qrSvgDataUrl(safeUrl) : '';
    const qrImg = qrUrl ? await loadImage(qrUrl) : null;
    const logoImg = project.logoSrc ? await loadImage(project.logoSrc) : null;
    renderSceneFrame(ctx, W, H, project, scene, idx, Math.min(1, scene.duration * 0.5), imgMap, qrImg, logoImg, showSubtitles, 0);
    return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('썸네일 PNG 생성에 실패했습니다.')), 'image/png'));
  };

  Y.exportVideo = async (project, { quality = '720p', showSubtitles = true, sceneIndex = null, onProgress, onTabHidden, previewCanvas, signal } = {}) => {
    if (!Y.canExportVideo()) throw new Error('이 브라우저는 로컬 동영상 녹화를 지원하지 않습니다. 최신 Chrome 또는 Edge를 사용해 주세요.');
    if (!project.scenes.length) throw new Error('먼저 영상 구성을 만들어 주세요.');

    const singleScene = Number.isInteger(sceneIndex) && sceneIndex >= 0 && sceneIndex < project.scenes.length ? project.scenes[sceneIndex] : null;
    const clipStart = singleScene ? (Number(singleScene.start) || 0) : 0;
    const clipDuration = Math.max(0.5, Number(singleScene ? singleScene.duration : project.duration) || 5);
    const clipEnd = clipStart + clipDuration;
    const targetScenes = singleScene ? [singleScene] : project.scenes;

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
    const logoImg = project.logoSrc ? await loadImage(project.logoSrc) : null;

    let wakeLock = null;
    try { wakeLock = await navigator.wakeLock?.request?.('screen'); } catch {}
    const onVisibility = () => { if (document.hidden) onTabHidden?.(); };
    document.addEventListener('visibilitychange', onVisibility);

    let audioCtx = null, dest = null;
    const scheduledSources = [];
    const hasAnyAudio = !!(project.bgm?.src || targetScenes.some(s => s.sfx?.src || s.voice?.src));

    if (hasAnyAudio && (window.AudioContext || window.webkitAudioContext)) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AC();
        await audioCtx.resume().catch(() => {});
        dest = audioCtx.createMediaStreamDestination();

        // Phase 1: Pre-decode ALL audio buffers before capturing start timestamp (prevents A/V desync)
        const decodedVoices = [];
        const decodedSfx = [];
        for (const s of targetScenes) {
          if (s.voice?.src) {
            const buf = await decodeAudio(audioCtx, s.voice.src);
            if (buf) decodedVoices.push({ scene: s, buf });
          }
          if (s.sfx?.src) {
            const buf = await decodeAudio(audioCtx, s.sfx.src);
            if (buf) decodedSfx.push({ scene: s, buf });
          }
        }
        const decodedBgm = project.bgm?.src ? await decodeAudio(audioCtx, project.bgm.src) : null;

        // Phase 2: Schedule all decoded tracks simultaneously from a fresh timestamp right before recording starts
        const now = audioCtx.currentTime + 0.06;
        const voiceVol = Math.max(0, Math.min(1.5, (project.voiceVolume ?? 100) / 100));
        const sfxVol = Math.max(0, Math.min(1, (project.sfxVolume ?? 65) / 100));
        const voiceWindows = [];

        for (const { scene: s, buf } of decodedVoices) {
          const relStart = Math.max(0, s.start - clipStart);
          const dur = Math.min(buf.duration, s.duration, Math.max(0.05, clipDuration - relStart));
          const src = audioCtx.createBufferSource();
          src.buffer = buf;
          const gain = audioCtx.createGain();
          gain.gain.value = voiceVol;
          src.connect(gain); gain.connect(dest);
          src.start(now + relStart, 0, dur);
          scheduledSources.push(src);
          voiceWindows.push([relStart, relStart + dur]);
        }

        for (const { scene: s, buf } of decodedSfx) {
          const relStart = Math.max(0, s.start - clipStart);
          const src = audioCtx.createBufferSource();
          src.buffer = buf;
          const gain = audioCtx.createGain();
          gain.gain.value = sfxVol;
          src.connect(gain); gain.connect(dest);
          src.start(now + relStart);
          scheduledSources.push(src);
        }

        if (decodedBgm) {
          const canPlayBgm = !!project.bgmLoop || clipStart < decodedBgm.duration;
          if (canPlayBgm) {
            const src = audioCtx.createBufferSource();
            src.buffer = decodedBgm;
            src.loop = !!project.bgmLoop;
            const offset = project.bgmLoop ? (clipStart % decodedBgm.duration) : clipStart;
            const playDur = project.bgmLoop ? clipDuration : Math.min(clipDuration, decodedBgm.duration - clipStart);
            const fadeGain = audioCtx.createGain();
            const duckGain = audioCtx.createGain();
            const vol = Math.max(0, Math.min(1, (project.bgmVolume ?? 35) / 100));
            const fi = singleScene ? 0.08 : Math.max(0.02, Math.min(clipDuration / 2, Number(project.bgmFadeIn) || 0.02));
            const fo = singleScene ? 0.15 : Math.max(0.02, Math.min(clipDuration / 2, Number(project.bgmFadeOut) || 0.02));
            fadeGain.gain.setValueAtTime(0.0001, now);
            fadeGain.gain.linearRampToValueAtTime(vol, now + fi);
            fadeGain.gain.setValueAtTime(vol, Math.max(now + fi, now + playDur - fo));
            fadeGain.gain.linearRampToValueAtTime(0.0001, now + playDur);

            duckGain.gain.setValueAtTime(1, now);
            for (const [vs, ve] of voiceWindows) {
              const ramp = 0.15;
              duckGain.gain.setValueAtTime(1, now + Math.max(0, vs - ramp));
              duckGain.gain.linearRampToValueAtTime(0.32, now + vs);
              duckGain.gain.setValueAtTime(0.32, now + Math.max(vs, ve - ramp));
              duckGain.gain.linearRampToValueAtTime(1, now + Math.min(clipDuration, ve + ramp));
            }
            src.connect(fadeGain); fadeGain.connect(duckGain); duckGain.connect(dest);
            src.start(now, offset, playDur);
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
        const t = Math.min(clipEnd, clipStart + elapsed);
        let idx = singleScene ? sceneIndex : project.scenes.findIndex(s => t < s.end);
        if (idx < 0) idx = project.scenes.length - 1;
        const scene = project.scenes[idx];
        const local = Math.max(0, t - scene.start);

        if (idx !== lastSceneIdx) {
          if (!singleScene && idx === lastSceneIdx + 1 && lastSceneIdx >= 0) {
            prevCtx.clearRect(0, 0, W, H);
            prevCtx.drawImage(shotCanvas, 0, 0);
          } else {
            prevCtx.clearRect(0, 0, W, H);
          }
          lastSceneIdx = idx;
        }

        shotCtx.clearRect(0, 0, W, H);
        renderSceneFrame(shotCtx, W, H, project, scene, idx, local, imgMap, qrImg, logoImg, showSubtitles, t);

        ctx.clearRect(0, 0, W, H);
        const tr = Math.min(1, local / 0.65);
        if (!singleScene && scene.transition === 'crossfade' && idx > 0 && tr < 1) {
          ctx.globalAlpha = 1; ctx.drawImage(prevCanvas, 0, 0);
          ctx.globalAlpha = tr; ctx.drawImage(shotCanvas, 0, 0);
          ctx.globalAlpha = 1;
        } else if (!singleScene && scene.transition === 'slide' && tr < 1) {
          ctx.drawImage(prevCanvas, 0, 0);
          ctx.drawImage(shotCanvas, (1 - tr) * W * 0.15, 0);
        } else if (scene.transition === 'fade' && tr < 1) {
          ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, W, H);
          ctx.globalAlpha = tr; ctx.drawImage(shotCanvas, 0, 0);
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

        onProgress?.({ percent: Math.min(100, Math.round(elapsed / clipDuration * 100)), currentTime: Math.min(clipDuration, elapsed), totalDuration: clipDuration, sceneIndex: idx, totalScenes: project.scenes.length });

        if (elapsed >= clipDuration) {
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
