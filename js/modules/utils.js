window.YVM = window.YVM || {};
(() => {
  const Y = window.YVM;
  Y.clone = value => JSON.parse(JSON.stringify(value));
  Y.id = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  Y.esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  Y.time = seconds => `${Math.floor(seconds / 60).toString().padStart(2,'0')}:${Math.floor(seconds % 60).toString().padStart(2,'0')}`;
  Y.safeURL = value => { try { const u = new URL(value); return ['https:','http:'].includes(u.protocol) ? u.href : ''; } catch { return ''; } };
  Y.download = (name, data, type='text/plain;charset=utf-8') => {
    const blob = data instanceof Blob ? data : new Blob([data], {type});
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url), 30000);
  };
  Y.toast = (message, opts = {}) => {
    const container = document.querySelector('#toasts');
    if (!container) return;
    Array.from(container.children).filter(el => el.dataset.msg === message).forEach(el => el.remove());
    while (container.children.length >= 3) container.firstElementChild.remove();
    const text = String(message || '');
    const type = opts?.type || (/실패|초과|차단|입력해|선택하세요|없습니다|오류|취소|지원하지|올바르지|중복|최대/.test(text) ? 'warn' : /저장|완료|적용|추가|복사|만들었|맞췄|지정|반영|채웠|절약|초기화|불러왔|배치/.test(text) ? 'success' : 'info');
    const el = document.createElement('div');
    el.className = 'toast';
    el.dataset.msg = text;
    el.dataset.type = type;
    if (Y.icon) {
      const ico = document.createElement('span');
      ico.className = 'toast-ico';
      ico.innerHTML = Y.icon(type === 'warn' ? 'alert' : type === 'success' ? 'check' : 'info', 15);
      el.append(ico);
    }
    const span = document.createElement('span');
    span.textContent = text;
    el.append(span);
    if (opts?.actionLabel && typeof opts.onAction === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toast-action';
      btn.textContent = opts.actionLabel;
      btn.onclick = () => { el.remove(); opts.onAction(); };
      el.append(btn);
    }
    container.append(el);
    setTimeout(() => el.remove(), opts?.duration || 5000);
  };
  Y.copy = async text => { try { await navigator.clipboard.writeText(text); Y.toast('클립보드에 복사했습니다.'); } catch { Y.modal('텍스트 복사', `<p class="hint">브라우저의 복사 권한이 없습니다. 아래 내용을 선택하여 복사하세요.</p><textarea readonly>${Y.esc(text)}</textarea>`); document.querySelector('dialog textarea').select(); } };
  Y.modal = (title, html) => { const dialog = document.querySelector('#modal'); dialog.innerHTML = `<div class="close-row"><h2>${Y.esc(title)}</h2><button id="close-modal" aria-label="창 닫기">✕</button></div>${html}`; dialog.querySelector('#close-modal').onclick=()=>dialog.close(); if (!dialog.open) dialog.showModal(); };
  Y.retime = project => { let t=0; project.scenes.forEach(scene => { scene.duration = Math.max(1, Math.min(120, Number(scene.duration) || 5)); scene.start=Math.round(t*100)/100; t+=scene.duration; scene.end=Math.round(t*100)/100; }); project.duration = project.scenes.length ? Math.round(t*100)/100 : Number(project.targetDuration)||60; };
})();
