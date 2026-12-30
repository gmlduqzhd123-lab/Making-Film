(() => {
 const Y=window.YVM,$=s=>document.querySelector(s),e=Y.esc;
 const ui={step:1,selected:null,tab:'summary',sceneTab:'all',mobilePane:'scene',previewCollapsed:false,step4Open:{basic:true,typo:true,brand:true},player:null,position:0,listCollapsed:false,focusMode:false,pickingCallout:false,pickingMask:false,editingMaskIdx:-1};
 let suppressTimelineClickUntil=0;
 const categories=['체육','사회','역사','음악','국어','AI','코딩','놀이','업무효율','기타'];
 const COLOR_PRESETS=[
   {id:'navy',label:'딥네이비',bg:'#162e62',accent:'#9ebeff'},
   {id:'chalk',label:'칠판 그린',bg:'#133a2c',accent:'#6ee7b7'},
   {id:'cream',label:'크림 화이트',bg:'#f8fafc',accent:'#3867f4'},
   {id:'warm',label:'따뜻한 교실',bg:'#432818',accent:'#ffd166'},
   {id:'code',label:'코딩 다크',bg:'#0f172a',accent:'#38bdf8'},
   {id:'coral',label:'봄빛 코랄',bg:'#4a1d35',accent:'#fda4af'}
 ];
 function relLum(hex){
   const m=String(hex||'').match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
   if(!m)return 0;
   const ch=[1,2,3].map(i=>{const v=parseInt(m[i],16)/255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);});
   return 0.2126*ch[0]+0.7152*ch[1]+0.0722*ch[2];
 }
 function contrastRatio(hex1,hex2){
   const l1=relLum(hex1), l2=relLum(hex2);
   return Math.round(((Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05))*10)/10;
 }
 function contrastBadgeHTML(bg,accent){
   const r=contrastRatio(bg,accent);
   const ok=r>=4.5;
   return `<span id="custom-color-contrast" class="contrast-pill ${ok?'ok':'warn'}">${ok?'✓':'⚠'} 강조색 대비 ${r.toFixed(1)}:1 · ${ok?'가독성 좋음':'밝기 차이를 키워보세요'}</span>`;
 }
 const THEME_SWATCHES={
   Adventure:['#142e4e','#76e1c0','#fff'],
   Emotional:['#422e43','#ffd6be','#fff'],
   'Modern Education':['#162e62','#9ebeff','#fff'],
   Game:['#25204f','#aff46a','#fff'],
   Cinematic:['#131c2b','#e1be85','#fff'],
   'Traditional Korea':['#302d28','#ead6a2','#fff'],
   Retro:['#4b3432','#ffd168','#fff'],
   Minimal:['#eef2f8','#3867f4','#1e293b']
 };
 const ROLE_LABELS={hook:'도입 (호기심)',problem:'문제 제기',service:'웹앱 소개',demo:'사용 흐름',feature:'핵심 기능',value:'교육적 가치',emotion:'감성·공감',cta:'마무리 안내 (CTA)'};
 const ROLE_TEMPLATES=[
   {type:'hook',color:'#3867f4',label:'도입 훅',title:'호기심 질문',duration:5,caption:'우리 수업, 이렇게 바뀔 수 있을까요?',narration:'학생들이 스스로 참여하는 새로운 수업 장면을 만나 보세요.'},
   {type:'problem',color:'#e11d48',label:'문제 제기',title:'수업 고민',duration:5,caption:'매번 준비하기 번거로웠던 활동',narration:'복잡한 준비 과정 없이 바로 시작할 수 있는 방법이 필요합니다.'},
   {type:'service',color:'#0ea5e9',label:'웹앱 소개',title:'웹앱 등장',duration:6,caption:'한 번에 해결하는 수업 웹앱',narration:'설치나 로그인 없이 교실 화면에서 바로 여는 웹앱을 소개합니다.'},
   {type:'demo',color:'#0ea5e9',label:'사용 흐름',title:'활용 방법',duration:7,caption:'세 단계로 끝나는 간단한 사용법',narration:'주제를 고르고 활동을 시작하면 결과가 한눈에 정리됩니다.'},
   {type:'feature',color:'#23b5a9',label:'핵심 기능',title:'핵심 기능',duration:7,caption:'수업을 살리는 핵심 기능',narration:'교실 현장에 꼭 필요한 기능을 직관적인 화면에 담았습니다.'},
   {type:'value',color:'#8b5cf6',label:'교육적 가치',title:'교육적 가치',duration:7,caption:'모든 학생이 참여하는 배움',narration:'학생 스스로 탐구하고 기록하며 성장하는 수업 경험을 만듭니다.'},
   {type:'cta',color:'#f59e0b',label:'엔딩 CTA',title:'지금 시작하세요',duration:5,caption:'오늘 수업에서 바로 만나 보세요',narration:'아래 링크와 QR 코드로 지금 바로 체험해 보세요.'}
 ];
 const ANIM_LABELS={fade:'서서히 나타나기',crossfade:'겹치며 전환',slowZoom:'서서히 확대 (줌인)',zoomOut:'서서히 축소 (줌아웃)',panLeft:'왼쪽으로 이동',panRight:'오른쪽으로 이동',slideUp:'아래에서 올라오기',slideDown:'위에서 내려오기',parallax:'입체 패럴랙스',textReveal:'문구 펼쳐지기',float:'부드럽게 떠다니기',pulse:'은은한 강조 (펄스)',blurIn:'흐림에서 선명하게'};
 const TRANSITION_LABELS={fade:'부드럽게 전환',crossfade:'겹치며 전환 (크로스페이드)',slide:'옆으로 밀어 전환',cut:'바로 전환 (컷)'};
 const TEXT_ANIM_LABELS={fade:'서서히 나타나기',typewriter:'타자기 효과',slide:'아래서 올라오기',scale:'확대되며 나타나기',wordReveal:'단어별 등장',lineReveal:'가로로 펼쳐지기'};
 const LAYOUT_LABELS={overlay:'기본 오버레이',split:'좌우 분할 (화면 강조)',focus:'하단 미니 캡션',typo:'타이포그래피 단독'};
 const FIT_LABELS={contain:'전체 보이기 (여백 유지)',cover:'화면 꽉 채우기'};
 const FRAME_LABELS=Object.fromEntries((Y.deviceFrames||[]).map(f=>[f.id,f.label]));
 const POS_POINTS=[['0% 0%','↖'],['50% 0%','↑'],['100% 0%','↗'],['0% 50%','←'],['50% 50%','•'],['100% 50%','→'],['0% 100%','↙'],['50% 100%','↓'],['100% 100%','↘']];

 const options=(items,value,labels=null)=>items.map(item=>`<option value="${e(item)}" ${item===value?'selected':''}>${e(labels?.[item]||item)}</option>`).join('');
 const field=(label,key,value,type='text',placeholder='')=>`<label class="field">${label}<input type="${type}" data-project="${key}" value="${e(value)}" ${placeholder?`placeholder="${e(placeholder)}"`:''}></label>`;
 const select=(label,key,items,value,labels=null)=>`<label class="field">${label}<select data-project="${key}">${options(items.includes(value)?items:[value,...items],value,labels)}</select></label>`;

 function formatMB(bytes){return (bytes/(1024*1024)).toFixed(1);}
 function qrTooLongWarning(p){
   const u=Y.safeURL(p.url)||p.url;
   if(!u||!Y.qrCanEncode||Y.qrCanEncode(u))return '';
   return `<div class="warning"><span>⚠ URL이 ${Y.qrMaxBytes}바이트를 초과해 엔딩 QR 코드를 생성할 수 없습니다. 단축 URL을 입력해 주세요.</span></div>`;
 }
 function stepDone(p,n){
   if(n===1)return !!p.title.trim();
   if(n===2)return p.features.some(f=>f.trim());
   if(n===3)return p.images.length>0||!!p.prd;
   if(n===4)return p.audience.length>0;
   return p.scenes.length>0;
 }
 function narrationMeterHTML(s){
   const chars=Array.from((s.narration||'').trim()).length;
   const est=Y.estimateNarrationSec(s.narration||'');
   const ratio=s.duration?Math.min(100,Math.round(est/s.duration*100)):0;
   const over=est>s.duration;
   return `<div class="narration-meter ${over?'over':''}" id="narration-meter"><div class="meter-row"><span>${chars}자 · 예상 발화 <b>${est}초</b> / 장면 ${s.duration}초</span>${over?'<button type="button" id="fit-scene-duration" class="small">시간 자동 맞추기</button>':'<span class="hint">적절한 길이</span>'}</div><div class="meter-track"><div class="meter-fill" style="width:${ratio}%"></div></div></div>`;
 }
 function imageUsageMap(p){
   const map=new Map();
   p.scenes.forEach((s,i)=>{if(!s.imageId)return;const arr=map.get(s.imageId)||[];arr.push(i+1);map.set(s.imageId,arr);});
   return map;
 }
 function wizard(p){
  let html='';
  if(ui.step===1)html=`<h2 class="step-title">어떤 웹앱인가요?</h2><p class="hint">소개할 웹앱의 이야기를 알려주세요.</p>${field('웹앱 이름 *','title',p.title)}${field('웹앱 URL','url',p.url,'url')}<p class="hint">URL은 엔딩 링크와 QR 코드 생성에 쓰입니다. 자동 분석·캡처는 하지 않습니다.</p><div id="qr-url-warn">${qrTooLongWarning(p)}</div>${field('한 줄 소개','description',p.description)}${select('웹앱 분야','category',categories,p.category)}<div class="inline">${select('교과','subject',['국어','수학','사회','과학','영어','체육','음악','미술','실과','창체'],p.subject)}${select('학년','grade',['1학년','2학년','3학년','4학년','5학년','6학년','전학년'],p.grade)}</div>${select('활용 유형','usage',['도입','전개','정리','40분 전체수업','프로젝트','가정학습'],p.usage)}`;
  if(ui.step===2)html=`<h2 class="step-title">핵심 기능을 골라요</h2><p class="hint">가장 중요한 기능부터 최대 5개.<br>드래그하거나 화살표로 순서를 바꿔요.</p><div id="feature-list">${p.features.map((f,i)=>`<div class="feature-row" draggable="true" data-feature="${i}"><span class="grip" aria-hidden="true">⠿</span><input aria-label="핵심 기능 ${i+1}" value="${e(f)}" data-feature-input="${i}" placeholder="기능 ${i+1}"><button class="quiet small" data-feature-up="${i}" aria-label="기능 ${i+1} 위로" ${i===0?'disabled':''}>↑</button><button class="quiet small danger" data-feature-delete="${i}" aria-label="기능 ${i+1} 삭제">×</button></div>`).join('')}</div><button id="feature-add" class="full" ${p.features.length>=5?'disabled':''}>＋ 기능 추가</button><div class="mini-note">입력한 순서대로 주요 장면에 배치됩니다. 네 번째·다섯 번째 기능은 교육적 가치 장면에서 함께 소개해요.</div>${field('로그인 여부 / 접근 방법','login',p.login)}${field('수업 소요 시간 (분)','classTime',p.classTime)}${field('학생 참여 방식','participation',p.participation)}`;
  if(ui.step===3){
    const usage=Y.store.usage(), usedMap=imageUsageMap(p);
    const unusedCount=p.scenes.length?p.images.filter(img=>!(usedMap.get(img.id)?.length)).length:0;
    html=`<h2 class="step-title">실제 화면을 넣어요</h2><p class="hint">최소 1장 · 권장 5–10장 · <b class="desktop-only">Ctrl+V 붙여넣기 가능</b><b class="touch-only">사진첩에서 바로 선택</b><br>PNG, JPG, WEBP / 한 장당 20MB 이하</p><label class="dropzone" id="image-drop">＋<strong><span class="desktop-only">클릭하거나 이미지를 놓으세요</span><span class="touch-only">터치해서 사진첩·파일 선택</span></strong><small><span class="desktop-only">캡처 후 Ctrl+V로 바로 붙여 넣을 수 있어요 (최대 1920px)</span><span class="touch-only">여러 장을 한 번에 올릴 수 있어요 (최대 1920px 자동 정리)</span></small><input id="image-files" type="file" accept="image/png,image/jpeg,image/webp" multiple hidden></label><div class="check-row"><label><input id="webp-option" type="checkbox" checked> WebP로 용량 줄이기</label></div>${p.images.length&&p.scenes.length?'<div class="actions" style="margin-bottom:10px"><button type="button" id="auto-assign-images" class="small full">빈 장면에 이미지 자동 채우기</button></div>':''}${p.images.length?`<div class="actions" style="margin-bottom:6px"><button type="button" id="compress-images" class="small full">이미지 용량 최적화 (로컬 ${formatMB(usage.bytes)}MB${usage.idbBytes?` · 대용량 ${formatMB(usage.idbBytes)}MB`:''})</button></div>`:''}${unusedCount?`<div class="actions" style="margin-bottom:8px"><button type="button" id="cleanup-unused-images" class="quiet small danger full">미사용 이미지 ${unusedCount}장 일괄 정리</button></div>`:''}<div class="asset-grid">${p.images.map((img,i)=>{const nums=usedMap.get(img.id)||[];return `<div class="asset-card" draggable="true" data-image="${e(img.id)}"><span class="asset-usage ${nums.length?'':'unused'}">${nums.length?`장면 ${nums.join(',')}`:'미사용'}</span><img src="${e(img.src)}" alt="${e(img.name)}" loading="lazy"><input aria-label="이미지 ${i+1} 장면 이름" data-image-name="${e(img.id)}" value="${e(img.name)}"><div class="actions"><button class="quiet small" data-image-up="${i}" aria-label="이미지 ${i+1} 위로" ${i===0?'disabled':''}>↑</button><button class="quiet small" data-image-down="${i}" aria-label="이미지 ${i+1} 아래로" ${i===p.images.length-1?'disabled':''}>↓</button><button class="quiet small danger" data-image-delete="${e(img.id)}" aria-label="이미지 ${i+1} 삭제">삭제</button></div></div>`;}).join('')}</div><p class="asset-drag-hint"><span class="desktop-only">이미지를 오른쪽 장면 카드에 끌어다 놓아도 적용됩니다.</span><span class="touch-only">↑/↓ 버튼으로 이미지 순서를 바꿀 수 있습니다.</span></p>`;
  }
  if(ui.step===4){
    const ratio=p.ratio||'16:9';
    const sub=p.subtitleStyle||{position:'bottom',size:'normal',theme:'box'};
    const fontStyle=p.fontStyle||'modern';
    const recFont=Y.recommendFont?Y.recommendFont(p.style):'modern';
    const recFontLabel=(Y.fontStyles||[]).find(f=>f.id===recFont)?.label||'모던 고딕';
    const presetLabels=Object.fromEntries((Y.storyPresets||[]).map(x=>[x.id,x.label]));
    const ccBg=p.customColors?.bg||'#162e62', ccAccent=p.customColors?.accent||'#9ebeff';
    html=`<h2 class="step-title">영상의 분위기를 정해요</h2><p class="hint">${e(p.category)} 분야 추천: <b>${e(Y.recommend(p.category))}</b></p>
      <details class="step4-group" data-s4-group="basic" ${ui.step4Open.basic?'open':''}><summary>기본 화면 · 영상 스타일</summary><div class="step4-group-body">
        <span class="label">화면 비율</span><div class="ratio-grid">${[['16:9','가로 16:9'],['9:16','세로 9:16'],['1:1','정사각 1:1']].map(([r,lbl])=>`<button type="button" class="ratio-option ${ratio===r?'active':''}" data-ratio="${r}" aria-pressed="${ratio===r}"><i></i><span>${lbl}</span></button>`).join('')}</div>
        <div class="inline">${select('영상 길이','targetDuration',[30,45,60,90].map(String),String(p.targetDuration))}${select('스토리 구성','storyPreset',(Y.storyPresets||[]).map(x=>x.id),p.storyPreset||'standard',presetLabels)}</div>
        <div class="inline">${select('영상 목적','purpose',['서비스 소개','수업 활용 소개','SNS 홍보','교사 대상 홍보','학생 대상 안내','연구대회/발표'],p.purpose)}${select('영상 분위기','mood',['밝고 신나는','따뜻하고 감동적인','고급스럽고 차분한','게임 같은','영화 예고편 같은','다큐멘터리 같은','교육 방송 같은'],p.mood)}</div>
        <span class="label">영상 스타일</span><div class="template-grid">${Y.catalog.templates.map(t=>{const sw=THEME_SWATCHES[t.id]||['#162e62',t.color,'#fff'];return `<button class="template-option ${p.style===t.id?'active':''}" data-style="${t.id}" aria-pressed="${p.style===t.id}" style="--swatch-bg:${sw[0]};--swatch-accent:${sw[1]};--swatch-ink:${sw[2]}"><span class="swatch-preview"><span>${e(t.label)}</span></span><span class="swatch-meta"><b>${e(t.id)}</b></span></button>`;}).join('')}</div>
      </div></details>
      <details class="step4-group" data-s4-group="typo" ${ui.step4Open.typo?'open':''}><summary>글꼴 · 자막 스타일</summary><div class="step4-group-body">
        <span class="label">영상 글꼴 · 추천: ${e(recFontLabel)}</span><div class="font-grid">${(Y.fontStyles||[]).map(f=>`<button type="button" class="font-option ${fontStyle===f.id?'active':''}" data-font-style="${f.id}" aria-pressed="${fontStyle===f.id}"><span class="font-sample" style="font-family:${f.family}">${e(f.label)}</span><small style="font-family:${f.family}">${e(f.sample)}</small></button>`).join('')}</div>
        <div class="inline"><label class="field">자막 위치<select data-sub-style="position"><option value="bottom" ${sub.position!=='top'?'selected':''}>하단</option><option value="top" ${sub.position==='top'?'selected':''}>상단</option></select></label><label class="field">자막 크기<select data-sub-style="size"><option value="normal" ${sub.size!=='large'?'selected':''}>보통</option><option value="large" ${sub.size==='large'?'selected':''}>크게 (교실 TV)</option></select></label></div>
        <label class="field">자막 배경<select data-sub-style="theme"><option value="box" ${sub.theme!=='outline'?'selected':''}>반투명 배경 박스</option><option value="outline" ${sub.theme==='outline'?'selected':''}>외곽선 강조 (화면 가림 최소)</option></select></label>
      </div></details>
      <details class="step4-group" data-s4-group="brand" ${ui.step4Open.brand?'open':''}><summary>대상 · 브랜딩 · 기본값</summary><div class="step4-group-body">
        <span class="label">누구에게 보여줄까요?</span><div class="check-row audience-grid">${['학생','교사','학부모','교육 관계자'].map(a=>`<label><input type="checkbox" data-audience="${a}" ${p.audience.includes(a)?'checked':''}>${a}</label>`).join('')}</div>
        <div class="check-row"><label><input type="checkbox" id="ending-qr-toggle" ${p.showEndingQr!==false?'checked':''}> 엔딩 QR 코드 표시</label><label><input type="checkbox" id="progress-bar-toggle" ${p.showProgressBar!==false?'checked':''}> 하단 진행률 바 표시</label></div>${qrTooLongWarning(p)}
        <div class="check-row"><label><input type="checkbox" id="custom-color-toggle" ${p.customColors?.enabled?'checked':''}> 우리 학교·웹앱 맞춤 색상 직접 지정</label></div>
        ${p.customColors?.enabled?`<div class="color-preset-grid" aria-label="추천 학교 색상 팔레트">${COLOR_PRESETS.map(cp=>`<button type="button" class="color-preset-chip" data-color-preset="${cp.id}"><i style="background:linear-gradient(135deg,${cp.bg} 55%,${cp.accent} 55%)"></i><span>${e(cp.label)}</span></button>`).join('')}</div><div class="custom-color-row"><label class="field">배경색<input type="color" id="custom-bg-color" value="${e(ccBg)}"></label><label class="field">강조색<input type="color" id="custom-accent-color" value="${e(ccAccent)}"></label></div>${contrastBadgeHTML(ccBg,ccAccent)}`:''}
        ${field('제작자 / 학교 워터마크','watermark',p.watermark||'','text','예: ○○초 엽쌤 제작')}
        <div class="actions" style="margin:-4px 0 10px"><label class="button small" for="logo-file">${Y.icon('image',14)} 브랜드 로고 추가<input type="file" id="logo-file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden></label>${p.logoSrc?'<button type="button" id="logo-remove" class="quiet small danger">로고 삭제</button>':''}</div>
        <div class="actions"><button type="button" id="save-default-preset" class="small full">${Y.icon('bookmark',14)} 현재 스타일을 내 기본값으로 저장</button>${Y.store.hasDefaultPreset()?'<button type="button" id="clear-default-preset" class="quiet small full">저장한 기본 스타일 초기화</button>':''}</div>
      </div></details>`;
  }
  if(ui.step===5){
    const checks=[
      [1,'웹앱 이름',!!p.title.trim(),p.title||'미입력'],
      [2,'핵심 기능',p.features.some(f=>f.trim()),`${p.features.filter(f=>f.trim()).length}개`],
      [3,'화면 자료',p.images.length>0||!!p.prd,p.images.length?`${p.images.length}장`:(p.prd?'PRD 초안':'0장')],
      [4,'영상 대상',p.audience.length>0,p.audience.join('·')||'미선택']
    ];
    const presetLabels=Object.fromEntries((Y.storyPresets||[]).map(x=>[x.id,x.label]));
    const bgmPreset=p.bgm?.preset||'';
    const sfxVol=p.sfxVolume??65, voiceVol=p.voiceVolume??100;
    html=`<h2 class="step-title">이제, 영상 한 편.</h2><p class="hint">입력한 내용을 바탕으로 콘티, 내레이션, 자막과 장면을 한 번에 구성해요.</p><div class="preflight-list">${checks.map(([step,label,ok,val])=>`<div class="preflight-item ${ok?'ok':'miss'}"><span>${ok?'✓':'!'} <b>${label}</b> · ${e(val)}</span>${ok?'':`<button type="button" class="quiet small" data-step="${step}">입력 →</button>`}</div>`).join('')}</div>${select('스토리 구성 프리셋','storyPreset',(Y.storyPresets||[]).map(x=>x.id),p.storyPreset||'standard',presetLabels)}<div class="mini-note"><b>${e(p.title || '웹앱 이름 미입력')}</b><br>${p.targetDuration}초 · ${e(p.ratio||'16:9')} · ${e(p.style)}</div><button id="generate" class="primary full large">${Y.icon('sparkle',16)} ${p.scenes.length?'영상 구성 다시 만들기':'영상 구성 만들기'}</button>${p.scenes.length?'<p class="hint">다시 만들면 현재 장면 편집이 대체됩니다. 되돌리기로 복구할 수 있어요.</p>':''}<div class="mini-note">API 없이 규칙과 템플릿으로 만듭니다. 실제 기능과 수업 맥락에 맞게 문구를 다듬어 주세요.</div><details class="audio-settings"><summary>배경음악 · 3채널 볼륨 · 효과음</summary><label class="field">내장 배경음악 팩 (저작권 걱정 없음)<div class="sfx-row"><select id="bgm-preset"><option value="">선택 안 함</option>${(Y.bgmPresets||[]).map(pr=>`<option value="${e(pr.id)}" ${bgmPreset===pr.id?'selected':''}>${e(pr.label)}</option>`).join('')}</select><button type="button" id="bgm-preview" class="small" ${bgmPreset?'':'disabled'} aria-label="배경음악 미리듣기">▶</button></div></label><button type="button" id="bgm-auto" class="small full" style="margin:-6px 0 10px">${Y.icon('music',14)} 스타일 추천 내장 BGM 자동 적용</button><label class="file-upload-btn" for="bgm-file">${Y.icon('music',14)} 내 배경음악 업로드 (MP3·WAV·OGG·M4A)<input id="bgm-file" type="file" accept=".mp3,.wav,.ogg,.m4a,.webm" hidden></label>${p.bgm?`<div class="audio-chip"><span>♪ ${e(p.bgm.name)}</span><button id="bgm-remove" class="quiet small danger">삭제</button></div>`:'<p class="hint">음악은 선택 사항입니다. 15MB 이하 · 목소리 재생 시 자동 덕킹</p>'}<div class="mixer-grid"><label class="field">BGM 볼륨 <span id="volume-label">${p.bgmVolume}%</span><input type="range" id="bgm-volume" min="0" max="100" value="${p.bgmVolume}"></label><label class="field">효과음 볼륨 <span id="sfx-volume-label">${sfxVol}%</span><input type="range" id="sfx-volume" min="0" max="100" value="${sfxVol}"></label><label class="field">목소리 볼륨 <span id="voice-volume-label">${voiceVol}%</span> <small class="hint">(100%+ 증폭)</small><input type="range" id="voice-volume" min="0" max="150" value="${voiceVol}"></label></div><div class="inline"><label class="field">페이드 인 (초)<input type="number" data-project="bgmFadeIn" min="0" max="30" value="${e(p.bgmFadeIn)}"></label><label class="field">페이드 아웃 (초)<input type="number" data-project="bgmFadeOut" min="0" max="30" value="${e(p.bgmFadeOut)}"></label></div><label><input type="checkbox" id="bgm-loop" ${p.bgmLoop?'checked':''}> 반복 재생</label>${p.scenes.length?`<button type="button" id="apply-recommended-sfx" class="small full" style="margin-top:10px">${Y.icon('sparkle',14)} 모든 장면에 추천 내장 효과음 배치</button>`:''}<p class="hint">추천 BGM: ${e(p.bgmStyle || Y.catalog.templates.find(t=>t.id===p.style)?.bgm)}.</p></details>`;
  }
  if(ui.step===1)html=`<div class="prd-entry"><button id="prd-import" class="primary full">${Y.icon('sparkle',15)} PRD 넣고 자동 작성</button><p class="hint">파일 또는 텍스트로 입력을 한 번에.<br>스크린샷 없이도 영상 초안을 만들 수 있어요.</p></div>`+html;
  const stepNames=['등록','특징','화면','스타일','제작'];
  return `<section class="panel settings-panel"><div class="panel-head"><h2>영상 만들기</h2><span class="badge">STEP ${ui.step} / 5</span></div><nav class="wizard-steps" aria-label="제작 단계">${stepNames.map((title,i)=>`<button class="step-button ${ui.step===i+1?'active':(stepDone(p,i+1)?'done':'')}" data-step="${i+1}" aria-label="${i+1}단계 ${title}" ${ui.step===i+1?'aria-current="step"':''}><strong>${stepDone(p,i+1)&&ui.step!==i+1?'✓':i+1}</strong><span>${title}</span></button>`).join('')}</nav><div class="panel-content">${html}<div class="step-nav"><button id="step-prev" ${ui.step===1?'disabled':''}>← 이전</button>${ui.step<5?'<button id="step-next" class="primary">다음 →</button>':''}</div></div></section>`;
 }

 function sceneFieldsHTML(p){
  const s=p.scenes.find(s=>s.id===ui.selected);
  if(!s)return '<div class="panel-content hint">영상 구성을 만들거나 장면을 추가하면 여기서 편집할 수 있어요.</div>';
  const rec=Y.voiceRecorder?.isRecording()&&Y.voiceRecorder.sceneId()===s.id;
  const sfxPreset=s.sfx?.preset||'';
  const c=s.callout;
  const curPos=s.imagePos||'50% 50%';
  const show=sec=>ui.sceneTab==='all'||ui.sceneTab===sec;
  return `<div class="scene-subtabs" role="tablist" aria-label="장면 편집 분류">
    ${[['all','전체'],['content','내용'],['visual','화면·연출'],['audio','음성·효과']].map(([k,lbl])=>`<button type="button" data-scene-tab="${k}" class="${ui.sceneTab===k?'active':''}" aria-pressed="${ui.sceneTab===k}">${lbl}</button>`).join('')}
  </div><div class="scene-fields">
    <div class="actions" style="margin-bottom:12px">
      <button id="scene-up" class="small" ${p.scenes[0]===s?'disabled':''} aria-label="선택 장면 위로">↑</button>
      <button id="scene-down" class="small" ${p.scenes.at(-1)===s?'disabled':''} aria-label="선택 장면 아래로">↓</button>
      <button id="scene-duplicate" class="small">복제</button>
      <button id="scene-delete" class="small danger">삭제</button>
    </div>

    <div class="scene-section-card" data-scene-section="content" ${show('content')?'':'hidden'}>
      <label class="field">장면 이름<input data-scene-field="title" value="${e(s.title)}"></label>
      <div class="inline">
        <label class="field">시작 시간<input value="${Y.time(s.start)}" readonly aria-label="장면 시작 시간 자동 계산"></label>
        <div class="field"><label for="scene-duration-input">장면 길이 (초)</label><div class="dur-stepper"><button type="button" id="scene-dur-dec" class="small" aria-label="장면 길이 0.5초 줄이기">−</button><input id="scene-duration-input" data-scene-field="duration" type="number" min="1" max="120" step="0.1" value="${s.duration}"><button type="button" id="scene-dur-inc" class="small" aria-label="장면 길이 0.5초 늘리기">＋</button></div></div>
      </div>
      <p class="hint" id="scene-end-hint">종료 ${Y.time(s.end)} · 앞 장면과 이어지도록 시간을 자동 정렬해요.</p>
      <label class="field">화면 문구<textarea data-scene-field="caption">${e(s.caption)}</textarea></label>
      <label class="field">내레이션 / 자막<textarea data-scene-field="narration">${e(s.narration)}</textarea></label>
      ${narrationMeterHTML(s)}
    </div>

    <div class="scene-section-card" data-scene-section="visual" ${show('visual')?'':'hidden'}>
      <div class="scene-section-title"><span>화면 &amp; 연출</span><button type="button" id="apply-effects-all" class="quiet small">전체 장면 적용</button></div>
      <label class="field">화면 이미지
        <div class="sfx-row">
          <select data-scene-field="imageId"><option value="">이미지 없음 (타이포그래피)</option>${p.images.map(img=>`<option value="${e(img.id)}" ${img.id===s.imageId?'selected':''}>${e(img.name)}</option>`).join('')}</select>
          <label class="button small" for="scene-quick-image" title="새 스크린샷 바로 추가">${Y.icon('image',14)} 추가<input type="file" id="scene-quick-image" accept="image/png,image/jpeg,image/webp" hidden></label>
        </div>
      </label>
      ${!s.imageId?'<button id="image-prompt" class="full small" style="margin:-4px 0 12px">이미지 프롬프트 만들기</button>':''}
      <div class="inline">
        <label class="field">장면 배치<select data-scene-field="layout">${options(['overlay','split','focus','typo'],s.layout||'overlay',LAYOUT_LABELS)}</select></label>
        <label class="field">디바이스 목업<select data-scene-field="deviceFrame">${options(['none','card','browser','tablet'],s.deviceFrame||'none',FRAME_LABELS)}</select></label>
      </div>
      <div class="inline">
        <label class="field">이미지 맞춤<select data-scene-field="imageFit">${options(['contain','cover'],s.imageFit||'contain',FIT_LABELS)}</select></label>
        <div class="field"><span style="font-weight:600;font-size:12px">이미지 초점</span>
          <div class="pos-grid">${POS_POINTS.map(([val,sym])=>`<button type="button" class="pos-btn ${curPos===val?'active':''}" data-image-pos="${val}" aria-label="초점 ${val}" aria-pressed="${curPos===val}">${sym}</button>`).join('')}</div>
        </div>
      </div>
      <label class="field">배경 어둡기 <span id="shade-label">${s.shade??65}%</span><input type="range" id="scene-shade" min="0" max="100" value="${s.shade??65}"></label>
      <div class="callout-box">
        <div class="actions" style="justify-content:space-between;margin-bottom:${c?'8px':'0'}">
          <strong style="font-size:13px">${Y.icon('target',14)} 화면 강조 박스</strong>
          <div class="actions">
            ${c?`<button type="button" id="callout-pick" class="small ${ui.pickingCallout?'primary':''}">${ui.pickingCallout?'미리보기 드래그 중…':'화면에서 지정'}</button>`:''}
            <button type="button" id="callout-toggle" class="small ${c?'danger':''}">${c?'제거':'추가'}</button>
          </div>
        </div>
        ${c?`
          <label class="field">강조 라벨<input id="callout-label" maxlength="40" value="${e(c.label||'')}" placeholder="예: 여기를 눌러요"></label>
          <div class="inline">
            <label class="field">가로 위치 (${Math.round(c.x)}%)<input type="range" data-callout="x" min="0" max="90" value="${Math.round(c.x)}"></label>
            <label class="field">세로 위치 (${Math.round(c.y)}%)<input type="range" data-callout="y" min="0" max="90" value="${Math.round(c.y)}"></label>
          </div>
          <div class="inline">
            <label class="field">너비 (${Math.round(c.w)}%)<input type="range" data-callout="w" min="8" max="80" value="${Math.round(c.w)}"></label>
            <label class="field">높이 (${Math.round(c.h)}%)<input type="range" data-callout="h" min="8" max="70" value="${Math.round(c.h)}"></label>
          </div>
        `:''}
      </div>
      <div class="mask-box">
        <div class="actions" style="justify-content:space-between">
          <strong style="font-size:13px">${Y.icon('eyeOff',14)} 개인정보 가림 (모자이크)</strong>
          <div class="actions">
            <button type="button" id="mask-pick" class="small ${ui.pickingMask?'primary':''}">${ui.pickingMask?'미리보기 드래그 중…':'드래그 추가'}</button>
            <button type="button" id="mask-add" class="small">빠른 추가</button>
            ${(s.masks||[]).length&&s.imageId&&p.scenes.some(x=>x.id!==s.id&&x.imageId===s.imageId)?'<button type="button" id="mask-copy-same" class="small">같은 이미지에 복사</button>':''}
            ${(s.masks||[]).length?'<button type="button" id="mask-clear" class="quiet small danger">모두 제거</button>':''}
          </div>
        </div>
        ${(s.masks||[]).length?`<div class="mask-list">${(s.masks||[]).map((m,idx)=>`<div class="mask-item"><div class="mask-row"><span data-mask-summary="${idx}">가림 ${idx+1} · ${Math.round(m.x)}%, ${Math.round(m.y)}% (${Math.round(m.w)}×${Math.round(m.h)}%)</span><div class="actions"><button type="button" data-mask-edit="${idx}" class="quiet small ${ui.editingMaskIdx===idx?'primary':''}">${ui.editingMaskIdx===idx?'완료':'조정'}</button><button type="button" data-mask-del="${idx}" class="quiet small danger">삭제</button></div></div>${ui.editingMaskIdx===idx?`<div class="mask-edit-grid"><div class="inline"><label class="field">가로 (${Math.round(m.x)}%)<input type="range" data-mask-idx="${idx}" data-mask-prop="x" min="0" max="95" value="${Math.round(m.x)}"></label><label class="field">세로 (${Math.round(m.y)}%)<input type="range" data-mask-idx="${idx}" data-mask-prop="y" min="0" max="95" value="${Math.round(m.y)}"></label></div><div class="inline"><label class="field">너비 (${Math.round(m.w)}%)<input type="range" data-mask-idx="${idx}" data-mask-prop="w" min="4" max="95" value="${Math.round(m.w)}"></label><label class="field">높이 (${Math.round(m.h)}%)<input type="range" data-mask-idx="${idx}" data-mask-prop="h" min="3" max="85" value="${Math.round(m.h)}"></label></div></div>`:''}</div>`).join('')}</div>`:'<p class="hint" style="margin:6px 0 0">학생 이름·학번 등 가릴 영역을 미리보기 위에서 드래그해 모자이크 처리하세요.</p>'}
      </div>
      <div class="inline">
        <label class="field">장면 역할<select data-scene-field="type">${options(['hook','problem','service','demo','feature','value','emotion','cta'],s.type,ROLE_LABELS)}</select></label>
        <label class="field">화면 움직임<select data-scene-field="animation">${options(Y.catalog.presets.animations,s.animation,ANIM_LABELS)}</select></label>
      </div>
      <div class="inline">
        <label class="field">장면 전환<select data-scene-field="transition">${options(Y.catalog.presets.transitions,s.transition,TRANSITION_LABELS)}</select></label>
        <label class="field">문구 효과<select data-scene-field="textAnimation">${options(Y.catalog.presets.textAnimations,s.textAnimation,TEXT_ANIM_LABELS)}</select></label>
      </div>
    </div>

    <div class="scene-section-card" data-scene-section="audio" ${show('audio')?'':'hidden'}>
      <div class="scene-section-title"><span>음성 내레이션 &amp; 효과음</span></div>
      <div class="voice-box">
        <div class="voice-title"><span>${Y.icon('mic',14)} 선생님 목소리 녹음</span>${rec?'<span class="badge danger" id="voice-timer">녹음 중 00:00</span>':''}</div>
        <div class="actions">
          <button type="button" id="voice-record-btn" class="small ${rec?'danger':'primary'}">${rec?'■ 녹음 중지':'● 이 장면 녹음'}</button>
          <button type="button" id="voice-studio-btn" class="small">${Y.icon('list',13)} 연속 녹음</button>
          <label class="button small" for="voice-file">음성 파일<input type="file" id="voice-file" accept=".mp3,.wav,.ogg,.webm,.m4a" hidden></label>
        </div>
        ${rec?'<div class="voice-meter"><i id="voice-level"></i></div>':''}
        ${s.voice?`<div class="audio-chip"><span>${Y.icon('mic',13)} ${e(s.voice.name)}</span><div class="actions"><button type="button" id="voice-play" class="quiet small">▶</button>${s.voice.duration?'<button type="button" id="voice-fit" class="quiet small">길이 맞춤</button>':''}<button type="button" id="voice-remove" class="quiet small danger">삭제</button></div></div>`:'<p class="hint" style="margin:6px 0 0">녹음한 목소리는 미리보기·HTML·ZIP·동영상에 포함되며, 배경음악은 자동으로 낮아집니다.</p>'}
      </div>
      <label class="field">내장 효과음 프리셋
        <div class="sfx-row">
          <select id="sfx-preset"><option value="">선택 안 함</option>${(Y.sfxPresets||[]).map(pr=>`<option value="${e(pr.id)}" ${sfxPreset===pr.id?'selected':''}>${e(pr.label)}</option>`).join('')}</select>
          <button type="button" id="sfx-preview" class="small" ${sfxPreset?'':'disabled'}>▶</button>
        </div>
      </label>
      <label class="file-upload-btn" for="sfx-file">${Y.icon('music',14)} 효과음 직접 업로드 (MP3·WAV·OGG·M4A)<input type="file" id="sfx-file" accept=".mp3,.wav,.ogg,.m4a,.webm" hidden></label>
      ${s.sfx?`<div class="audio-chip"><span>${Y.icon('music',13)} ${e(s.sfx.name)}</span><button id="sfx-remove" class="quiet small danger">삭제</button></div>`:''}
    </div>
  </div>`;
 }

 function sceneEditor(p){
  const menuItems=ROLE_TEMPLATES.map(t=>`<button type="button" data-add-role="${t.type}"><span class="role-dot" style="background:${t.color}"></span>${e(t.label)} (${t.duration}초)</button>`).join('');
  return `<aside class="panel right-panel"><div class="panel-head"><h2>장면 편집</h2><div class="actions"><button type="button" id="toggle-scene-list" class="quiet small" aria-pressed="${ui.listCollapsed}">${ui.listCollapsed?'목록 펼치기':'목록 접기'}</button><div class="scene-add-split"><button id="scene-add" class="small" aria-label="장면 추가">＋ 추가</button><button type="button" id="scene-add-menu" class="small" aria-label="역할별 장면 삽입 메뉴" aria-expanded="false">${Y.icon('chevronDown',12)}</button><div class="scene-add-popover" id="scene-add-popover" hidden>${menuItems}</div></div></div></div><div class="scene-list-wrap ${ui.listCollapsed?'collapsed':''}" id="scene-list-wrap"><div class="scene-list">${p.scenes.map((s,i)=>{const img=p.images.find(img=>img.id===s.imageId);const dots=`${s.voice?'<span title="음성 녹음">●</span>':''}${s.sfx?'<span title="효과음">♪</span>':''}${s.callout?'<span title="강조 박스">◎</span>':''}${(s.masks||[]).length?'<span title="개인정보 가림">■</span>':''}`;return `<div class="scene-item ${s.id===ui.selected?'selected':''}" draggable="true" data-scene="${e(s.id)}" tabindex="0" role="button" aria-label="장면 ${i+1}: ${e(s.title)}" aria-pressed="${s.id===ui.selected}"><span class="grip" aria-hidden="true">⠿</span>${img?`<img src="${e(img.src)}" alt="" loading="lazy">`:`<div class="scene-thumb">${i+1}</div>`}<div class="scene-meta"><strong>${String(i+1).padStart(2,'0')} ${e(s.title)}</strong><small><span>${Y.time(s.start)}–${Y.time(s.end)} · ${s.duration}초</span>${dots?`<span class="scene-flags">${dots}</span>`:''}</small></div></div>`;}).join('')}</div></div><div class="scene-fields-scroll" id="scene-fields-wrap">${sceneFieldsHTML(p)}</div></aside>`;
 }

 function quickFixBarHTML(p,q){
   if(!p.scenes.length)return '';
   const needsTime=q.warnings.some(w=>w.includes('내레이션이 장면 시간보다'));
   const needsTarget=Math.abs(p.duration-(p.targetDuration||60))>=0.5;
   const needsImages=p.images.length>0&&p.scenes.some(s=>!s.imageId||!p.images.some(img=>img.id===s.imageId));
   if(!needsTime&&!needsTarget&&!needsImages)return '';
   return `<div class="fix-bar">${needsTime?'<button type="button" class="small" data-fix="fit-narration">⚡ 내레이션에 맞춰 시간 조정</button>':''}${needsTarget?`<button type="button" class="small" data-fix="rebalance">⚡ 목표 길이(${p.targetDuration}초)에 맞추기</button>`:''}${needsImages?'<button type="button" class="small" data-fix="fill-images">⚡ 빈 장면에 이미지 자동 채우기</button>':''}</div>`;
 }

 function results(p){
  const q=Y.quality(p);
  let content='';
  if(ui.tab==='summary')content=`<div class="metric-grid"><div class="metric"><strong>${p.duration}초</strong><span>영상 길이</span></div><div class="metric"><strong>${p.scenes.length}</strong><span>장면 수</span></div><div class="metric"><strong class="score">${q.score}<small> / 100</small></strong><span>템플릿 품질 점수</span></div><div class="metric"><strong>${q.narrationTime}초</strong><span title="초당 3.5음절 기준">예상 내레이션</span></div><div class="metric"><strong>${p.scenes.filter(s=>s.narration.trim()).length}</strong><span>자막 수</span></div><div class="metric"><strong>${q.imageCount}장</strong><span>사용한 이미지</span></div></div><div class="summary-tools"><button type="button" id="batch-script-edit" class="small">${Y.icon('table',14)} 대본 일괄 편집</button><button type="button" id="print-storyboard-btn" class="small">${Y.icon('printer',14)} 콘티 인쇄·PDF</button><button type="button" id="export-thumbnail" class="small">${Y.icon('image',14)} 표지 썸네일 PNG</button><button type="button" id="copy-yt-chapters" class="small">${Y.icon('list',14)} 유튜브 챕터 복사</button></div><div class="story-summary" style="margin-top:14px"><b>영상 콘셉트</b><p>${e(p.concept || '영상 구성을 만들면 콘셉트가 표시됩니다.')}</p><b>핵심 메시지</b><p>${e(p.message || p.description || '한 줄 소개를 입력해 주세요.')}</p></div><div id="quality-warnings-box">${quickFixBarHTML(p,q)}${q.warnings.slice(0,4).map(w=>`<div class="warning"><span>⚠ ${e(w)}</span></div>`).join('')}${q.warnings.length>4?`<button id="all-quality" class="quiet small">전체 ${q.warnings.length}개 품질 안내 보기 →</button>`:''}</div><p class="hint">점수는 텍스트·장면 구성 규칙을 확인한 참고 지표입니다. 교육 효과나 영상 완성도를 평가하지 않습니다.</p>`;
  if(ui.tab==='narration')content=`<div class="actions"><button id="copy-narration" class="small">대본 복사</button><button id="listen-narration" class="small">내레이션 미리듣기</button><button id="stop-narration" class="small">읽기 중지</button><button type="button" id="narration-voice-studio" class="primary small">${Y.icon('mic',13)} 연속 녹음 스튜디오</button><label class="button small" for="subtitle-import-file">${Y.icon('upload',13)} SRT·VTT 불러오기<input type="file" id="subtitle-import-file" accept=".srt,.vtt,text/vtt,text/plain" hidden></label><button type="button" id="narration-yt-chapters" class="small">${Y.icon('list',13)} 유튜브 챕터</button><button type="button" id="batch-script-edit" class="small">${Y.icon('table',14)} 표로 일괄 편집</button></div><p class="hint">한국어 음성이 있는 환경에서 미리 들을 수 있어요. 외부에서 정리한 SRT·VTT 자막을 불러와 장면 대본에 바로 반영할 수도 있습니다.</p><div class="narration-text">${e(Y.narration(p) || '아직 내레이션이 없습니다.')}</div>`;
  if(ui.tab==='prompts')content=`<div class="actions"><button id="codex-prompt" class="primary small">Codex용 프롬프트</button><button data-export="ai-video-prompts.txt" class="small">전체 AI 프롬프트 TXT</button></div><p class="hint">프롬프트만 생성해요. 외부 AI에 데이터를 전송하지 않습니다.</p>${p.scenes.map((s,i)=>`<div class="prompt-card"><b>Scene ${String(i+1).padStart(2,'0')} · ${e(s.title)}</b><p>${e(Y.aiPrompt(p,s,i))}</p><button class="small" data-copy-prompt="${i}">프롬프트 복사</button></div>`).join('')}`;
  if(ui.tab==='summary'&&p.prd)content=`<div class="mini-note"><b>PRD에서 만든 영상 초안</b><br>${e(p.prd.filename)} · 문서에 적힌 기능도 구현 여부를 확인하세요.${!p.images.length?'<br>3단계에서 실제 화면을 추가하면 첫 이미지 묶음을 장면에 자동 배치합니다.':''}</div>`+content;
  return `<section class="panel"><div class="tab-row" role="tablist" aria-label="영상 결과">${[['summary','영상 결과'],['narration','전체 내레이션'],['prompts','AI 영상 프롬프트']].map(([tab,title])=>`<button role="tab" aria-selected="${ui.tab===tab}" class="${ui.tab===tab?'active':''}" data-tab="${tab}">${title}</button>`).join('')}</div><div class="panel-content">${content}<div class="result-actions"><button id="export-video" class="primary">${Y.icon('video',16)} 동영상 파일 (MP4/WebM)</button><button data-export="video.html">↓ 단독 HTML</button><button id="export-zip">↓ 영상 ZIP</button><button data-export="subtitles-ko.srt">↓ SRT 자막</button><button data-export="subtitles-ko.vtt">↓ VTT 자막</button><button data-export="narration-ko.txt">↓ 내레이션 TXT</button><button data-export="scenes.json">↓ scenes.json</button><button data-export="project.json">↓ project.json</button></div></div></section>`;
 }

 function focusSceneInput(fieldName){
   if(ui.sceneTab!=='all'&&ui.sceneTab!=='content'){
     ui.sceneTab='content';
     const wrap=$('#scene-fields-wrap');
     if(wrap){wrap.innerHTML=sceneFieldsHTML(Y.store.get());bindSceneFields();}
   }
   const el=$(`[data-scene-field="${fieldName}"]`);
   if(!el)return;
   el.scrollIntoView({behavior:'smooth',block:'center'});
   el.focus();
   el.classList.add('field-pulse');
   setTimeout(()=>el.classList.remove('field-pulse'),900);
 }

 function attachPlayer(position=0){
   const p=Y.store.get();
   ui.player?.destroy();
   ui.player=Y.playerRuntime($('#preview'),Y.preparePlayable(p),{
     onTick:(time,index)=>{
       ui.position=time;
       const head=$('.playhead');
       if(head)head.style.left=`${p.duration?time/p.duration*100:0}%`;
       document.querySelectorAll('.timeline-scene').forEach((el,i)=>el.classList.toggle('active',i===index));
     },
     onFocusField:focusSceneInput,
     onAudioError:Y.toast
   });
   ui.player.seek(position);
   Y.player=ui.player;
   bindStageCalloutPicker();
 }

 function bindStageCalloutPicker(){
   const stage=$('#preview .vp-stage');
   if(!stage)return;
   stage.classList.toggle('picking-callout',ui.pickingCallout);
   stage.classList.toggle('picking-mask',ui.pickingMask);
   stage.onpointerdown=ev=>{
     const mode=ui.pickingMask?'mask':(ui.pickingCallout?'callout':'');
     if(!mode||!ui.selected)return;
     ev.preventDefault();
     const rect=stage.getBoundingClientRect();
     const startX=Math.max(0,Math.min(100,(ev.clientX-rect.left)/rect.width*100));
     const startY=Math.max(0,Math.min(100,(ev.clientY-rect.top)/rect.height*100));
     let maskIdx=-1;
     const applyBox=(cx,cy)=>{
       const x=Math.min(startX,cx), y=Math.min(startY,cy);
       const w=Math.max(mode==='mask'?6:10,Math.abs(cx-startX)), h=Math.max(mode==='mask'?5:8,Math.abs(cy-startY));
       const box={x:Math.round(x),y:Math.round(y),w:Math.round(Math.min(100-x,w)),h:Math.round(Math.min(100-y,h))};
       Y.store.change(p=>{
         const s=p.scenes.find(sc=>sc.id===ui.selected);
         if(!s)return;
         if(mode==='callout'){
           s.callout={...box,label:s.callout?.label||'여기를 눌러요'};
         }else{
           if(!Array.isArray(s.masks))s.masks=[];
           if(maskIdx<0){
             if(s.masks.length>=8)return;
             s.masks.push(box);
             maskIdx=s.masks.length-1;
           }else{
             s.masks[maskIdx]=box;
           }
         }
       },{render:false,group:mode+'-drag'});
       Y.refreshPreview();
     };
     const onMove=mv=>{
       const cx=Math.max(0,Math.min(100,(mv.clientX-rect.left)/rect.width*100));
       const cy=Math.max(0,Math.min(100,(mv.clientY-rect.top)/rect.height*100));
       applyBox(cx,cy);
     };
     const onUp=up=>{
       window.removeEventListener('pointermove',onMove);
       window.removeEventListener('pointerup',onUp);
       const cx=Math.max(0,Math.min(100,(up.clientX-rect.left)/rect.width*100));
       const cy=Math.max(0,Math.min(100,(up.clientY-rect.top)/rect.height*100));
       if(Math.abs(cx-startX)<3&&Math.abs(cy-startY)<3)applyBox(Math.min(100,startX+24),Math.min(100,startY+14));
       ui.pickingCallout=false;
       ui.pickingMask=false;
       stage.classList.remove('picking-callout','picking-mask');
       const wrap=$('#scene-fields-wrap');
       if(wrap){wrap.innerHTML=sceneFieldsHTML(Y.store.get());bindSceneFields();}
       Y.toast(mode==='mask'?'개인정보 가림(모자이크) 영역을 추가했습니다.':'화면 강조 영역을 지정했습니다.');
     };
     window.addEventListener('pointermove',onMove);
     window.addEventListener('pointerup',onUp);
   };
 }

 Y.refreshPreview=()=>ui.player?.update(Y.preparePlayable(Y.store.get()));

 function syncReadouts(){
   const p=Y.store.get(),q=Y.quality(p);
   const inlineTitle=$('#inline-project-title');
   if(inlineTitle&&document.activeElement!==inlineTitle)inlineTitle.value=p.title||'';
   const stepTitle=$('[data-project="title"]');
   if(stepTitle&&document.activeElement!==stepTitle)stepTitle.value=p.title||'';
   const headerInfo=$('.editor-header p');if(headerInfo?.firstChild)headerInfo.firstChild.textContent=`${p.style} · ${p.ratio||'16:9'} · ${p.duration}초 · `;
   const timelineInfo=$('.timeline-area')?.parentElement.querySelector('.panel-head .hint');if(timelineInfo)timelineInfo.textContent=`${p.scenes.length}개 장면 · ${p.duration}초`;
   const qrWarn=$('#qr-url-warn');if(qrWarn)qrWarn.innerHTML=qrTooLongWarning(p);
   document.querySelectorAll('[data-timeline]').forEach((el,i)=>{
     const s=p.scenes[i];
     if(s){
       el.style.flex=s.duration;
       el.dataset.role=s.type;
       el.title=`${String(i+1).padStart(2,'0')} ${s.title} (${s.duration}초)`;
       const titleEl=el.querySelector('.tl-title');if(titleEl)titleEl.textContent=s.title;
       const durEl=el.querySelector('.tl-dur');if(durEl)durEl.textContent=s.duration+'s';
     }
   });
   document.querySelectorAll('.scene-item').forEach((el,i)=>{
     const s=p.scenes[i];
     if(s){
       el.querySelector('.scene-meta strong').textContent=String(i+1).padStart(2,'0')+' '+s.title;
       const timeSpan=el.querySelector('.scene-meta small span');
       if(timeSpan)timeSpan.textContent=`${Y.time(s.start)}–${Y.time(s.end)} · ${s.duration}초`;
     }
   });
   const metrics=document.querySelectorAll('.metric strong');
   if(metrics.length===6){
     metrics[0].textContent=p.duration+'초';
     metrics[1].textContent=p.scenes.length;
     metrics[2].innerHTML=`${q.score}<small> / 100</small>`;
     metrics[3].textContent=q.narrationTime+'초';
     metrics[4].textContent=p.scenes.filter(s=>s.narration.trim()).length;
     metrics[5].textContent=q.imageCount+'장';
   }
   const warnBox=$('#quality-warnings-box');
   if(warnBox){
     warnBox.innerHTML=`${quickFixBarHTML(p,q)}${q.warnings.slice(0,4).map(w=>`<div class="warning"><span>⚠ ${e(w)}</span></div>`).join('')}${q.warnings.length>4?`<button id="all-quality" class="quiet small">전체 ${q.warnings.length}개 품질 안내 보기 →</button>`:''}`;
     bindQuickFixes(warnBox);
     const allBtn=warnBox.querySelector('#all-quality');if(allBtn)allBtn.onclick=()=>qualityModal();
   }
   if($('.narration-text'))$('.narration-text').textContent=Y.narration(p);
   const ruler=$('.timeline-ruler');if(ruler){ruler.children[1].textContent=Y.time(p.duration/2);ruler.children[2].textContent=Y.time(p.duration);}
   const selected=p.scenes.find(s=>s.id===ui.selected);
   if(selected){
     const startEl=$('.scene-fields input[readonly]');if(startEl)startEl.value=Y.time(selected.start);
     const durEl=$('[data-scene-field="duration"]');if(durEl&&document.activeElement!==durEl)durEl.value=selected.duration;
     const endEl=$('#scene-end-hint');if(endEl)endEl.textContent=`종료 ${Y.time(selected.end)} · 앞 장면과 이어지도록 시간을 자동 정렬해요.`;
     const meter=$('#narration-meter');
     if(meter){meter.outerHTML=narrationMeterHTML(selected);bindFitSceneDuration();}
   }
   Y.refreshPreview();
 }

 const QUICK_LAYOUTS=[['overlay','오버레이'],['split','분할'],['focus','하단'],['typo','타이포']];
 const QUICK_FRAMES=[['none','원본'],['card','카드'],['browser','브라우저'],['tablet','태블릿']];
 const QUICK_RATIOS=['16:9','9:16','1:1'];

 function stageQuickbarHTML(p){
   const s=p.scenes.find(x=>x.id===ui.selected);
   const ratio=p.ratio||'16:9';
   const layout=s?.layout||'overlay';
   const dFrame=s?.deviceFrame||'none';
   const hasCallout=!!s?.callout;
   const layoutLbl=QUICK_LAYOUTS.find(x=>x[0]===layout)?.[1]||'오버레이';
   const frameLbl=QUICK_FRAMES.find(x=>x[0]===dFrame)?.[1]||'원본';
   return `<div id="stage-quickbar-wrap">
     <div class="stage-quickbar" id="stage-quickbar" role="toolbar" aria-label="빠른 화면 연출">
       <div class="quick-group" role="group" aria-label="장면 배치">${QUICK_LAYOUTS.map(([k,lbl])=>`<button type="button" data-quick-layout="${k}" class="${layout===k?'active':''}" ${s?'':'disabled'} aria-pressed="${layout===k}">${lbl}</button>`).join('')}</div>
       <div class="quick-group" role="group" aria-label="디바이스 목업">${QUICK_FRAMES.map(([k,lbl])=>`<button type="button" data-quick-frame="${k}" class="${dFrame===k?'active':''}" ${s?'':'disabled'} aria-pressed="${dFrame===k}">${lbl}</button>`).join('')}</div>
       <div class="quick-group" role="group" aria-label="화면 비율">${QUICK_RATIOS.map(r=>`<button type="button" data-quick-ratio="${r}" class="${ratio===r?'active':''}" aria-pressed="${ratio===r}">${r}</button>`).join('')}</div>
       <button type="button" id="quick-callout-btn" class="quick-action-btn ${hasCallout?'active':''}" ${s?'':'disabled'} aria-pressed="${hasCallout}" title="화면 강조 박스 켜기/지정">${Y.icon('target',12)} 강조</button>
     </div>
     <div class="mobile-quickbar" id="mobile-quickbar" role="toolbar" aria-label="모바일 빠른 화면 연출">
       <button type="button" data-mob-cycle="layout" ${s?'':'disabled'} aria-label="장면 배치 전환">${e(layoutLbl)}</button>
       <button type="button" data-mob-cycle="frame" ${s?'':'disabled'} aria-label="목업 프레임 전환">${e(frameLbl)}</button>
       <button type="button" data-mob-cycle="ratio" aria-label="화면 비율 전환">${e(ratio)}</button>
       <button type="button" id="mob-callout-btn" class="${hasCallout?'active':''}" ${s?'':'disabled'} aria-pressed="${hasCallout}">${Y.icon('target',12)} 강조</button>
     </div>
   </div>`;
 }

 Y.renderEditor=()=>{
  const p=Y.store.get();if(!p)return;
  const pos=ui.player?.position()||ui.position||0;
  ui.player?.destroy();
  if(!p.scenes.some(s=>s.id===ui.selected))ui.selected=p.scenes[0]?.id || null;
  const usage=Y.store.usage();
  const usageClass=usage.percent>=85?'danger':usage.percent>=65?'warn':'';
  const usageLabel=usage.idbBytes?`${formatMB(usage.bytes)}MB · 대용량 ${formatMB(usage.idbBytes)}MB`:`${formatMB(usage.bytes)}MB`;
  const timelineBlocks=p.scenes.map((s,i)=>{
    const img=p.images.find(im=>im.id===s.imageId);
    const dots=`${s.voice?'<i class="v" title="음성"></i>':''}${s.sfx?'<i class="s" title="효과음"></i>':''}${s.callout?'<i class="c" title="강조"></i>':''}`;
    const flags=[s.voice?'음성':'',s.sfx?'효과음':'',s.callout?'강조':''].filter(Boolean).join('·');
    const tip=`${String(i+1).padStart(2,'0')} ${s.title} (${Y.time(s.start)}–${Y.time(s.end)}, ${s.duration}초)${s.caption?` · ${s.caption}`:''}${flags?` [${flags}]`:''}`;
    return `<button class="timeline-scene ${s.id===ui.selected?'active':''}" data-timeline="${e(s.id)}" data-role="${e(s.type)}" style="flex:${s.duration}" title="${e(tip)}" aria-label="장면 ${i+1} ${e(s.title)}로 이동">${img?`<span class="tl-bg" style="background-image:url(${e(JSON.stringify(img.src))})"></span>`:''}<strong><span>${String(i+1).padStart(2,'0')}</span>${dots?`<span class="tl-dots">${dots}</span>`:''}</strong><span class="tl-title">${e(s.title)}</span><span class="tl-dur">${s.duration}s</span><span class="timeline-resize" data-resize="${e(s.id)}" title="드래그해서 길이 조절"></span></button>`;
  }).join('');
  const audioStrip=p.scenes.length?`<div class="timeline-audio-strip"><div class="audio-track-row"><span class="audio-track-label">BGM</span><button type="button" id="tl-bgm-jump" class="audio-bgm-bar ${p.bgm?'':'empty'}">${Y.icon('music',12)} ${p.bgm?e(p.bgm.name):'배경음악 없음 · 클릭해서 내장 BGM 추가'}</button></div><div class="audio-track-row"><span class="audio-track-label">음성·효과</span><div class="audio-voice-segs">${p.scenes.map((s,i)=>`<button type="button" class="audio-voice-seg ${s.voice?'has-voice':''} ${s.sfx?'has-sfx':''}" data-audio-seg="${e(s.id)}" style="flex:${s.duration}" title="장면 ${i+1} ${s.voice?'음성 녹음 있음':(s.sfx?'효과음 있음':'음성/효과음 없음')} — 클릭해서 편집">${s.voice?'●':(s.sfx?'♪':'')}</button>`).join('')}</div></div></div>`:'';
  const mobileTabs=[['wizard','설정','sliders'],['workspace','타임라인','film'],['scene','장면 편집','edit']];
  $('#app').innerHTML=`<div class="editor-shell"><div class="editor-header"><div class="editor-title-wrap"><h1><input id="inline-project-title" class="inline-title-input" value="${e(p.title)}" placeholder="새 소개영상" aria-label="프로젝트 이름"></h1><p>${e(p.style)} · ${e(p.ratio||'16:9')} · ${p.duration}초 · <span id="save-status" class="save-status">${e(Y.store.warning()?'⚠ JSON 저장 필요':(usage.usingIdb?'✓ 대용량 저장됨 (IndexedDB)':'이 기기에서 자동 저장'))}</span><span class="storage-pill ${usageClass}" title="브라우저 저장 공간 사용량"><span class="mini-bar"><i style="width:${usage.percent}%"></i></span>${usageLabel}</span></p></div><div class="actions"><button type="button" id="focus-mode-toggle" class="small ${ui.focusMode?'primary':''}" aria-pressed="${ui.focusMode}" title="좌측 설정 패널 접기/열기">${Y.icon('panel',14)} ${ui.focusMode?'설정 열기':'집중 편집'}</button><button type="button" id="shortcut-help-btn" class="small" title="키보드 단축키 (?)" aria-label="키보드 단축키">${Y.icon('keyboard',15)}</button><button id="undo" class="small" ${Y.store.canUndo()?'':'disabled'} aria-label="되돌리기 Ctrl Z">${Y.icon('undo',15)}</button><button id="redo" class="small" ${Y.store.canRedo()?'':'disabled'} aria-label="다시 실행 Ctrl Shift Z">${Y.icon('redo',15)}</button><button id="save-local"><span class="mob-hide">프로젝트 </span>저장</button><button data-export="project.json">JSON<span class="mob-hide"> 저장</span></button><button id="header-zip" class="primary"><span class="mob-hide">영상 </span>내보내기 ↗</button></div></div><div class="editor-layout ${ui.focusMode?'focus-mode':''}" data-mobile-pane="${e(ui.mobilePane)}">${wizard(p)}<div class="mobile-editor-tabs" role="tablist" aria-label="모바일 편집 영역 전환">${mobileTabs.map(([k,lbl,ic])=>`<button type="button" data-mobile-tab="${k}" class="${ui.mobilePane===k?'active':''}" aria-pressed="${ui.mobilePane===k}">${Y.icon(ic,14)} ${lbl}</button>`).join('')}</div><div class="workspace"><section class="panel preview-panel ${ui.previewCollapsed?'preview-collapsed':''}"><div class="preview-head"><strong><span class="preview-star" aria-hidden="true">★</span> 영상 미리보기</strong><span>${e(p.ratio||'16:9')} · 문구·자막 클릭 시 바로 편집</span><button type="button" id="mobile-preview-toggle" class="quiet small mobile-only" aria-pressed="${ui.previewCollapsed}">${ui.previewCollapsed?'펼치기 ▾':'접기 ▴'}</button></div>${stageQuickbarHTML(p)}<div class="studio-bezel"><div class="player-wrap"><div id="preview"></div></div></div></section><section class="panel"><div class="panel-head"><h2>장면 타임라인</h2><span class="hint">${p.scenes.length}개 장면 · ${p.duration}초</span></div><div class="timeline-sprocket" aria-hidden="true"></div><div class="timeline-area"><div class="timeline-ruler"><span>00:00</span><span>${Y.time(p.duration/2)}</span><span>${Y.time(p.duration)}</span></div><div class="timeline-track">${timelineBlocks}<div class="playhead"></div></div>${audioStrip}</div></section>${results(p)}</div>${sceneEditor(p)}</div></div>`;
  attachPlayer(pos);bind();
 };

 function moveScene(from,to){Y.store.change(p=>{const i=p.scenes.findIndex(s=>s.id===from),j=p.scenes.findIndex(s=>s.id===to);if(i<0||j<0)return;const [scene]=p.scenes.splice(i,1);p.scenes.splice(j,0,scene);});}

 function selectScene(id,seek=true){
   if(Y.voiceRecorder?.isRecording())Y.voiceRecorder.stop();
   Y.stopAudioPreview?.();
   ui.pickingCallout=false;
   ui.pickingMask=false;
   ui.editingMaskIdx=-1;
   ui.selected=id;
   const p=Y.store.get(),s=p.scenes.find(s=>s.id===id);
   if(seek&&s)ui.position=s.start;
   ui.player?.pause();
   if(seek&&s)ui.player?.seek(s.start);
   $('#preview .vp-stage')?.classList.remove('picking-callout','picking-mask');
   document.querySelectorAll('.scene-item').forEach(el=>{
     const sel=el.dataset.scene===id;
     el.classList.toggle('selected',sel);
     el.setAttribute('aria-pressed',String(sel));
   });
   document.querySelectorAll('[data-timeline]').forEach(el=>el.classList.toggle('active',el.dataset.timeline===id));
   const qb=$('#stage-quickbar-wrap');
   if(qb){qb.outerHTML=stageQuickbarHTML(p);bindStageQuickbar();}
   const wrap=$('#scene-fields-wrap');
   if(wrap){wrap.innerHTML=sceneFieldsHTML(p);bindSceneFields();}
   else Y.renderEditor();
 }

 Y.stepScene=delta=>{
   const p=Y.store.get();
   if(!p?.scenes?.length)return;
   const idx=p.scenes.findIndex(s=>s.id===ui.selected);
   const nextIdx=Math.max(0,Math.min(p.scenes.length-1,(idx<0?0:idx)+delta));
   selectScene(p.scenes[nextIdx].id,true);
 };

 function generate(){const p=Y.store.get();if(!p.title.trim()){ui.step=1;Y.renderEditor();Y.toast('웹앱 이름을 입력해 주세요.');return;}if(p.url&&!Y.safeURL(p.url)){ui.step=1;Y.renderEditor();Y.toast('웹앱 URL을 http 또는 https 주소로 입력해 주세요.');return;}if(!p.features.some(f=>f.trim())){ui.step=2;Y.renderEditor();Y.toast('핵심 기능을 1개 이상 입력해 주세요.');return;}if(!p.images.length&&!p.prd){ui.step=3;Y.renderEditor();Y.toast('실제 화면을 1장 이상 추가해 주세요.');return;}if(!p.audience.length){ui.step=4;Y.renderEditor();Y.toast('영상 대상을 하나 이상 선택하세요.');return;}ui.position=0;ui.player?.seek(0);ui.selected=null;ui.tab='summary';Y.store.change(p=>Y.generate(p));Y.toast(`${p.targetDuration}초 · ${p.scenes.length}개 장면 구성을 만들었습니다.`);}

 Y.selectedScene=()=>ui.selected;
 Y.deleteScene=()=>{
   if(!ui.selected)return;
   Y.store.change(p=>p.scenes=p.scenes.filter(s=>s.id!==ui.selected));
   Y.toast('장면을 삭제했습니다.',{actionLabel:'실행 취소',onAction:()=>Y.store.undo()});
 };
 Y.duplicateScene=()=>{if(Y.store.get().scenes.length>=100){Y.toast('장면은 최대 100개까지 만들 수 있습니다.');return;}const s=Y.store.get().scenes.find(s=>s.id===ui.selected);if(!s)return;const copy=Y.clone(s);copy.id=Y.id();copy.title+=' (복사)';Y.store.change(p=>p.scenes.splice(p.scenes.findIndex(s=>s.id===ui.selected)+1,0,copy));ui.selected=copy.id;Y.renderEditor();};

 function bindFitSceneDuration(){
   const btn=$('#fit-scene-duration');
   if(!btn)return;
   btn.onclick=()=>{
     Y.store.change(p=>{
       const s=p.scenes.find(x=>x.id===ui.selected);
       if(!s)return;
       const est=Y.estimateNarrationSec(s.narration||'');
       s.duration=Math.min(120,Math.max(1,Math.ceil((est+0.6)*2)/2));
     });
     Y.toast('내레이션 길이에 맞춰 장면 시간을 늘렸습니다.');
   };
 }

 function bindQuickFixes(root=document){
   root.querySelectorAll('[data-fix]').forEach(btn=>btn.onclick=()=>{
     const kind=btn.dataset.fix;
     if(kind==='fit-narration'){
       let n=0;Y.store.change(p=>{n=Y.autoFitNarrationDurations(p);});
       Y.toast(n?`${n}개 장면의 시간을 내레이션에 맞췄습니다.`:'조정할 장면이 없습니다.');
     }else if(kind==='rebalance'){
       Y.store.change(p=>Y.rebalanceToTargetDuration(p));
       Y.toast(`전체 길이를 목표 시간(${Y.store.get().targetDuration}초)에 맞췄습니다.`);
     }else if(kind==='fill-images'){
       let n=0;Y.store.change(p=>{n=Y.autoAssignImages(p);});
       Y.toast(n?`빈 장면 ${n}개에 이미지를 채웠습니다.`:'채울 빈 장면이 없습니다.');
     }
   });
 }

 async function importSubtitleFile(file, syncTiming=false){
   if(!file)return 0;
   if(file.size>2*1024*1024)throw new Error('자막 파일은 2MB 이하로 불러올 수 있습니다.');
   const cues=Y.parseSubtitles(await file.text());
   if(!cues.length)throw new Error('SRT 또는 WebVTT 자막 타임스탬프를 찾을 수 없습니다.');
   let applied=0;
   Y.store.change(p=>{applied=Y.applySubtitlesToProject(p,cues,{syncTiming});});
   Y.toast(`${applied}개 자막을 장면에 반영했습니다.`,{actionLabel:'실행 취소',onAction:()=>Y.store.undo()});
   return applied;
 }

 function openBatchScriptModal(){
   const p=Y.store.get();
   if(!p.scenes.length){Y.toast('편집할 장면이 없습니다.');return;}
   Y.modal('대본 · 문구 일괄 편집',`
     <p class="hint">모든 장면의 제목·길이·화면 문구·내레이션을 한 화면에서 빠르게 다듬고 저장할 수 있습니다.</p>
     <div class="batch-find-bar">
       <input id="batch-find" placeholder="찾을 단어 (예: 3학년)" aria-label="찾을 단어">
       <input id="batch-replace" placeholder="바꿀 단어 (예: 4학년)" aria-label="바꿀 단어">
       <button type="button" id="batch-replace-all" class="small">${Y.icon('search',13)} 모두 바꾸기</button>
     </div>
     <div class="actions" style="justify-content:space-between;margin:0 0 10px">
       <label style="font-size:12px;display:inline-flex;align-items:center;gap:6px"><input type="checkbox" id="batch-sub-sync-time"> 자막 길이도 장면 시간에 함께 반영</label>
       <label class="button small" for="batch-sub-import-file">${Y.icon('upload',13)} SRT·VTT 자막 불러오기<input type="file" id="batch-sub-import-file" accept=".srt,.vtt,text/vtt,text/plain" hidden></label>
     </div>
     <div class="batch-table">${p.scenes.map((s,i)=>`
       <div class="batch-row" data-batch-idx="${i}">
         <div class="inline">
           <label class="field">장면 ${String(i+1).padStart(2,'0')} 제목<input data-bf="title" value="${e(s.title)}"></label>
           <label class="field">길이 (초)<input data-bf="duration" type="number" min="1" max="120" step="0.1" value="${s.duration}"></label>
         </div>
         <label class="field">화면 문구<input data-bf="caption" value="${e(s.caption)}"></label>
         <label class="field">내레이션 / 자막<textarea data-bf="narration" style="min-height:52px">${e(s.narration)}</textarea></label>
       </div>`).join('')}</div>
     <div class="actions" style="margin-top:14px;justify-content:flex-end"><button type="button" id="batch-save" class="primary">일괄 반영하기</button></div>
   `);
   $('#batch-sub-import-file').onchange=async ev=>{
     const file=ev.target.files[0];ev.target.value='';if(!file)return;
     try{
       const syncTime=!!$('#batch-sub-sync-time')?.checked;
       const cues=Y.parseSubtitles(await file.text());
       if(!cues.length)throw new Error('SRT 또는 WebVTT 자막 타임스탬프를 찾을 수 없습니다.');
       const rows=document.querySelectorAll('[data-batch-idx]');
       let n=0;
       rows.forEach((row,i)=>{
         if(!cues[i])return;
         row.querySelector('[data-bf="narration"]').value=cues[i].text;
         if(syncTime)row.querySelector('[data-bf="duration"]').value=cues[i].duration;
         n++;
       });
       Y.toast(`${n}개 자막을 표에 불러왔습니다. 일괄 반영하기를 눌러 저장하세요.`);
     }catch(err){Y.toast(err.message);}
   };
   $('#batch-replace-all').onclick=()=>{
     const find=$('#batch-find').value, rep=$('#batch-replace').value;
     if(!find){Y.toast('찾을 단어를 입력해 주세요.');return;}
     let total=0;
     document.querySelectorAll('[data-batch-idx] [data-bf="title"], [data-batch-idx] [data-bf="caption"], [data-batch-idx] [data-bf="narration"]').forEach(el=>{
       if(el.value.includes(find)){
         const parts=el.value.split(find);
         total+=parts.length-1;
         el.value=parts.join(rep);
       }
     });
     Y.toast(total?`총 ${total}곳을 바꿨습니다. 일괄 반영하기를 눌러 저장하세요.`:`“${find}”와 일치하는 내용이 없습니다.`);
   };
   $('#batch-save').onclick=()=>{
     const rows=Array.from(document.querySelectorAll('[data-batch-idx]')).map(row=>({
       title:row.querySelector('[data-bf="title"]').value.trim()||'장면',
       duration:Math.min(120,Math.max(1,Math.round((Number(row.querySelector('[data-bf="duration"]').value)||5)*10)/10)),
       caption:row.querySelector('[data-bf="caption"]').value,
       narration:row.querySelector('[data-bf="narration"]').value
     }));
     Y.store.change(proj=>proj.scenes.forEach((s,i)=>{if(rows[i])Object.assign(s,rows[i]);}));
     $('#modal').close();
     Y.toast(`${rows.length}개 장면 대본을 일괄 반영했습니다.`);
   };
 }

 function openVoiceStudioModal(){
   const proj=Y.store.get();
   if(!proj?.scenes?.length){Y.toast('먼저 영상 구성을 만들어 주세요.');return;}
   let curIdx=Math.max(0,proj.scenes.findIndex(s=>s.id===ui.selected));
   let autoNext=true;
   const dialog=$('#modal');
   Y.modal('연속 음성 녹음 스튜디오 (프롬프터)','<div id="voice-studio-wrap"></div>');
   dialog.addEventListener('close',()=>{
     Y.stopAudioPreview?.();
     if(Y.voiceRecorder?.isRecording())Y.voiceRecorder.stop();
   },{once:true});
   const renderStudio=()=>{
     const p=Y.store.get(), wrap=$('#voice-studio-wrap');
     if(!p?.scenes?.length||!wrap)return;
     const prevPills=wrap.querySelector('.vs-pills');
     const savedScroll=prevPills?prevPills.scrollLeft:0;
     curIdx=Math.max(0,Math.min(p.scenes.length-1,curIdx));
     const s=p.scenes[curIdx];
     const doneCount=p.scenes.filter(x=>x.voice?.src).length;
     const rec=Y.voiceRecorder?.isRecording()&&Y.voiceRecorder.sceneId()===s.id;
     wrap.innerHTML=`
       <p class="hint">대본을 보며 장면별로 끊김 없이 녹음하세요. 녹음 완료 <b>${doneCount} / ${p.scenes.length}</b>개 장면</p>
       <div class="vs-pills" role="tablist" aria-label="녹음할 장면 선택">${p.scenes.map((sc,i)=>`<button type="button" class="vs-pill ${i===curIdx?'active':''} ${sc.voice?.src?'has-voice':''}" data-vs-idx="${i}">${sc.voice?.src?'✓ ':''}${String(i+1).padStart(2,'0')} ${e(sc.title)}</button>`).join('')}</div>
       <div class="vs-stage-card" id="voice-studio-card">
         <div class="vs-stage-head">
           <strong>장면 ${String(curIdx+1).padStart(2,'0')} · ${e(s.title)}</strong>
           <div class="actions" style="gap:6px">
             <span class="badge rose"><i class="on-air-dot" aria-hidden="true"></i>${rec?'ON AIR':'ON AIR 준비'}</span>
             <span class="badge ${rec?'rose':''}" id="vs-timer">${rec?'녹음 중 00:00':`${s.duration}초 · 예상 ${Y.estimateNarrationSec(s.narration||'')}초`}</span>
           </div>
         </div>
         <p class="hint" style="margin:0 0 8px">화면 문구: <b>${e(s.caption)}</b></p>
         <textarea id="vs-script" class="vs-script" aria-label="현재 장면 프롬프터 대본">${e(s.narration)}</textarea>
         ${rec?'<div class="voice-meter"><i id="vs-level"></i></div>':''}
         ${s.voice?`<div class="audio-chip" style="margin-top:8px"><span>${Y.icon('mic',13)} ${e(s.voice.name)}</span><div class="actions"><button type="button" id="vs-play" class="quiet small">▶ 들어보기</button><button type="button" id="vs-stop" class="quiet small">■ 정지</button><button type="button" id="vs-remove" class="quiet small danger">삭제</button></div></div>`:''}
       </div>
       <div class="actions" style="justify-content:space-between;margin-bottom:10px">
         <button type="button" id="vs-prev" class="small" ${curIdx===0?'disabled':''}>← 이전 장면</button>
         <button type="button" id="vs-record" class="${rec?'danger':'primary'}">${rec?'■ 녹음 완료':'● 녹음 시작'}</button>
         <label class="button small" for="vs-file">음성 파일<input type="file" id="vs-file" accept=".mp3,.wav,.ogg,.webm,.m4a" hidden></label>
         <button type="button" id="vs-next" class="small" ${curIdx>=p.scenes.length-1?'disabled':''}>다음 장면 →</button>
       </div>
       <div class="actions" style="justify-content:space-between;padding-top:10px;border-top:1px solid var(--line)">
         <label style="font-size:12.5px;display:inline-flex;align-items:center;gap:6px"><input type="checkbox" id="vs-auto-next" ${autoNext?'checked':''}> 녹음 완료 시 다음 장면 자동 이동</label>
         <button type="button" id="vs-fit-all" class="small">⚡ 모든 장면 길이 자동 맞춤</button>
       </div>`;
     const pillsEl=wrap.querySelector('.vs-pills');
     if(pillsEl){
       pillsEl.scrollLeft=savedScroll;
       pillsEl.querySelector('.vs-pill.active')?.scrollIntoView({inline:'center',block:'nearest'});
     }
     wrap.querySelectorAll('[data-vs-idx]').forEach(btn=>btn.onclick=()=>{
       Y.stopAudioPreview?.();
       if(Y.voiceRecorder?.isRecording())Y.voiceRecorder.stop();
       curIdx=Number(btn.dataset.vsIdx);
       renderStudio();
     });
     $('#vs-script').oninput=ev=>{
       Y.store.change(pr=>{const sc=pr.scenes[curIdx];if(sc)sc.narration=ev.target.value;},{render:false,group:'vs-script-'+curIdx});
       syncReadouts();
     };
     $('#vs-auto-next').onchange=ev=>{autoNext=ev.target.checked;};
     $('#vs-prev').onclick=()=>{if(curIdx>0){Y.stopAudioPreview?.();if(Y.voiceRecorder?.isRecording())Y.voiceRecorder.stop();curIdx--;renderStudio();}};
     $('#vs-next').onclick=()=>{if(curIdx<p.scenes.length-1){Y.stopAudioPreview?.();if(Y.voiceRecorder?.isRecording())Y.voiceRecorder.stop();curIdx++;renderStudio();}};
     $('#vs-record').onclick=async()=>{
       Y.stopAudioPreview?.();
       if(Y.voiceRecorder.isRecording()){Y.voiceRecorder.stop();return;}
       const targetId=s.id, targetIdx=curIdx;
       const started=await Y.voiceRecorder.start(targetId,{
         onLevel:rms=>{const bar=$('#vs-level');if(bar)bar.style.width=Math.round(rms*100)+'%';},
         onTick:sec=>{const t=$('#vs-timer');if(t)t.textContent=`녹음 중 ${Y.time(sec)}`;},
         onStop:voice=>{
           Y.store.change(pr=>{const sc=pr.scenes.find(x=>x.id===targetId);if(sc)sc.voice=voice;});
           Y.toast(`장면 ${targetIdx+1} 음성(${voice.duration}초)을 저장했습니다.`);
           if($('#modal')?.open){
             if(autoNext&&targetIdx<Y.store.get().scenes.length-1)curIdx=targetIdx+1;
             renderStudio();
           }
         },
         onError:msg=>{Y.toast(msg);if($('#modal')?.open)renderStudio();}
       });
       if(started)renderStudio();
     };
     $('#vs-file').onchange=async ev=>{
       const file=ev.target.files[0];ev.target.value='';if(!file)return;
       Y.stopAudioPreview?.();
       try{
         const voice=await Y.readVoiceFile(file);
         Y.store.change(pr=>{const sc=pr.scenes[curIdx];if(sc)sc.voice=voice;});
         Y.toast(`장면 ${curIdx+1} 음성 파일을 추가했습니다.`);
         if(autoNext&&curIdx<Y.store.get().scenes.length-1)curIdx++;
         renderStudio();
       }catch(err){Y.toast(err.message);}
     };
     if($('#vs-play'))$('#vs-play').onclick=()=>{if(s.voice?.src)Y.playVoicePreview(s.voice.src,Y.store.get().voiceVolume??100);};
     if($('#vs-stop'))$('#vs-stop').onclick=()=>Y.stopAudioPreview?.();
     if($('#vs-remove'))$('#vs-remove').onclick=()=>{Y.stopAudioPreview?.();Y.store.change(pr=>{const sc=pr.scenes[curIdx];if(sc)sc.voice=null;});renderStudio();};
     $('#vs-fit-all').onclick=()=>{
       let n=0;
       Y.store.change(pr=>{n=Y.autoFitNarrationDurations(pr);});
       Y.toast(n?`${n}개 장면의 길이를 녹음·대본에 맞췄습니다.`:'모든 장면 길이가 이미 충분합니다.');
       renderStudio();
     };
   };
   renderStudio();
 }

 function printStoryboard(){
   const p=Y.store.get();
   if(!p.scenes.length){Y.toast('인쇄할 장면이 없습니다.');return;}
   const box=$('#print-storyboard');
   if(!box)return;
   box.innerHTML=`<div class="print-head"><h1>${e(p.title||'소개영상 스토리보드')}</h1><p>${e(p.style)} · ${e(p.ratio||'16:9')} · ${p.duration}초 · ${p.scenes.length}개 장면${p.watermark?` · ${e(p.watermark)}`:''}</p></div><div class="print-grid">${p.scenes.map((s,i)=>{
     const img=p.images.find(im=>im.id===s.imageId);
     const masks=(s.masks||[]).filter(m=>m&&Number(m.w)>0&&Number(m.h)>0).map(m=>`<span class="print-mask" style="left:${Math.max(0,Math.min(95,Number(m.x)||0))}%;top:${Math.max(0,Math.min(95,Number(m.y)||0))}%;width:${Math.max(3,Math.min(100,Number(m.w)||20))}%;height:${Math.max(3,Math.min(100,Number(m.h)||10))}%"></span>`).join('');
     const co=(s.callout&&Number(s.callout.w)>0)?`<span class="print-callout" style="left:${Math.max(0,Math.min(95,Number(s.callout.x)||0))}%;top:${Math.max(0,Math.min(95,Number(s.callout.y)||0))}%;width:${Math.max(5,Math.min(100,Number(s.callout.w)||24))}%;height:${Math.max(5,Math.min(100,Number(s.callout.h)||16))}%">${s.callout.label?`<span class="print-callout-lbl">${e(s.callout.label)}</span>`:''}</span>`:'';
     return `<article class="print-card">${img?`<div class="print-img-wrap"><img src="${e(img.src)}" alt="">${masks}${co}</div>`:''}<h3>${String(i+1).padStart(2,'0')} ${e(s.title)} (${Y.time(s.start)}–${Y.time(s.end)}, ${s.duration}초)</h3><p><b>화면 문구:</b> ${e(s.caption)}</p><p><b>내레이션:</b> ${e(s.narration||'—')}</p></article>`;
   }).join('')}</div>`;
   window.print();
 }

 async function downloadThumbnail(){
   const p=Y.store.get();
   if(!p.scenes.length){Y.toast('먼저 영상 구성을 만들어 주세요.');return;}
   const idx=Math.max(0,p.scenes.findIndex(s=>s.id===ui.selected));
   try{
     const blob=await Y.exportThumbnailPNG(Y.clone(p),idx,false);
     const fname=`${Y.safeFileBase(p.title)}-thumbnail.png`;
     Y.download(fname,blob,'image/png');
     Y.toast(`표지 썸네일(${fname}) 다운로드를 시작했습니다.`);
   }catch(err){Y.toast(err.message);}
 }

 function bindSceneFields(){
   const on=(id,fn)=>{const el=$('#'+id);if(el)el.onclick=fn;};
   document.querySelectorAll('[data-scene-tab]').forEach(btn=>btn.onclick=()=>{
     ui.sceneTab=btn.dataset.sceneTab;
     document.querySelectorAll('[data-scene-tab]').forEach(b=>{const a=b.dataset.sceneTab===ui.sceneTab;b.classList.toggle('active',a);b.setAttribute('aria-pressed',String(a));});
     document.querySelectorAll('[data-scene-section]').forEach(sec=>{sec.hidden=!(ui.sceneTab==='all'||ui.sceneTab===sec.dataset.sceneSection);});
   });
   document.querySelectorAll('[data-scene-field]').forEach(input=>{
     const update=()=>{
       const key=input.dataset.sceneField;
       Y.store.change(p=>{
         const s=p.scenes.find(s=>s.id===ui.selected);
         if(!s)return;
         if(key==='duration')s.duration=Math.min(120,Math.max(1,Math.round((Number(input.value)||1)*10)/10));
         else s[key]=input.value;
       },{render:false,group:'scene-'+ui.selected+'-'+key});
     };
     if(input.tagName==='SELECT')input.onchange=()=>{update();Y.renderEditor();};
     else input.oninput=()=>{update();syncReadouts();};
   });
   const stepDur=delta=>{
     let nextVal=null;
     Y.store.change(p=>{
       const s=p.scenes.find(x=>x.id===ui.selected);
       if(!s)return;
       s.duration=Math.min(120,Math.max(1,Math.round((s.duration+delta)*10)/10));
       nextVal=s.duration;
     },{render:false,group:'scene-'+ui.selected+'-duration'});
     const durEl=$('[data-scene-field="duration"]');
     if(durEl&&nextVal!==null)durEl.value=nextVal;
     syncReadouts();
   };
   on('scene-dur-dec',()=>stepDur(-0.5));
   on('scene-dur-inc',()=>stepDur(0.5));
   if($('#scene-quick-image'))$('#scene-quick-image').onchange=async ev=>{
     const file=ev.target.files[0];ev.target.value='';if(!file)return;
     try{
       const webp=$('#webp-option')?$('#webp-option').checked:true;
       const img=await Y.readImage(file,webp);
       Y.store.change(p=>{
         if(p.images.length>=100)throw new Error('이미지는 최대 100장까지 추가할 수 있습니다.');
         p.images.push(img);
         const s=p.scenes.find(x=>x.id===ui.selected);
         if(s)s.imageId=img.id;
       });
       Y.toast('새 스크린샷을 추가하고 현재 장면에 연결했습니다.');
     }catch(err){Y.toast(err.message);}
   };
   document.querySelectorAll('[data-image-pos]').forEach(btn=>btn.onclick=()=>{
     const pos=btn.dataset.imagePos;
     Y.store.change(p=>{const s=p.scenes.find(x=>x.id===ui.selected);if(s)s.imagePos=pos;},{render:false,group:'image-pos'});
     document.querySelectorAll('[data-image-pos]').forEach(b=>{const a=b.dataset.imagePos===pos;b.classList.toggle('active',a);b.setAttribute('aria-pressed',String(a));});
     Y.refreshPreview();
   });
   if($('#scene-shade'))$('#scene-shade').oninput=ev=>{
     const val=Number(ev.target.value);
     Y.store.change(p=>{const s=p.scenes.find(x=>x.id===ui.selected);if(s)s.shade=val;},{render:false,group:'scene-shade'});
     const lbl=$('#shade-label');if(lbl)lbl.textContent=val+'%';
     Y.refreshPreview();
   };
   on('callout-toggle',()=>{
     ui.pickingCallout=false;
     Y.store.change(p=>{
       const s=p.scenes.find(x=>x.id===ui.selected);
       if(!s)return;
       s.callout=s.callout?null:{x:52,y:34,w:30,h:22,label:'여기를 눌러요'};
     });
   });
   on('callout-pick',()=>{
     ui.pickingMask=false;
     ui.pickingCallout=!ui.pickingCallout;
     const st=$('#preview .vp-stage');
     st?.classList.remove('picking-mask');
     st?.classList.toggle('picking-callout',ui.pickingCallout);
     const btn=$('#callout-pick');
     if(btn){btn.classList.toggle('primary',ui.pickingCallout);btn.textContent=ui.pickingCallout?'미리보기 드래그 중…':'화면에서 지정';}
     const mbtn=$('#mask-pick');
     if(mbtn){mbtn.classList.remove('primary');mbtn.textContent='드래그 추가';}
     if(ui.pickingCallout)Y.toast('미리보기 화면 위에서 강조할 영역을 드래그하세요.');
   });
   on('mask-pick',()=>{
     ui.pickingCallout=false;
     ui.pickingMask=!ui.pickingMask;
     if(ui.pickingMask&&ui.previewCollapsed){
       ui.previewCollapsed=false;
       $('.preview-panel')?.classList.remove('preview-collapsed');
       const pt=$('#mobile-preview-toggle');
       if(pt){pt.textContent='접기 ▴';pt.setAttribute('aria-pressed','false');}
     }
     const st=$('#preview .vp-stage');
     st?.classList.remove('picking-callout');
     st?.classList.toggle('picking-mask',ui.pickingMask);
     const mbtn=$('#mask-pick');
     if(mbtn){mbtn.classList.toggle('primary',ui.pickingMask);mbtn.textContent=ui.pickingMask?'미리보기 드래그 중…':'드래그 추가';}
     const cbtn=$('#callout-pick');
     if(cbtn){cbtn.classList.remove('primary');cbtn.textContent='화면에서 지정';}
     if(ui.pickingMask)Y.toast('미리보기 화면 위에서 개인정보를 가릴 영역을 드래그하세요.');
   });
   on('mask-add',()=>{
     const cur=Y.store.get().scenes.find(x=>x.id===ui.selected);
     if(!cur)return;
     if((cur.masks||[]).length>=8){Y.toast('한 장면에 가림 영역은 최대 8개까지 추가할 수 있습니다.');return;}
     const offset=((cur.masks||[]).length%4)*6;
     Y.store.change(p=>{
       const s=p.scenes.find(x=>x.id===ui.selected);
       if(!s)return;
       if(!Array.isArray(s.masks))s.masks=[];
       s.masks.push({x:10+offset,y:12+offset,w:26,h:12});
     });
     Y.toast('개인정보 가림(모자이크) 박스를 추가했습니다.');
   });
   on('mask-clear',()=>{
     ui.editingMaskIdx=-1;
     Y.store.change(p=>{const s=p.scenes.find(x=>x.id===ui.selected);if(s)s.masks=[];});
     Y.toast('이 장면의 가림 영역을 모두 제거했습니다.');
   });
   on('mask-copy-same',()=>{
     let copied=0;
     Y.store.change(p=>{
       const s=p.scenes.find(x=>x.id===ui.selected);
       if(!s?.imageId||!(s.masks||[]).length)return;
       p.scenes.forEach(other=>{
         if(other.id!==s.id&&other.imageId===s.imageId){
           other.masks=Y.clone(s.masks);
           copied++;
         }
       });
     });
     Y.toast(copied?`같은 이미지를 쓰는 ${copied}개 장면에 가림 영역을 복사했습니다.`:'같은 이미지를 쓰는 다른 장면이 없습니다.');
   });
   document.querySelectorAll('[data-mask-edit]').forEach(btn=>btn.onclick=()=>{
     const idx=Number(btn.dataset.maskEdit);
     ui.editingMaskIdx=ui.editingMaskIdx===idx?-1:idx;
     const wrap=$('#scene-fields-wrap');
     if(wrap){wrap.innerHTML=sceneFieldsHTML(Y.store.get());bindSceneFields();}
   });
   document.querySelectorAll('[data-mask-idx]').forEach(rng=>rng.oninput=()=>{
     const idx=Number(rng.dataset.maskIdx), prop=rng.dataset.maskProp, val=Number(rng.value);
     let updated=null;
     Y.store.change(p=>{
       const s=p.scenes.find(x=>x.id===ui.selected);
       if(s?.masks?.[idx]){s.masks[idx][prop]=val;updated=s.masks[idx];}
     },{render:false,group:`mask-${idx}-${prop}`});
     const lbl=rng.parentElement?.firstChild;
     if(lbl)lbl.textContent=lbl.textContent.replace(/\(\d+%\)/,`(${val}%)`);
     const sum=$(`[data-mask-summary="${idx}"]`);
     if(sum&&updated)sum.textContent=`가림 ${idx+1} · ${Math.round(updated.x)}%, ${Math.round(updated.y)}% (${Math.round(updated.w)}×${Math.round(updated.h)}%)`;
     Y.refreshPreview();
   });
   document.querySelectorAll('[data-mask-del]').forEach(btn=>btn.onclick=()=>{
     const idx=Number(btn.dataset.maskDel);
     if(ui.editingMaskIdx===idx)ui.editingMaskIdx=-1;
     else if(ui.editingMaskIdx>idx)ui.editingMaskIdx--;
     Y.store.change(p=>{const s=p.scenes.find(x=>x.id===ui.selected);if(s&&Array.isArray(s.masks))s.masks.splice(idx,1);});
   });
   if($('#callout-label'))$('#callout-label').oninput=ev=>{
     Y.store.change(p=>{const s=p.scenes.find(x=>x.id===ui.selected);if(s?.callout)s.callout.label=ev.target.value;},{render:false,group:'callout-lbl'});
     Y.refreshPreview();
   };
   document.querySelectorAll('[data-callout]').forEach(rng=>rng.oninput=ev=>{
     const prop=rng.dataset.callout, val=Number(ev.target.value);
     Y.store.change(p=>{const s=p.scenes.find(x=>x.id===ui.selected);if(s?.callout)s.callout[prop]=val;},{render:false,group:'callout-'+prop});
     const lbl=rng.parentElement?.firstChild;
     if(lbl)lbl.textContent=lbl.textContent.replace(/\(\d+%\)/,`(${val}%)`);
     Y.refreshPreview();
   });

   on('scene-delete',Y.deleteScene);
   on('scene-duplicate',Y.duplicateScene);
   on('scene-up',()=>{const p=Y.store.get(),i=p.scenes.findIndex(s=>s.id===ui.selected);if(i>0)moveScene(ui.selected,p.scenes[i-1].id);});
   on('scene-down',()=>{const p=Y.store.get(),i=p.scenes.findIndex(s=>s.id===ui.selected);if(i<p.scenes.length-1)moveScene(ui.selected,p.scenes[i+1].id);});
   on('image-prompt',()=>{const p=Y.store.get();promptModal('이미지 생성용 프롬프트',Y.imagePrompt(p,p.scenes.find(s=>s.id===ui.selected)),'image-prompt.txt');});
   on('apply-effects-all',()=>{
     const p=Y.store.get(),cur=p.scenes.find(s=>s.id===ui.selected);
     if(!cur)return;
     Y.store.change(proj=>Y.applyEffectsToAll(proj,cur));
     Y.toast('현재 장면의 배치·목업·효과를 모든 장면에 적용했습니다.');
   });
   bindFitSceneDuration();

   if($('#sfx-preset'))$('#sfx-preset').onchange=ev=>{
     const id=ev.target.value;
     Y.store.change(p=>{const s=p.scenes.find(x=>x.id===ui.selected);if(s)s.sfx=id?Y.buildSfxPreset(id):null;});
     if(id)Y.previewSfxPreset(id,Y.store.get().sfxVolume??65);
   };
   on('sfx-preview',()=>{const id=$('#sfx-preset')?.value;if(id)Y.previewSfxPreset(id,Y.store.get().sfxVolume??65);});
   if($('#sfx-file'))$('#sfx-file').onchange=async ev=>{
     const file=ev.target.files[0];if(!file)return;
     try{const audio=await Y.readAudio(file);Y.store.change(p=>{const s=p.scenes.find(x=>x.id===ui.selected);if(s)s.sfx=audio;});Y.toast('효과음 파일을 추가했습니다.');}
     catch(error){Y.toast(error.message);}
   };
   on('sfx-remove',()=>Y.store.change(p=>{const s=p.scenes.find(x=>x.id===ui.selected);if(s)s.sfx=null;}));

   on('voice-studio-btn',openVoiceStudioModal);
   on('voice-record-btn',async()=>{
     Y.stopAudioPreview?.();
     if(Y.voiceRecorder.isRecording()){Y.voiceRecorder.stop();return;}
     const targetSceneId=ui.selected;
     const started=await Y.voiceRecorder.start(targetSceneId,{
       onLevel:rms=>{const bar=$('#voice-level');if(bar)bar.style.width=Math.round(rms*100)+'%';},
       onTick:sec=>{const t=$('#voice-timer');if(t)t.textContent=`녹음 중 ${Y.time(sec)}`;},
       onStop:voice=>{
         Y.store.change(p=>{const s=p.scenes.find(x=>x.id===targetSceneId);if(s)s.voice=voice;});
         Y.toast(`장면 음성(${voice.duration}초)을 저장했습니다.`);
       },
       onError:msg=>{Y.toast(msg);Y.renderEditor();}
     });
     if(started){const wrap=$('#scene-fields-wrap');if(wrap){wrap.innerHTML=sceneFieldsHTML(Y.store.get());bindSceneFields();}}
   });
   if($('#voice-file'))$('#voice-file').onchange=async ev=>{
     const file=ev.target.files[0];ev.target.value='';if(!file)return;
     try{const voice=await Y.readVoiceFile(file);Y.store.change(p=>{const s=p.scenes.find(x=>x.id===ui.selected);if(s)s.voice=voice;});Y.toast('장면 음성 파일을 추가했습니다.');}
     catch(error){Y.toast(error.message);}
   };
   on('voice-play',()=>{const s=Y.store.get().scenes.find(x=>x.id===ui.selected);if(s?.voice?.src)Y.playVoicePreview(s.voice.src,Y.store.get().voiceVolume??100);});
   on('voice-fit',()=>{
     Y.store.change(p=>{const s=p.scenes.find(x=>x.id===ui.selected);if(s?.voice?.duration)s.duration=Math.min(120,Math.max(1,Math.ceil((s.voice.duration+0.5)*2)/2));});
     Y.toast('녹음 길이에 맞춰 장면 시간을 조정했습니다.');
   });
   on('voice-remove',()=>Y.store.change(p=>{const s=p.scenes.find(x=>x.id===ui.selected);if(s)s.voice=null;}));
 }

 function bindTimelineResize(){
   document.querySelectorAll('[data-resize]').forEach(handle=>{
     handle.onclick=ev=>{ev.preventDefault();ev.stopPropagation();};
     handle.onpointerdown=ev=>{
       ev.preventDefault();ev.stopPropagation();
       const id=handle.dataset.resize,p=Y.store.get(),s=p.scenes.find(x=>x.id===id);
       if(!s)return;
       const track=$('.timeline-track');
       const startX=ev.clientX,startDur=s.duration,pxPerSec=Math.max(6,(track?.clientWidth||500)/Math.max(10,p.duration));
       let moved=false;
       const onMove=mv=>{
         if(Math.abs(mv.clientX-startX)>2)moved=true;
         const next=Math.min(120,Math.max(1,Math.round((startDur+(mv.clientX-startX)/pxPerSec)*2)/2));
         Y.store.change(proj=>{const sc=proj.scenes.find(x=>x.id===id);if(sc)sc.duration=next;},{render:false,group:'resize-'+id});
         syncReadouts();
       };
       const onUp=()=>{
         window.removeEventListener('pointermove',onMove);
         window.removeEventListener('pointerup',onUp);
         if(moved)suppressTimelineClickUntil=Date.now()+260;
       };
       window.addEventListener('pointermove',onMove);
       window.addEventListener('pointerup',onUp);
     };
   });
 }

 function bindStageQuickbar(){
   document.querySelectorAll('[data-quick-layout]').forEach(btn=>btn.onclick=()=>{
     const val=btn.dataset.quickLayout;
     Y.store.change(p=>{const s=p.scenes.find(x=>x.id===ui.selected);if(s)s.layout=val;});
   });
   document.querySelectorAll('[data-quick-frame]').forEach(btn=>btn.onclick=()=>{
     const val=btn.dataset.quickFrame;
     Y.store.change(p=>{const s=p.scenes.find(x=>x.id===ui.selected);if(s)s.deviceFrame=val;});
   });
   document.querySelectorAll('[data-quick-ratio]').forEach(btn=>btn.onclick=()=>{
     Y.store.change(p=>{p.ratio=btn.dataset.quickRatio;});
   });
   document.querySelectorAll('[data-mob-cycle]').forEach(btn=>btn.onclick=()=>{
     const kind=btn.dataset.mobCycle;
     const p=Y.store.get(),s=p.scenes.find(x=>x.id===ui.selected);
     if(kind==='layout'&&s){
       const keys=QUICK_LAYOUTS.map(x=>x[0]);
       const next=keys[(keys.indexOf(s.layout||'overlay')+1)%keys.length];
       Y.store.change(proj=>{const sc=proj.scenes.find(x=>x.id===ui.selected);if(sc)sc.layout=next;});
     }else if(kind==='frame'&&s){
       const keys=QUICK_FRAMES.map(x=>x[0]);
       const next=keys[(keys.indexOf(s.deviceFrame||'none')+1)%keys.length];
       Y.store.change(proj=>{const sc=proj.scenes.find(x=>x.id===ui.selected);if(sc)sc.deviceFrame=next;});
     }else if(kind==='ratio'){
       const next=QUICK_RATIOS[(QUICK_RATIOS.indexOf(p.ratio||'16:9')+1)%QUICK_RATIOS.length];
       Y.store.change(proj=>{proj.ratio=next;});
     }
   });
   const toggleQuickCallout=()=>{
     const p=Y.store.get(),s=p.scenes.find(x=>x.id===ui.selected);
     if(!s)return;
     if(ui.previewCollapsed){
       ui.previewCollapsed=false;
       $('.preview-panel')?.classList.remove('preview-collapsed');
       const pt=$('#mobile-preview-toggle');
       if(pt){pt.textContent='접기 ▴';pt.setAttribute('aria-pressed','false');}
     }
     if(!s.callout){
       Y.store.change(proj=>{const sc=proj.scenes.find(x=>x.id===ui.selected);if(sc)sc.callout={x:52,y:34,w:30,h:22,label:'여기를 눌러요'};});
       Y.toast('화면 강조 박스를 추가했습니다. 미리보기 위에서 드래그해 위치를 바꿀 수 있어요.');
     }else{
       ui.pickingCallout=!ui.pickingCallout;
       $('#preview .vp-stage')?.classList.toggle('picking-callout',ui.pickingCallout);
       $('#quick-callout-btn')?.classList.toggle('primary',ui.pickingCallout);
       $('#mob-callout-btn')?.classList.toggle('primary',ui.pickingCallout);
       if(ui.pickingCallout)Y.toast('미리보기 화면 위에서 강조할 영역을 드래그하세요.');
     }
   };
   const cBtn=$('#quick-callout-btn');
   if(cBtn)cBtn.onclick=toggleQuickCallout;
   const mobCBtn=$('#mob-callout-btn');
   if(mobCBtn)mobCBtn.onclick=toggleQuickCallout;
 }

 function wireDndVisuals(el){
   el.addEventListener('dragstart',()=>el.classList.add('dragging'));
   el.addEventListener('dragend',()=>{
     el.classList.remove('dragging');
     document.querySelectorAll('.drag-over-top,.drag-over-bottom').forEach(x=>x.classList.remove('drag-over-top','drag-over-bottom'));
   });
   el.addEventListener('dragover',ev=>{
     ev.preventDefault();
     const r=el.getBoundingClientRect();
     const top=ev.clientY<r.top+r.height/2;
     el.classList.toggle('drag-over-top',top);
     el.classList.toggle('drag-over-bottom',!top);
   });
   el.addEventListener('dragleave',()=>el.classList.remove('drag-over-top','drag-over-bottom'));
   el.addEventListener('drop',()=>el.classList.remove('drag-over-top','drag-over-bottom'));
 }

 function bind(){
  if($('#inline-project-title'))$('#inline-project-title').oninput=ev=>{
    Y.store.change(p=>{p.title=ev.target.value;},{render:false,group:'project-title'});
    syncReadouts();
  };
  document.querySelectorAll('[data-s4-group]').forEach(det=>{
    det.addEventListener('toggle',()=>{ui.step4Open[det.dataset.s4Group]=det.open;});
  });
  document.querySelectorAll('[data-mobile-tab]').forEach(btn=>btn.onclick=()=>{
    ui.mobilePane=btn.dataset.mobileTab;
    const layout=$('.editor-layout');
    if(layout)layout.dataset.mobilePane=ui.mobilePane;
    document.querySelectorAll('[data-mobile-tab]').forEach(b=>{const a=b.dataset.mobileTab===ui.mobilePane;b.classList.toggle('active',a);b.setAttribute('aria-pressed',String(a));});
  });
  if($('#mobile-preview-toggle'))$('#mobile-preview-toggle').onclick=()=>{
    ui.previewCollapsed=!ui.previewCollapsed;
    $('.preview-panel')?.classList.toggle('preview-collapsed',ui.previewCollapsed);
    const btn=$('#mobile-preview-toggle');
    if(btn){
      btn.textContent=ui.previewCollapsed?'펼치기 ▾':'접기 ▴';
      btn.setAttribute('aria-pressed',String(ui.previewCollapsed));
    }
  };
  document.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{ui.step=Number(b.dataset.step);Y.renderEditor();});
  $('#step-prev').onclick=()=>{ui.step--;Y.renderEditor();};if($('#step-next'))$('#step-next').onclick=()=>{ui.step++;Y.renderEditor();};
  document.querySelectorAll('[data-project]').forEach(input=>{const update=()=>{const key=input.dataset.project;Y.store.change(p=>{p[key]=key==='targetDuration'?Math.max(30,Math.min(90,Number(input.value)||60)):(['bgmFadeIn','bgmFadeOut'].includes(key)?Math.max(0,Math.min(30,Number(input.value)||0)):input.value);if(key==='category')p.style=Y.recommend(p.category);},{render:false,group:'project-'+key});};if(input.tagName==='SELECT')input.onchange=()=>{update();Y.renderEditor();};else input.oninput=()=>{update();syncReadouts();};});
  document.querySelectorAll('[data-sub-style]').forEach(sel=>sel.onchange=()=>Y.store.change(p=>{p.subtitleStyle={...(p.subtitleStyle||{position:'bottom',size:'normal',theme:'box'}),[sel.dataset.subStyle]:sel.value};}));
  document.querySelectorAll('[data-audience]').forEach(input=>input.onchange=()=>Y.store.change(p=>p.audience=input.checked?[...new Set([...p.audience,input.dataset.audience])]:p.audience.filter(a=>a!==input.dataset.audience)));
  document.querySelectorAll('[data-style]').forEach(b=>b.onclick=()=>Y.store.change(p=>p.style=b.dataset.style));
  document.querySelectorAll('[data-font-style]').forEach(b=>b.onclick=()=>Y.store.change(p=>p.fontStyle=b.dataset.fontStyle));
  document.querySelectorAll('[data-ratio]').forEach(b=>b.onclick=()=>Y.store.change(p=>p.ratio=b.dataset.ratio));
  if($('#ending-qr-toggle'))$('#ending-qr-toggle').onchange=ev=>Y.store.change(p=>p.showEndingQr=ev.target.checked);
  if($('#progress-bar-toggle'))$('#progress-bar-toggle').onchange=ev=>Y.store.change(p=>p.showProgressBar=ev.target.checked);
  if($('#custom-color-toggle'))$('#custom-color-toggle').onchange=ev=>Y.store.change(p=>{p.customColors={...(p.customColors||{bg:'#162e62',accent:'#9ebeff'}),enabled:ev.target.checked};});
  const refreshContrastBadge=()=>{
    const cc=Y.store.get()?.customColors;
    const badge=$('#custom-color-contrast');
    if(badge&&cc)badge.outerHTML=contrastBadgeHTML(cc.bg||'#162e62',cc.accent||'#9ebeff');
  };
  document.querySelectorAll('[data-color-preset]').forEach(btn=>btn.onclick=()=>{
    const preset=COLOR_PRESETS.find(c=>c.id===btn.dataset.colorPreset);
    if(!preset)return;
    Y.store.change(p=>{p.customColors={enabled:true,bg:preset.bg,accent:preset.accent};});
    Y.toast(`“${preset.label}” 맞춤 색상을 적용했습니다.`);
  });
  if($('#custom-bg-color'))$('#custom-bg-color').oninput=ev=>{Y.store.change(p=>{p.customColors={...(p.customColors||{enabled:true,accent:'#9ebeff'}),enabled:true,bg:ev.target.value};},{render:false,group:'custom-bg'});refreshContrastBadge();Y.refreshPreview();};
  if($('#custom-accent-color'))$('#custom-accent-color').oninput=ev=>{Y.store.change(p=>{p.customColors={...(p.customColors||{enabled:true,bg:'#162e62'}),enabled:true,accent:ev.target.value};},{render:false,group:'custom-accent'});refreshContrastBadge();Y.refreshPreview();};
  if($('#logo-file'))$('#logo-file').onchange=async ev=>{
    const file=ev.target.files[0];ev.target.value='';if(!file)return;
    try{
      if(file.size>2*1024*1024)throw new Error('브랜드 로고 파일은 2MB 이하로 올려주세요.');
      let src='';
      if(file.type==='image/svg+xml'||/\.svg$/i.test(file.name)){
        const svgText=(await file.text()).replace(/<script[\s\S]*?<\/script>/gi,'').replace(/\son[a-z]+\s*=\s*(['"])[\s\S]*?\1/gi,'');
        if(!/<svg[\s>]/i.test(svgText))throw new Error('올바른 SVG 로고 파일이 아닙니다.');
        src=await Y.readDataURL(new Blob([svgText],{type:'image/svg+xml'}));
      }else{
        src=(await Y.readImage(file,true)).src;
      }
      Y.store.change(p=>{p.logoSrc=src;});
      Y.toast('브랜드 로고를 추가했습니다.');
    }catch(err){Y.toast(err.message);}
  };

  const on=(id,fn)=>{const el=$('#'+id);if(el)el.onclick=fn;};
  on('logo-remove',()=>Y.store.change(p=>{p.logoSrc='';}));
  on('save-default-preset',()=>{if(Y.store.saveDefaultPreset()){Y.toast('현재 스타일을 새 프로젝트 기본값으로 저장했습니다.');Y.renderEditor();}});
  on('clear-default-preset',()=>{Y.store.clearDefaultPreset();Y.toast('저장한 기본 스타일을 초기화했습니다.');Y.renderEditor();});
  on('focus-mode-toggle',()=>{ui.focusMode=!ui.focusMode;Y.renderEditor();});
  on('shortcut-help-btn',()=>Y.openShortcutsModal?.());
  on('toggle-scene-list',()=>{
    ui.listCollapsed=!ui.listCollapsed;
    const wrap=$('#scene-list-wrap'), btn=$('#toggle-scene-list');
    if(wrap)wrap.classList.toggle('collapsed',ui.listCollapsed);
    if(btn){btn.textContent=ui.listCollapsed?'목록 펼치기':'목록 접기';btn.setAttribute('aria-pressed',String(ui.listCollapsed));}
  });
  on('prd-import',Y.openPRDImport);
  on('feature-add',()=>Y.store.change(p=>{if(p.features.length<5)p.features.push('');}));
  document.querySelectorAll('[data-feature-input]').forEach(input=>input.oninput=()=>Y.store.change(p=>p.features[Number(input.dataset.featureInput)]=input.value,{render:false,group:'feature-'+input.dataset.featureInput}));
  document.querySelectorAll('[data-feature-delete]').forEach(b=>b.onclick=()=>Y.store.change(p=>p.features.splice(Number(b.dataset.featureDelete),1)));
  document.querySelectorAll('[data-feature-up]').forEach(b=>b.onclick=()=>Y.store.change(p=>{const i=Number(b.dataset.featureUp);[p.features[i-1],p.features[i]]=[p.features[i],p.features[i-1]];}));
  document.querySelectorAll('[data-feature]').forEach(row=>{wireDndVisuals(row);row.ondragstart=ev=>ev.dataTransfer.setData('text/x-feature',row.dataset.feature);row.ondragover=ev=>ev.preventDefault();row.ondrop=ev=>{ev.preventDefault();const from=ev.dataTransfer.getData('text/x-feature'),to=Number(row.dataset.feature);if(from==='')return;Y.store.change(p=>p.features.splice(to,0,p.features.splice(Number(from),1)[0]));};});

  if($('#image-files'))$('#image-files').onchange=async ev=>{const files=ev.target.files;await Y.uploadImages(files,$('#webp-option').checked);};
  if($('#image-drop')){const drop=$('#image-drop');drop.tabIndex=0;drop.setAttribute('role','button');drop.setAttribute('aria-label','이미지 업로드');drop.onkeydown=ev=>{if(['Enter',' '].includes(ev.key)){ev.preventDefault();$('#image-files').click();}};drop.ondragover=ev=>{ev.preventDefault();drop.classList.add('drag-over');};drop.ondragleave=()=>drop.classList.remove('drag-over');drop.ondrop=ev=>{ev.preventDefault();drop.classList.remove('drag-over');Y.uploadImages(ev.dataTransfer.files,$('#webp-option').checked);};}
  document.querySelectorAll('[data-image-name]').forEach(input=>input.oninput=()=>Y.store.change(p=>{p.images.find(i=>i.id===input.dataset.imageName).name=input.value;},{render:false,group:'image-name-'+input.dataset.imageName}));
  document.querySelectorAll('[data-image-delete]').forEach(b=>b.onclick=()=>Y.store.change(p=>{p.images=p.images.filter(img=>img.id!==b.dataset.imageDelete);p.scenes.forEach(s=>{if(s.imageId===b.dataset.imageDelete)s.imageId='';});}));
  document.querySelectorAll('[data-image-up],[data-image-down]').forEach(b=>b.onclick=()=>Y.store.change(p=>{const i=Number(b.dataset.imageUp??b.dataset.imageDown),j=i+(b.dataset.imageUp!==undefined?-1:1);[p.images[i],p.images[j]]=[p.images[j],p.images[i]];}));
  document.querySelectorAll('[data-image]').forEach(card=>{wireDndVisuals(card);card.ondragstart=ev=>ev.dataTransfer.setData('text/x-image',card.dataset.image);card.ondragover=ev=>ev.preventDefault();card.ondrop=ev=>{ev.preventDefault();const id=ev.dataTransfer.getData('text/x-image');if(!id)return;Y.store.change(p=>{const i=p.images.findIndex(img=>img.id===id),j=p.images.findIndex(img=>img.id===card.dataset.image);p.images.splice(j,0,p.images.splice(i,1)[0]);});};});
  on('auto-assign-images',()=>{let n=0;Y.store.change(p=>{n=Y.autoAssignImages(p);});Y.toast(n?`빈 장면 ${n}개에 이미지를 채웠습니다.`:'이미 모든 장면에 이미지가 연결되어 있습니다.');});
  on('compress-images',async()=>{const res=await Y.store.compressImages();Y.toast(res.count?`${res.count}개 이미지를 최적화해 ${Math.round(res.savedBytes/1024)}KB를 절약했습니다.`:'이미 충분히 압축되어 있습니다.');Y.renderEditor();});
  on('cleanup-unused-images',()=>{
    let removed=0;
    Y.store.change(p=>{
      const used=new Set(p.scenes.map(s=>s.imageId).filter(Boolean));
      const before=p.images.length;
      p.images=p.images.filter(img=>used.has(img.id));
      removed=before-p.images.length;
    });
    if(removed)Y.toast(`미사용 이미지 ${removed}장을 정리했습니다.`,{actionLabel:'실행 취소',onAction:()=>Y.store.undo()});
    else Y.toast('정리할 미사용 이미지가 없습니다.');
  });

  on('generate',generate);on('save-local',()=>{Y.store.save();Y.toast(Y.store.warning()||'프로젝트를 이 브라우저에 저장했습니다.');});on('undo',()=>Y.store.undo());on('redo',()=>Y.store.redo());
  document.querySelectorAll('[data-tab]').forEach((b,index)=>{b.id='tab-'+b.dataset.tab;b.setAttribute('aria-controls','result-panel');b.onclick=()=>{ui.tab=b.dataset.tab;Y.renderEditor();};b.onkeydown=ev=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(ev.key)){ev.preventDefault();const tabs=Array.from(document.querySelectorAll('[data-tab]')),next=ev.key==='Home'?0:ev.key==='End'?tabs.length-1:(index+(ev.key==='ArrowLeft'?-1:1)+tabs.length)%tabs.length;ui.tab=tabs[next].dataset.tab;Y.renderEditor();$('#tab-'+ui.tab).focus();}};});
  const resultPanel=$('.tab-row').nextElementSibling;resultPanel.id='result-panel';resultPanel.setAttribute('role','tabpanel');resultPanel.setAttribute('aria-labelledby','tab-'+ui.tab);

  document.querySelectorAll('[data-timeline]').forEach(b=>b.onclick=()=>{if(Date.now()<suppressTimelineClickUntil)return;selectScene(b.dataset.timeline);});
  on('tl-bgm-jump',()=>{
    ui.step=5;ui.focusMode=false;ui.mobilePane='wizard';
    Y.renderEditor();
    const det=$('details.audio-settings');
    if(det){det.open=true;det.scrollIntoView({behavior:'smooth',block:'center'});}
  });
  document.querySelectorAll('[data-audio-seg]').forEach(seg=>seg.onclick=()=>{
    ui.sceneTab='audio';ui.mobilePane='scene';
    const layout=$('.editor-layout');if(layout)layout.dataset.mobilePane='scene';
    selectScene(seg.dataset.audioSeg,true);
  });
  bindTimelineResize();
  document.querySelectorAll('[data-scene]').forEach(card=>{wireDndVisuals(card);card.onclick=()=>selectScene(card.dataset.scene);card.onkeydown=ev=>{if(['Enter',' '].includes(ev.key)){ev.preventDefault();selectScene(card.dataset.scene);}};card.ondragstart=ev=>ev.dataTransfer.setData('text/x-scene',card.dataset.scene);card.ondragover=ev=>ev.preventDefault();card.ondrop=ev=>{ev.preventDefault();const scene=ev.dataTransfer.getData('text/x-scene'),image=ev.dataTransfer.getData('text/x-image');if(scene)moveScene(scene,card.dataset.scene);else if(image)Y.store.change(p=>p.scenes.find(s=>s.id===card.dataset.scene).imageId=image);};});
  on('scene-add',()=>{if(Y.store.get().scenes.length>=100){Y.toast('장면은 최대 100개까지 만들 수 있습니다.');return;}const s=Y.scene();ui.selected=s.id;Y.store.change(p=>p.scenes.push(s));});
  on('scene-add-menu',ev=>{
    ev.stopPropagation();
    const pop=$('#scene-add-popover'), btn=$('#scene-add-menu');
    if(!pop)return;
    const next=!pop.hidden;
    pop.hidden=next;
    btn?.setAttribute('aria-expanded',String(!next));
  });
  document.querySelectorAll('[data-add-role]').forEach(btn=>btn.onclick=()=>{
    if(Y.store.get().scenes.length>=100){Y.toast('장면은 최대 100개까지 만들 수 있습니다.');return;}
    const tpl=ROLE_TEMPLATES.find(t=>t.type===btn.dataset.addRole);
    if(!tpl)return;
    const s=Y.scene({type:tpl.type,title:tpl.title,duration:tpl.duration,caption:tpl.caption,narration:tpl.narration});
    const p=Y.store.get();
    const curIdx=p.scenes.findIndex(x=>x.id===ui.selected);
    const insertAt=curIdx>=0?curIdx+1:p.scenes.length;
    ui.selected=s.id;
    Y.store.change(proj=>proj.scenes.splice(insertAt,0,s));
    Y.toast(`${tpl.label} 장면을 추가했습니다.`);
  });

  if($('#bgm-preset'))$('#bgm-preset').onchange=ev=>{
    const id=ev.target.value;
    Y.stopAudioPreview?.();
    Y.store.change(p=>{p.bgm=id?Y.buildBgmPreset(id):null;p.bgmLoop=true;});
    if(id)Y.toast('내장 배경음악을 적용했습니다. 재생 버튼으로 들어보세요.');
  };
  on('bgm-preview',()=>{const id=$('#bgm-preset')?.value;if(id)Y.previewBgmPreset(id,Y.store.get().bgmVolume??35);});
  on('bgm-auto',()=>{
    const p=Y.store.get(), id=Y.recommendBgm(p.style);
    Y.store.change(proj=>{proj.bgm=Y.buildBgmPreset(id);proj.bgmLoop=true;});
    Y.toast('현재 스타일에 어울리는 내장 BGM을 적용했습니다.');
  });
  if($('#bgm-file'))$('#bgm-file').onchange=async ev=>{const file=ev.target.files[0];if(!file)return;try{const audio=await Y.readAudio(file);Y.store.change(p=>p.bgm=audio);Y.toast('배경음악 파일을 추가했습니다. 재생 버튼으로 들어보세요.');}catch(error){Y.toast(error.message);}};
  on('bgm-remove',()=>{Y.stopAudioPreview?.();Y.store.change(p=>p.bgm=null);});
  if($('#bgm-volume'))$('#bgm-volume').oninput=ev=>{const v=Number(ev.target.value);Y.store.change(p=>p.bgmVolume=v,{render:false,group:'bgm-vol'});$('#volume-label').textContent=v+'%';Y.setAudioPreviewVolume?.(v);Y.refreshPreview();};
  if($('#sfx-volume'))$('#sfx-volume').oninput=ev=>{const v=Number(ev.target.value);Y.store.change(p=>p.sfxVolume=v,{render:false,group:'sfx-vol'});const lbl=$('#sfx-volume-label');if(lbl)lbl.textContent=v+'%';Y.refreshPreview();};
  if($('#voice-volume'))$('#voice-volume').oninput=ev=>{const v=Number(ev.target.value);Y.store.change(p=>p.voiceVolume=v,{render:false,group:'voice-vol'});const lbl=$('#voice-volume-label');if(lbl)lbl.textContent=v+'%';Y.setAudioPreviewVolume?.(v);Y.refreshPreview();};
  if($('#bgm-loop'))$('#bgm-loop').onchange=ev=>Y.store.change(p=>p.bgmLoop=ev.target.checked);
  on('apply-recommended-sfx',()=>{let n=0;Y.store.change(p=>{n=Y.applyRecommendedSfx(p);});Y.toast(`${n}개 장면에 추천 효과음을 배치했습니다.`);});

  on('batch-script-edit',openBatchScriptModal);
  on('print-storyboard-btn',printStoryboard);
  on('export-thumbnail',downloadThumbnail);
  const copyYoutube=()=>{const p=Y.store.get();if(!p.scenes.length){Y.toast('먼저 영상 구성을 만들어 주세요.');return;}Y.copy(Y.youtubeChapters(p));};
  on('copy-yt-chapters',copyYoutube);
  on('narration-yt-chapters',copyYoutube);
  on('narration-voice-studio',openVoiceStudioModal);
  if($('#subtitle-import-file'))$('#subtitle-import-file').onchange=async ev=>{
    const file=ev.target.files[0];ev.target.value='';if(!file)return;
    try{await importSubtitleFile(file,false);}catch(err){Y.toast(err.message);}
  };
  on('copy-narration',()=>Y.copy(Y.narration(Y.store.get())));
  on('listen-narration',()=>{const p=Y.store.get();if(!('speechSynthesis' in window)){Y.toast('이 브라우저는 음성 미리듣기를 지원하지 않습니다.');return;}const voice=speechSynthesis.getVoices().find(v=>v.lang.startsWith('ko'));if(!voice){Y.toast('한국어 음성이 없습니다. 운영체제 음성 설정을 확인해 주세요.');return;}speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(p.scenes.map(s=>s.narration).join(' '));utterance.lang='ko-KR';utterance.voice=voice;speechSynthesis.speak(utterance);});
  on('stop-narration',()=>window.speechSynthesis?.cancel());
  on('codex-prompt',()=>promptModal('Codex용 프롬프트',Y.codexPrompt(Y.store.get()),'codex-prompt.txt'));
  document.querySelectorAll('[data-copy-prompt]').forEach(b=>b.onclick=()=>{const p=Y.store.get(),i=Number(b.dataset.copyPrompt);Y.copy(Y.aiPrompt(p,p.scenes[i],i));});
  document.querySelectorAll('[data-export]').forEach(b=>b.onclick=()=>Y.exportAction(b.dataset.export));
  on('export-zip',()=>Y.exportAction('zip'));
  on('header-zip',()=>Y.exportAction('zip'));
  on('export-video',()=>openVideoExportModal());
  on('all-quality',()=>qualityModal());
  bindStageQuickbar();
  bindQuickFixes(document);
  bindSceneFields();
 }

 function promptModal(title,text,filename){Y.modal(title,`<textarea readonly aria-label="생성한 프롬프트">${e(text)}</textarea><div class="actions" style="margin-top:15px"><button id="prompt-copy" class="primary">복사</button><button id="prompt-download">TXT 다운로드</button></div>`);$('#prompt-copy').onclick=()=>Y.copy(text);$('#prompt-download').onclick=()=>Y.download(filename,text);}

 function openVideoExportModal(){
   const p=Y.store.get();
   if(!p.scenes.length){Y.toast('영상 구성을 먼저 만들어 주세요.');return;}
   let controller=null, resultUrl='';
   const canRecord=!Y.canExportVideo||Y.canExportVideo();
   const selIdx=Math.max(0,p.scenes.findIndex(s=>s.id===ui.selected));
   const curScene=p.scenes[selIdx];
   const initInfo=Y.videoExportInfo?Y.videoExportInfo(p,'720p'):{label:'WebM',estMB:Math.max(0.5,Math.round(p.duration*0.36*10)/10),duration:p.duration};
   Y.modal('동영상 파일 내보내기 (로컬 녹화)',`
     <p class="hint">외부 서버 없이 이 브라우저 안에서 <b>${e(p.ratio||'16:9')} · ${p.duration}초</b> 영상을 실시간 렌더링하여 MP4 또는 WebM 파일로 저장합니다. (글꼴·목업·맞춤 색상·모자이크·3채널 믹서·자동 덕킹·강조 박스 포함)</p>
     ${canRecord?`
     <div class="vid-info-bar" id="vid-info-bar">
       <span class="badge mint" id="vid-codec-badge">출력 형식: ${e(initInfo.label)}</span>
       <span class="badge" id="vid-est-badge">예상 용량: 약 ${initInfo.estMB}MB</span>
     </div>
     <div class="mini-note">⚠ 녹화가 끝날 때까지 <b>현재 브라우저 탭을 유지</b>해 주세요. 다른 탭으로 전환하면 절전 기능으로 프레임이 지연될 수 있습니다.<span class="touch-only"><br>모바일에서는 녹화 중 화면이 꺼지지 않도록 유지하거나, <b>단독 HTML · 표지 PNG</b>로 즉시 저장할 수 있습니다.</span></div>
     <div id="vid-tab-warn" class="warning" hidden><span>⚠ 녹화 중 탭 전환이 감지되었습니다. 부드러운 출력을 위해 이 탭을 유지해 주세요.</span></div>
     <label class="field">녹화 범위<select id="vid-range"><option value="all">전체 영상 (${p.duration}초 · ${p.scenes.length}개 장면)</option>${curScene?`<option value="scene">현재 장면만 테스트 녹화 (장면 ${selIdx+1} · ${curScene.duration}초)</option>`:''}</select></label>
     <div class="inline">
       <label class="field">해상도<select id="vid-quality"><option value="720p">HD 720p (빠름 · 권장)</option><option value="1080p">Full HD 1080p (고화질)</option></select></label>
       <label class="field">자막 포함<select id="vid-subs"><option value="1">자막 표시</option><option value="0">자막 없이 출력</option></select></label>
     </div>
     <canvas id="vid-preview-canvas" class="video-preview-canvas" hidden></canvas>
     <div id="vid-progress-wrap" class="vid-progress-card" hidden>
       <svg class="vid-reel-svg" viewBox="0 0 64 40" width="62" height="39" aria-hidden="true">
         <g class="intro-reel" style="transform-origin:20px 18px">
           <circle cx="20" cy="18" r="12" fill="#1C2C54" stroke="#FFE08A" stroke-width="2"/>
           <circle cx="20" cy="11.5" r="2.2" fill="#0D162B"/><circle cx="25.6" cy="21.2" r="2.2" fill="#0D162B"/><circle cx="14.4" cy="21.2" r="2.2" fill="#0D162B"/>
           <circle cx="20" cy="18" r="3" fill="#FFE08A"/>
         </g>
         <g class="intro-reel-fast" style="transform-origin:45px 20px">
           <circle cx="45" cy="20" r="10" fill="#1C2C54" stroke="#5CE1E6" stroke-width="2"/>
           <circle cx="45" cy="14.5" r="1.9" fill="#0D162B"/><circle cx="49.7" cy="22.8" r="1.9" fill="#0D162B"/><circle cx="40.3" cy="22.8" r="1.9" fill="#0D162B"/>
           <circle cx="45" cy="20" r="2.6" fill="#5CE1E6"/>
         </g>
         <path d="M20 30 Q32.5 34 45 30" fill="none" stroke="#FFE08A" stroke-width="1.6" stroke-dasharray="3 2.5" stroke-linecap="round"/>
       </svg>
       <div class="vid-progress-body">
         <p class="hint" id="vid-progress-text">준비 중…</p>
         <div class="progress-bar"><div id="vid-progress-fill"></div></div>
       </div>
     </div>
     <div id="vid-done-card" class="vid-done-card" hidden>
       <div class="vid-done-head">
         <strong>${Y.icon('check',16)} 동영상 렌더링 완료!</strong>
         <div class="vid-done-meta" id="vid-done-meta"></div>
       </div>
       <video id="vid-result-preview" controls playsinline></video>
       <div class="actions">
         <button type="button" id="vid-redownload" class="primary" style="flex:1">${Y.icon('download',15)} 동영상 다시 저장</button>
         <button type="button" id="vid-done-close">닫기</button>
       </div>
     </div>
     <div class="actions" id="vid-action-row" style="margin-top:14px">
       <button id="vid-start" class="primary full large">${Y.icon('video',16)} 동영상 녹화 시작 (${p.duration}초 소요)</button>
       <button id="vid-cancel" class="danger full" hidden>녹화 취소</button>
     </div>
     `:`
     <div id="vid-unsupported-fallback" class="vid-fallback-card">
       <div class="warning"><span>⚠ 현재 브라우저(일부 인앱·모바일 브라우저)는 브라우저 내 MP4/WebM 직접 녹화를 지원하지 않습니다.</span></div>
       <p class="hint">아래 형식으로 지금 바로 저장하거나, Safari·Chrome 최신 버전 및 데스크톱 브라우저에서 MP4/WebM 녹화를 이용할 수 있습니다.</p>
       <div class="actions" style="margin-top:12px">
         <button type="button" id="vid-fb-html" class="primary" style="flex:1">↓ 단독 HTML 영상</button>
         <button type="button" id="vid-fb-png">${Y.icon('image',14)} 표지 PNG</button>
         <button type="button" id="vid-fb-zip">↓ 영상 ZIP</button>
       </div>
     </div>
     `}
   `);
   const dialog=$('#modal');
   if(!canRecord){
     $('#vid-fb-html').onclick=()=>{dialog.close();Y.exportAction('video.html');};
     $('#vid-fb-png').onclick=()=>{dialog.close();downloadThumbnail();};
     $('#vid-fb-zip').onclick=()=>{dialog.close();Y.exportAction('zip');};
     return;
   }
   const syncVideoMeta=()=>{
     const q=$('#vid-quality')?.value||'720p';
     const single=$('#vid-range')?.value==='scene'&&curScene;
     const sec=single?curScene.duration:p.duration;
     const info=Y.videoExportInfo?Y.videoExportInfo(p,q,sec):{label:'WebM',estMB:Math.max(0.1,Math.round(sec*0.36*10)/10)};
     const cb=$('#vid-codec-badge'), eb=$('#vid-est-badge'), sb=$('#vid-start');
     if(cb)cb.textContent=`출력 형식: ${info.label}`;
     if(eb)eb.textContent=`예상 용량: 약 ${info.estMB}MB`;
     if(sb&&!sb.hidden)sb.innerHTML=`${Y.icon('video',16)} ${single?`장면 ${selIdx+1} 테스트 녹화 시작`:'동영상 녹화 시작'} (${sec}초 소요)`;
   };
   $('#vid-quality').onchange=syncVideoMeta;
   $('#vid-range').onchange=syncVideoMeta;
   dialog.addEventListener('close',()=>{
     controller?.abort();
     if(resultUrl){URL.revokeObjectURL(resultUrl);resultUrl='';}
   },{once:true});
   $('#vid-cancel').onclick=()=>controller?.abort();
   $('#vid-start').onclick=async()=>{
     const quality=$('#vid-quality').value, showSubtitles=$('#vid-subs').value==='1';
     const single=$('#vid-range')?.value==='scene'&&curScene;
     const clipSec=single?curScene.duration:p.duration;
     const previewCanvas=$('#vid-preview-canvas');
     controller=new AbortController();
     if(resultUrl){URL.revokeObjectURL(resultUrl);resultUrl='';}
     $('#vid-done-card').hidden=true;
     $('#vid-start').hidden=true;$('#vid-cancel').hidden=false;
     previewCanvas.hidden=false;$('#vid-progress-wrap').hidden=false;
     try{
       const result=await Y.exportVideo(Y.clone(p),{
         quality,showSubtitles,sceneIndex:single?selIdx:null,previewCanvas,signal:controller.signal,
         onTabHidden:()=>{const w=$('#vid-tab-warn');if(w)w.hidden=false;},
         onProgress:info=>{
           const fill=$('#vid-progress-fill'),txt=$('#vid-progress-text');
           if(fill)fill.style.width=info.percent+'%';
           if(txt)txt.textContent=`장면 ${info.sceneIndex+1} / ${info.totalScenes} 녹화 중… ${info.percent}% (${Y.time(info.currentTime)} / ${Y.time(info.totalDuration)})`;
         }
       });
       const fname=single?`${Y.safeFileBase(p.title)}-scene-${selIdx+1}.${result.ext}`:`${Y.safeFileBase(p.title)}.${result.ext}`;
       Y.download(fname,result.blob,result.blob.type);
       Y.toast(`${result.label} 동영상(${fname}) 다운로드를 시작했습니다.`);
       if(dialog.open){
         previewCanvas.hidden=true;
         $('#vid-progress-wrap').hidden=true;
         $('#vid-cancel').hidden=true;
         $('#vid-start').hidden=false;
         $('#vid-start').textContent='새 설정으로 다시 녹화';
         const sizeLabel=result.blob.size>=1048576?`${(result.blob.size/1048576).toFixed(1)}MB`:`${Math.max(1,Math.round(result.blob.size/1024))}KB`;
         $('#vid-done-meta').innerHTML=`<span class="badge mint">${e(result.label)}</span><span class="badge">${e(quality)}</span><span class="badge">${e(sizeLabel)}</span><span class="badge">${single?`장면 ${selIdx+1} · `:''}${clipSec}초</span>`;
         resultUrl=URL.createObjectURL(result.blob);
         const vidEl=$('#vid-result-preview');
         if(vidEl)vidEl.src=resultUrl;
         $('#vid-done-card').hidden=false;
         $('#vid-redownload').onclick=()=>Y.download(fname,result.blob,result.blob.type);
         $('#vid-done-close').onclick=()=>dialog.close();
       }
     }catch(err){
       Y.toast(err.message);
       if($('#vid-start'))$('#vid-start').hidden=false;
       if($('#vid-cancel'))$('#vid-cancel').hidden=true;
     }
   };
 }

 function qualityModal(proceed,mode='zip'){
   const p=Y.store.get(),q=Y.quality(p);
   const primaryLabel=mode==='video.html'?'단독 HTML 다운로드':'영상 ZIP 패키지 다운로드';
   Y.modal(proceed?'영상 내보내기 & 품질 확인':'영상 품질 확인',`
     <p>품질 점수 <b>${q.score}/100</b> · ${Object.entries(q.scores).map(([key,n])=>`${e(key)} ${n}/20`).join(' · ')}</p>
     ${quickFixBarHTML(p,q)}
     ${q.warnings.length?q.warnings.map(w=>`<div class="warning"><span>⚠ ${e(w)}</span></div>`).join(''):'<div class="mini-note">기본 구성 검사에서 문제를 찾지 못했습니다.</div>'}
     ${proceed?`
       <div class="export-hub-grid">
         <button id="quality-export" class="export-option primary"><strong>↓ ${primaryLabel}</strong><small>${mode==='video.html'?'한 파일로 바로 열리는 오프라인 영상':'HTML · 이미지 · 음원 · 자막 전체 묶음'}</small></button>
         <button id="hub-video" class="export-option"><strong>${Y.icon('video',15)} 동영상 파일 (MP4/WebM)</strong><small>유튜브·PPT·SNS 업로드용 로컬 녹화</small></button>
         <button id="hub-thumb" class="export-option"><strong>${Y.icon('image',15)} 표지 썸네일 PNG</strong><small>1280×720 유튜브·공유용 고화질 표지</small></button>
         <button id="hub-alt" class="export-option"><strong>↓ ${mode==='video.html'?'영상 ZIP 패키지':'단독 HTML 영상'}</strong><small>${mode==='video.html'?'GitHub Pages용 폴더 패키지':'한 파일로 간편 공유'}</small></button>
       </div>
       <div class="actions"><button id="hub-project" class="small">↓ project.json</button><button id="hub-srt" class="small">↓ SRT</button><button id="hub-vtt" class="small">↓ VTT</button><button id="hub-txt" class="small">↓ 대본 TXT</button><button id="hub-yt" class="small">${Y.icon('list',13)} 유튜브 챕터</button><button id="hub-print" class="small">${Y.icon('printer',14)} 콘티 인쇄/PDF</button></div>
     `:''}
   `);
   const modal=$('#modal');
   bindQuickFixes(modal);
   modal.querySelectorAll('[data-fix]').forEach(b=>{
     const prev=b.onclick;
     b.onclick=()=>{prev();qualityModal(proceed,mode);};
   });
   if(proceed){
     $('#quality-export').onclick=()=>{$('#modal').close();proceed();};
     $('#hub-video').onclick=()=>{openVideoExportModal();};
     $('#hub-thumb').onclick=()=>{$('#modal').close();downloadThumbnail();};
     $('#hub-alt').onclick=()=>{$('#modal').close();Y.exportAction(mode==='video.html'?'zip':'video.html');};
     $('#hub-project').onclick=()=>{$('#modal').close();Y.exportAction('project.json');};
     $('#hub-srt').onclick=()=>{$('#modal').close();Y.exportAction('subtitles-ko.srt');};
     $('#hub-vtt').onclick=()=>{$('#modal').close();Y.exportAction('subtitles-ko.vtt');};
     $('#hub-txt').onclick=()=>{$('#modal').close();Y.exportAction('narration-ko.txt');};
     $('#hub-yt').onclick=()=>{Y.copy(Y.youtubeChapters(Y.store.get()));};
     $('#hub-print').onclick=()=>{$('#modal').close();printStoryboard();};
   }
 }

 Y.exportAction=name=>{
   const p=Y.store.get();
   if(name!=='project.json'&&!p.scenes.length){Y.toast('영상 구성을 먼저 만들어 주세요.');return;}
   const run=async()=>{
     try{
       await Y.store.ready?.();
       const latest=Y.store.get()||p;
       if(Y.store.hasUnhydrated?.(latest))throw new Error('대용량 미디어를 복원하는 중입니다. 잠시 후 다시 시도해 주세요.');
       if(name==='zip'){
         Y.toast('이미지와 음악을 담은 ZIP을 준비하고 있습니다.');
         Y.download('my-video.zip',await Y.package(Y.clone(latest)));
       }else{
         const data=Y.exportFiles(latest)[name];
         Y.download(name,data,name.endsWith('.json')?'application/json':name.endsWith('.html')?'text/html;charset=utf-8':'text/plain;charset=utf-8');
       }
       Y.toast('파일 다운로드를 시작했습니다.');
     }catch(error){Y.toast('내보내기 실패: '+error.message);}
   };
   if(['zip','video.html'].includes(name))qualityModal(run,name);
   else run();
 };

 Y.enterEditor=step=>{ui.step=step||1;ui.selected=null;ui.position=0;ui.tab='summary';ui.sceneTab='all';ui.pickingCallout=false;ui.pickingMask=false;ui.editingMaskIdx=-1;ui.previewCollapsed=false;ui.player?.destroy();ui.player=null;};
 Y.leaveEditor=()=>{ui.pickingCallout=false;ui.pickingMask=false;ui.editingMaskIdx=-1;Y.stopAudioPreview?.();if(Y.voiceRecorder?.isRecording())Y.voiceRecorder.stop();ui.player?.destroy();ui.player=null;window.speechSynthesis?.cancel();};

 window.addEventListener('paste',ev=>{
   if(!Y.store.get()||location.hash!=='#editor'||$('#modal')?.open)return;
   const items=Array.from(ev.clipboardData?.items||[]).filter(item=>item.type&&item.type.startsWith('image/'));
   if(!items.length)return;
   const files=items.map(item=>item.getAsFile()).filter(Boolean);
   if(!files.length)return;
   ev.preventDefault();
   const webp=$('#webp-option')?$('#webp-option').checked:true;
   Y.uploadImages(files,webp);
 });
 document.addEventListener('click',ev=>{
   const pop=$('#scene-add-popover');
   if(pop&&!pop.hidden&&!ev.target.closest('.scene-add-split')){
     pop.hidden=true;
     $('#scene-add-menu')?.setAttribute('aria-expanded','false');
   }
 });
})();
