(() => {
 const Y=window.YVM,$=s=>document.querySelector(s),e=Y.esc;
 let inEditor=false, inIntro=false, searchQuery='', sortBy='updated', sampleFilter='all', previewModalPlayer=null;
 const STYLE_COLORS={Adventure:'#23b5a9',Emotional:'#a66c87','Modern Education':'#3867f4',Game:'#7959d4',Cinematic:'#b68d4d','Traditional Korea':'#b46b46',Retro:'#d98542',Minimal:'#64748b'};
 const SAMPLE_GROUPS={
   all:()=>true,
   edu:p=>['Traditional Korea','Cinematic','Modern Education'].includes(p.style),
   play:p=>['Adventure','Game','Retro'].includes(p.style),
   mood:p=>['Emotional','Cinematic'].includes(p.style)
 };

 function syncThemeColor(){
   const mode=document.documentElement.dataset.theme==='dark'?'dark':'light';
   const color=inIntro?'#0d1426':(mode==='dark'?'#0b1220':'#3867f4');
   document.querySelector('meta[name="theme-color"]')?.setAttribute('content',color);
 }
 function applyTheme(theme){
   const mode=theme==='dark'?'dark':'light';
   document.documentElement.dataset.theme=mode;
   syncThemeColor();
   const btn=$('#theme-toggle');
   if(btn){
     btn.innerHTML=Y.icon(mode==='dark'?'sun':'moon',15);
     btn.setAttribute('aria-label',mode==='dark'?'밝은 테마로 전환':'다크모드로 전환');
     btn.setAttribute('aria-pressed',String(mode==='dark'));
   }
   try{localStorage.setItem('yeopssam-theme',mode);}catch{}
 }
 function isSkipIntro(){try{return localStorage.getItem('yeopssam-skip-intro')==='1';}catch{return false;}}
 function setSkipIntro(skip){try{if(skip)localStorage.setItem('yeopssam-skip-intro','1');else localStorage.removeItem('yeopssam-skip-intro');}catch{}}
 function shouldShowIntro(){
   if(location.hash==='#intro')return true;
   if(location.hash&&location.hash!=='#')return false;
   return !isSkipIntro();
 }
 let savedTheme='dark';
 try{savedTheme=localStorage.getItem('yeopssam-theme')||'dark';}catch{}
 applyTheme(savedTheme);
 if($('#theme-toggle'))$('#theme-toggle').onclick=()=>applyTheme(document.documentElement.dataset.theme==='dark'?'light':'dark');

 function sampleCard(p){
   const thumb=p.images?.[0]?.src||'';
   return `<article class="sample-card"><div class="cover" style="--sample-color:${e(p.color)}"><small>예시 화면 포함</small><span class="cover-label">${e(p.title)}</span>${thumb?`<div class="cover-mini" aria-hidden="true"><div class="cover-mini-bar"><i></i><i></i><i></i></div><img src="${e(thumb)}" alt="" loading="lazy"></div>`:''}</div><div class="card-body"><h3>${e(p.title)}</h3><p class="hint">${e(p.description)}</p><div class="actions"><span class="badge">60초 · ${e(p.style)}</span><div class="actions" style="gap:5px"><button type="button" class="quiet small" data-sample-preview="${e(p.slug)}" aria-label="${e(p.title)} 미리보기">${Y.icon('play',13)} 미리보기</button><button class="small" data-sample="${e(p.slug)}">샘플 열기 ↗</button></div></div></div></article>`;
 }

 function projectCard(p){
   const rawThumb=p.images?.[0]?.src||'';
   const thumb=rawThumb&&!rawThumb.startsWith('idb://')?rawThumb:'';
   const color=STYLE_COLORS[p.style]||'#3867f4';
   const ratio=p.ratio||'16:9';
   const imgCount=(p.images||[]).length;
   const voiceCount=(p.scenes||[]).filter(s=>s.voice?.src).length;
   return `<article class="project-card">
     <div class="project-cover ${thumb?'has-thumb':''}" style="--sample-color:${e(color)}">
       ${thumb?`<img src="${e(thumb)}" alt="" loading="lazy">`:''}
       <div class="cover-badges">
         <span class="badge dark-pill">${e(p.style)}</span>
         <span class="badge dark-pill">${e(ratio)}</span>
         ${voiceCount?`<span class="badge dark-pill">음성 ${voiceCount}</span>`:''}
         ${p.prd?'<span class="badge dark-pill">PRD 초안</span>':''}
       </div>
       ${thumb?'':`<div class="cover-title">${e(p.title||'이름 없는 프로젝트')}</div>`}
     </div>
     <div class="card-body">
       <h3 style="margin:0 0 6px">${e(p.title||'이름 없는 프로젝트')}</h3>
       <p class="hint num">${p.duration}초 · ${p.scenes.length}개 장면 · 이미지 ${imgCount}장${p.updatedAt?` · ${e(new Date(p.updatedAt).toLocaleDateString('ko-KR'))}`:''}</p>
       <div class="actions">
         <button class="primary small" data-open="${e(p.id)}">수정</button>
         <button class="small" data-duplicate="${e(p.id)}">복제</button>
         <button class="small" data-project-export="${e(p.id)}">JSON</button>
         <button class="quiet small danger" data-delete="${e(p.id)}">삭제</button>
       </div>
     </div>
   </article>`;
 }

 function filteredProjects(all){
   const q=searchQuery.trim().toLowerCase();
   const list=q?all.filter(p=>(p.title||'').toLowerCase().includes(q)||(p.description||'').toLowerCase().includes(q)||(p.style||'').toLowerCase().includes(q)):all.slice();
   if(sortBy==='title')list.sort((a,b)=>(a.title||'').localeCompare(b.title||'','ko'));
   else list.sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')));
   return list;
 }

 function openSamplePreview(slug){
   const sample=Y.clone(slug?Y.catalog.samples.find(s=>s.slug===slug):Y.catalog.samples[0]);
   if(!sample)return;
   Y.modal(`${sample.title} · 샘플 미리보기`,'<div id="hero-demo-player"></div><div class="actions" style="margin-top:14px;justify-content:flex-end"><button id="hero-open-editor" class="primary">이 샘플로 바로 편집하기 ↗</button></div>');
   previewModalPlayer?.destroy();
   previewModalPlayer=Y.playerRuntime($('#hero-demo-player'),Y.preparePlayable(sample),{autoplay:true,onAudioError:Y.toast});
   $('#hero-open-editor').onclick=()=>{
     $('#modal').close();
     Y.store.save();
     const p=Y.clone(sample);p.id=Y.id();delete p.updatedAt;
     Y.store.open(p);Y.enterEditor(5);navigateEditor();
   };
   $('#modal').addEventListener('close',()=>{previewModalPlayer?.destroy();previewModalPlayer=null;},{once:true});
 }

 function bindProjectActions(){
   document.querySelectorAll('[data-open]').forEach(b=>b.onclick=async()=>{await Y.store.ready?.();const target=Y.store.all().find(p=>p.id===b.dataset.open);if(!target)return;Y.store.open(target);Y.enterEditor(5);navigateEditor();});
   document.querySelectorAll('[data-duplicate]').forEach(b=>b.onclick=async()=>{await Y.store.ready?.();Y.store.duplicate(b.dataset.duplicate);home();});
   document.querySelectorAll('[data-project-export]').forEach(b=>b.onclick=async()=>{await Y.store.ready?.();const target=Y.store.all().find(p=>p.id===b.dataset.projectExport);if(!target)return;if(Y.store.hasUnhydrated?.(target)){Y.toast('대용량 미디어를 복원하는 중입니다. 잠시 후 다시 시도하세요.');return;}Y.download('project.json',JSON.stringify(target,null,2),'application/json');});
   document.querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>{const p=Y.store.all().find(p=>p.id===b.dataset.delete);Y.modal('프로젝트 삭제',`<p>이 브라우저에서 “${e(p.title)}” 프로젝트를 삭제합니다.</p><button id="delete-confirm" class="danger">프로젝트 삭제</button>`);$('#delete-confirm').onclick=()=>{Y.store.remove(p.id);$('#modal').close();home();};});
 }

 function bindSampleActions(){
   document.querySelectorAll('[data-sample]').forEach(b=>b.onclick=()=>{Y.store.save();const p=Y.clone(Y.catalog.samples.find(p=>p.slug===b.dataset.sample));p.id=Y.id();delete p.updatedAt;Y.store.open(p);Y.enterEditor(5);navigateEditor();});
   document.querySelectorAll('[data-sample-preview]').forEach(b=>b.onclick=()=>openSamplePreview(b.dataset.samplePreview));
 }

 function renderIntro(){
  if(inEditor)Y.store.save();
  Y.leaveEditor();
  inEditor=false;
  inIntro=true;
  document.body.classList.add('intro-active');
  syncThemeColor();
  const skipChecked=isSkipIntro();
  $('#app').innerHTML=`<section class="cinema-intro" id="cinema-intro" aria-label="엽쌤스쿨 영상제작기 시작 표지">
    <div class="intro-bar">
      <div class="intro-brand">
        <img src="assets/icons/logo.svg" alt="" width="34" height="34">
        <span class="intro-brand-text">엽쌤스쿨 <b>영상제작기</b></span>
      </div>
      <span class="intro-premiere-pill">${Y.icon('star',11)} PREMIERE STUDIO</span>
    </div>
    <div class="intro-stage">
      <div class="intro-mascot-wrap">
        <svg viewBox="0 0 380 185" class="intro-mascot-svg" role="img" aria-label="릴이 돌아가는 귀여운 미니 영사기 마스코트와 황금빛 빔">
          <defs>
            <linearGradient id="introBeamGrad" x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stop-color="#FFE08A" stop-opacity="0.64"/>
              <stop offset="100%" stop-color="#FFE08A" stop-opacity="0"/>
            </linearGradient>
          </defs>
          <polygon class="intro-beam" points="196,104 364,28 364,174" fill="url(#introBeamGrad)"/>
          <g class="intro-float">
            <rect x="252" y="64" width="38" height="28" rx="8" fill="rgba(255,255,255,0.14)" stroke="rgba(255,224,138,0.58)" stroke-width="1.4"/>
            <polygon points="267,72 278,78 267,84" fill="#FFE08A"/>
          </g>
          <g class="intro-float-rev">
            <circle cx="316" cy="112" r="15" fill="rgba(255,143,163,0.22)" stroke="rgba(255,143,163,0.72)" stroke-width="1.4"/>
            <path d="M315 117v-9.5l6.5-1.5v7.5" fill="none" stroke="#FFB3C1" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
            <circle cx="312.8" cy="117.2" r="2.3" fill="#FFB3C1"/>
            <circle cx="319.3" cy="114.2" r="2.1" fill="#FFB3C1"/>
          </g>
          <g class="intro-sparkle">
            <path d="M294 46 L296.5 52 L302.5 54.5 L296.5 57 L294 63 L291.5 57 L285.5 54.5 L291.5 52 Z" fill="#FFE08A"/>
          </g>
          <g class="intro-sparkle intro-sparkle-delay">
            <path d="M242 126 L244 131 L249 133 L244 135 L242 140 L240 135 L235 133 L240 131 Z" fill="#5CE1E6"/>
          </g>
          <g class="intro-float">
            <ellipse cx="132" cy="168" rx="54" ry="8" fill="#060A15" opacity="0.45"/>
            <g class="intro-reel">
              <circle cx="100" cy="60" r="24" fill="#2A3B66" stroke="#FFE08A" stroke-width="3"/>
              <circle cx="100" cy="60" r="6" fill="#FFE08A"/>
              <circle cx="100" cy="45" r="4" fill="#131C33"/>
              <circle cx="100" cy="75" r="4" fill="#131C33"/>
              <circle cx="85" cy="60" r="4" fill="#131C33"/>
              <circle cx="115" cy="60" r="4" fill="#131C33"/>
            </g>
            <g class="intro-reel intro-reel-fast">
              <circle cx="154" cy="64" r="20" fill="#2A3B66" stroke="#5CE1E6" stroke-width="3"/>
              <circle cx="154" cy="64" r="5" fill="#5CE1E6"/>
              <circle cx="154" cy="52" r="3.5" fill="#131C33"/>
              <circle cx="154" cy="76" r="3.5" fill="#131C33"/>
              <circle cx="142" cy="64" r="3.5" fill="#131C33"/>
              <circle cx="166" cy="64" r="3.5" fill="#131C33"/>
            </g>
            <path d="M178 96 L202 86 L202 122 L178 112 Z" fill="#FFE08A"/>
            <rect x="198" y="84" width="7" height="40" rx="3.5" fill="#FFF4CC"/>
            <rect x="76" y="76" width="106" height="74" rx="22" fill="#F8FAFC"/>
            <rect x="82" y="82" width="94" height="62" rx="17" fill="#EEF3FF"/>
            <g class="intro-blink">
              <circle cx="112" cy="110" r="5.8" fill="#16213E"/>
              <circle cx="114" cy="108" r="2" fill="#FFFFFF"/>
              <circle cx="146" cy="110" r="5.8" fill="#16213E"/>
              <circle cx="148" cy="108" r="2" fill="#FFFFFF"/>
            </g>
            <ellipse cx="100" cy="119" rx="6" ry="3.4" fill="#FF8FA3" opacity="0.65"/>
            <ellipse cx="158" cy="119" rx="6" ry="3.4" fill="#FF8FA3" opacity="0.65"/>
            <path d="M122 119 Q129 126 136 119" fill="none" stroke="#16213E" stroke-width="2.8" stroke-linecap="round"/>
            <path d="M104 150 L96 164 M154 150 L162 164 M129 150 L129 164" stroke="#FFE08A" stroke-width="4.5" stroke-linecap="round"/>
          </g>
        </svg>
      </div>
      <div class="intro-eyebrow">NOW SHOWING · YOUR CLASSROOM</div>
      <h1 class="intro-title">교실 속 작은 웹앱,<br><span class="intro-gradient">오늘의 주인공</span>이 되다.</h1>
      <p class="intro-lead">복잡한 편집 프로그램은 내려놓으세요. 스크린샷과 설명만 넣으면<br class="intro-br"> BGM·목소리·자막이 어우러진 60초 소개영상이 눈앞에서 상영됩니다.</p>
      <div class="intro-cta-row">
        <button type="button" id="enter-studio" class="cinema-ticket-btn">${Y.icon('ticket',18)}<span>스튜디오 입장하기</span><span class="ticket-tag">FREE</span></button>
        <button type="button" id="intro-prd" class="intro-glass-btn">${Y.icon('sparkle',15)}<span>PRD로 바로 시작</span></button>
      </div>
      <div class="intro-micro">
        <button type="button" id="intro-samples" class="intro-link-btn">샘플 6편 먼저 감상하기</button>
        <span class="intro-dot" aria-hidden="true">•</span>
        <label class="intro-skip-label"><input type="checkbox" id="intro-skip"${skipChecked?' checked':''}><span>다음부터 표지 건너뛰기</span></label>
      </div>
    </div>
    <div class="intro-foot">
      <span><i></i>서버 · 가입 · API Key 없음</span>
      <span><i></i>MP4 · WebM · HTML · ZIP 저장</span>
      <span><i></i>이 기기에서 100% 안전 처리</span>
    </div>
  </section>`;
  $('#enter-studio').onclick=()=>enterStudio('home');
  $('#intro-prd').onclick=()=>enterStudio('home',()=>Y.openPRDImport());
  $('#intro-samples').onclick=()=>enterStudio('samples');
  $('#intro-skip').onchange=ev=>setSkipIntro(ev.target.checked);
  window.scrollTo(0,0);
 }

 function enterStudio(targetHash,after){
  inIntro=false;
  document.body.classList.remove('intro-active');
  syncThemeColor();
  const hash=targetHash||'home';
  try{history.replaceState(null,'','#'+hash);}catch{location.hash=hash;}
  home(true);
  if(hash==='samples')$('#samples')?.scrollIntoView({behavior:'smooth'});
  else window.scrollTo(0,0);
  if(typeof after==='function')after();
 }

 function home(reveal){
  if(inEditor)Y.store.save();Y.leaveEditor();inEditor=false;
  if(inIntro){inIntro=false;document.body.classList.remove('intro-active');syncThemeColor();}
  const projects=Y.store.all();
  const visible=filteredProjects(projects);
  const visibleSamples=Y.catalog.samples.filter(SAMPLE_GROUPS[sampleFilter]||SAMPLE_GROUPS.all);
  const usage=Y.store.usage();
  const usageClass=usage.percent>=85?'danger':usage.percent>=65?'warn':'';
  const storageText=usage.idbBytes?`${(usage.bytes/1048576).toFixed(1)}MB · 대용량 ${(usage.idbBytes/1048576).toFixed(1)}MB`:`${(usage.bytes/1048576).toFixed(1)}MB / 5MB`;
  const miniProjector=`<svg viewBox="0 0 150 92" class="empty-mascot intro-float" aria-hidden="true"><defs><linearGradient id="empBeam" x1="0%" y1="50%" x2="100%" y2="50%"><stop offset="0%" stop-color="#FFE08A" stop-opacity="0.48"/><stop offset="100%" stop-color="#FFE08A" stop-opacity="0"/></linearGradient></defs><polygon points="88,52 146,20 146,84" fill="url(#empBeam)"/><ellipse cx="56" cy="83" rx="28" ry="4.5" fill="#060A15" opacity="0.34"/><g class="intro-reel"><circle cx="40" cy="28" r="12" fill="#253560" stroke="#FFE08A" stroke-width="2.2"/><circle cx="40" cy="28" r="3" fill="#FFE08A"/><circle cx="40" cy="20.5" r="2" fill="#0D1426"/><circle cx="40" cy="35.5" r="2" fill="#0D1426"/><circle cx="32.5" cy="28" r="2" fill="#0D1426"/><circle cx="47.5" cy="28" r="2" fill="#0D1426"/></g><g class="intro-reel intro-reel-fast"><circle cx="67" cy="30" r="10" fill="#253560" stroke="#5CE1E6" stroke-width="2.2"/><circle cx="67" cy="30" r="2.5" fill="#5CE1E6"/><circle cx="67" cy="24" r="1.8" fill="#0D1426"/><circle cx="67" cy="36" r="1.8" fill="#0D1426"/><circle cx="61" cy="30" r="1.8" fill="#0D1426"/><circle cx="73" cy="30" r="1.8" fill="#0D1426"/></g><path d="M79 48 L91 42 L91 62 L79 56 Z" fill="#FFE08A"/><rect x="89" y="41" width="4" height="22" rx="2" fill="#FFF3C4"/><rect x="28" y="36" width="53" height="38" rx="12" fill="#F8FAFC" stroke="#E3D6B8" stroke-width="1"/><rect x="31" y="39" width="47" height="32" rx="9.5" fill="#EEF3FF"/><g class="intro-blink"><circle cx="46" cy="54" r="3.1" fill="#16213E"/><circle cx="47" cy="53" r="1.1" fill="#fff"/><circle cx="63" cy="54" r="3.1" fill="#16213E"/><circle cx="64" cy="53" r="1.1" fill="#fff"/></g><ellipse cx="39.5" cy="59" rx="3.2" ry="1.8" fill="#FF8FA3" opacity="0.7"/><ellipse cx="69.5" cy="59" rx="3.2" ry="1.8" fill="#FF8FA3" opacity="0.7"/><path d="M51 59 Q54.5 63 58 59" fill="none" stroke="#16213E" stroke-width="1.8" stroke-linecap="round"/><path d="M43 74 L39 81 M66 74 L70 81 M54.5 74 L54.5 81" stroke="#F5C26B" stroke-width="2.5" stroke-linecap="round"/><path d="M122 33 L123.5 37 L127.5 38.5 L123.5 40 L122 44 L120.5 40 L116.5 38.5 L120.5 37 Z" fill="#FFE08A"/></svg>`;
  $('#app').innerHTML=`<div class="home${reveal?' home-reveal':''}" id="home-drop-zone"><div id="home-drop-cue" class="home-drop-cue" hidden><span>${Y.icon('upload',22)}</span><strong>project.json 또는 전체 백업 파일을 놓아 바로 불러오세요</strong></div><section class="hero"><div><div class="eyebrow">${Y.icon('star',11)} PREMIERE EDITORIAL · FOR TEACHERS</div><h1>웹앱 하나,<br><em>영상 한 편.</em></h1><p>좋은 웹앱을 만들었다면, 이제 보여줄 차례입니다.<br>스크린샷과 설명만 넣으면 시사회처럼 빛나는 60초 소개영상이 완성됩니다.</p><div class="actions"><button id="new-project" class="primary large ticket-notch">${Y.icon('ticket',16)} 내 웹앱 영상 만들기</button><button id="import-project" class="large">프로젝트 불러오기</button></div><span class="hero-note">무료로, 가입 없이. 내 화면과 이야기만 준비하세요.</span></div><div class="hero-art"><button type="button" class="mock-player" id="hero-preview-btn" aria-label="대표 샘플 영상 미리보기"><span class="mock-sprocket top" aria-hidden="true"></span><span class="tiny">${Y.icon('star',10)} NOW SHOWING · YOUR CLASSROOM</span><strong>교사가 만든 좋은 수업,<br>더 많은 교실에 닿도록.</strong><span class="play-row"><span class="play-circle" aria-hidden="true">${Y.icon('play',18)}</span><span class="play-hint">클릭해서 60초 샘플 상영 보기</span></span><span class="mock-sprocket bottom" aria-hidden="true"></span></button><div class="floating-tag">60초, 우리 수업의 가능성</div></div></section><div class="steps-strip"><span><b>01</b>웹앱 정보 입력</span><i class="step-dash" aria-hidden="true"></i><span><b>02</b>화면과 특징 선택</span><i class="step-dash" aria-hidden="true"></i><span><b>03</b>60초 영상 구성</span><i class="step-dash" aria-hidden="true"></i><span><b>04</b>녹음·동영상 저장</span></div><section id="projects"><div class="section-head"><div><h2>내 프로젝트</h2><p class="hint">이 브라우저에 저장한 상영작 · JSON 파일을 끌어다 놓아 바로 불러올 수 있어요</p></div><div class="actions"><span class="storage-pill ${usageClass}"><span class="mini-bar"><i style="width:${usage.percent}%"></i></span>${storageText}</span><span class="hint num">${projects.length}개 프로젝트</span>${projects.length?`<button type="button" id="backup-all-projects" class="small">${Y.icon('download',13)} 전체 백업</button>`:''}<button type="button" id="restore-all-projects" class="small quiet">${Y.icon('upload',13)} 백업 복원</button></div></div>${projects.length>=2?`<div class="dashboard-tools"><input type="search" id="project-search" value="${e(searchQuery)}" placeholder="프로젝트 이름·스타일 검색…" aria-label="프로젝트 검색"><select id="project-sort" aria-label="프로젝트 정렬"><option value="updated" ${sortBy==='updated'?'selected':''}>최근 수정순</option><option value="title" ${sortBy==='title'?'selected':''}>이름순</option></select></div>`:''}<div id="project-list-wrap">${visible.length?`<div class="card-grid">${visible.map(projectCard).join('')}</div>`:(projects.length?'<div class="empty">검색어와 일치하는 프로젝트가 없습니다.</div>':`<div class="empty empty-cinema">${miniProjector}<div class="empty-cinema-body"><div class="empty-cinema-title">아직 상영 중인 작품이 없어요 — 첫 이야기를 올려 볼까요?</div><p>대표 샘플을 열어 30초 만에 체험하거나, PRD 문서로 콘티를 자동 완성해 보세요.</p><div class="actions"><button type="button" class="small primary" id="empty-sample-start">▶ 대표 샘플로 바로 시작</button><button type="button" class="small" id="empty-prd-start">✦ PRD 문서로 시작</button></div></div></div>`)}</div></section><section id="samples"><div class="section-head"><div><h2>이런 영상은 어떨까요?</h2><p class="hint">6개의 샘플을 미리 보거나 열고, 내 웹앱에 맞게 바꿔 보세요.</p></div><div class="filter-chips" role="group" aria-label="샘플 스타일 필터">${[['all','전체 6개'],['edu','수업·교과'],['play','놀이·활동'],['mood','감성·시네마']].map(([k,lbl])=>`<button type="button" class="filter-chip ${sampleFilter===k?'active':''}" data-sample-filter="${k}" aria-pressed="${sampleFilter===k}">${lbl}</button>`).join('')}</div></div><div id="sample-grid" class="card-grid">${visibleSamples.map(sampleCard).join('')}</div></section></div>`;
  $('#new-project').insertAdjacentHTML('afterend',`<button id="prd-new" class="large">${Y.icon('sparkle',15)} PRD로 영상 만들기</button>`);
  $('#prd-new').onclick=Y.openPRDImport;
  $('#new-project').onclick=newProject;
  if($('#empty-sample-start'))$('#empty-sample-start').onclick=()=>{const p=Y.clone(Y.catalog.samples[0]);p.id=Y.id();delete p.updatedAt;Y.store.open(p);Y.enterEditor(5);navigateEditor();};
  if($('#empty-prd-start'))$('#empty-prd-start').onclick=Y.openPRDImport;
  $('#import-project').onclick=()=>$('#project-file').click();
  if($('#backup-all-projects'))$('#backup-all-projects').onclick=async()=>{
    await Y.store.ready?.();
    const list=Y.store.all();
    if(!list.length){Y.toast('백업할 프로젝트가 없습니다.');return;}
    if(list.some(p=>Y.store.hasUnhydrated?.(p))){Y.toast('대용량 미디어를 복원하는 중입니다. 잠시 후 다시 시도하세요.');return;}
    const today=new Date().toISOString().slice(0,10);
    Y.download(`making-film-backup-${today}.json`,JSON.stringify({version:1,kind:'yeopssam-backup',exportedAt:new Date().toISOString(),projects:list},null,2),'application/json');
    Y.toast(`${list.length}개 프로젝트 전체 백업 다운로드를 시작했습니다.`);
  };
  if($('#restore-all-projects'))$('#restore-all-projects').onclick=()=>$('#backup-file').click();
  if($('#hero-preview-btn'))$('#hero-preview-btn').onclick=()=>openSamplePreview();
  if($('#project-search'))$('#project-search').oninput=ev=>{
    searchQuery=ev.target.value;
    const list=filteredProjects(Y.store.all());
    $('#project-list-wrap').innerHTML=list.length?`<div class="card-grid">${list.map(projectCard).join('')}</div>`:'<div class="empty">검색어와 일치하는 프로젝트가 없습니다.</div>';
    bindProjectActions();
  };
  if($('#project-sort'))$('#project-sort').onchange=ev=>{sortBy=ev.target.value;home();};
  document.querySelectorAll('[data-sample-filter]').forEach(btn=>btn.onclick=()=>{
    sampleFilter=btn.dataset.sampleFilter;
    const filtered=Y.catalog.samples.filter(SAMPLE_GROUPS[sampleFilter]||SAMPLE_GROUPS.all);
    document.querySelectorAll('[data-sample-filter]').forEach(b=>{const a=b.dataset.sampleFilter===sampleFilter;b.classList.toggle('active',a);b.setAttribute('aria-pressed',String(a));});
    $('#sample-grid').innerHTML=filtered.map(sampleCard).join('');
    bindSampleActions();
  });
  const dropZone=$('#home-drop-zone'), dropCue=$('#home-drop-cue');
  if(dropZone){
    let dragDepth=0;
    dropZone.ondragenter=ev=>{
      if(!Array.from(ev.dataTransfer?.types||[]).includes('Files'))return;
      ev.preventDefault();dragDepth++;if(dropCue)dropCue.hidden=false;
    };
    dropZone.ondragover=ev=>{if(Array.from(ev.dataTransfer?.types||[]).includes('Files'))ev.preventDefault();};
    dropZone.ondragleave=()=>{dragDepth=Math.max(0,dragDepth-1);if(!dragDepth&&dropCue)dropCue.hidden=true;};
    dropZone.ondrop=async ev=>{
      ev.preventDefault();dragDepth=0;if(dropCue)dropCue.hidden=true;
      const file=Array.from(ev.dataTransfer?.files||[]).find(f=>/\.json$/i.test(f.name)||f.type==='application/json');
      if(!file){Y.toast('project.json 또는 전체 백업(.json) 파일을 놓아 주세요.');return;}
      await importJsonAuto(file);
    };
  }
  bindSampleActions();
  bindProjectActions();
  if(location.hash==='#samples')$('#samples').scrollIntoView({behavior:'smooth'});
 }

 async function importJsonAuto(file){
   try{
     if(file.size>120*1024*1024)throw new Error('JSON 파일은 120MB 이하로 불러올 수 있습니다.');
     const parsed=JSON.parse(await file.text());
     if(parsed?.kind==='yeopssam-backup'||Array.isArray(parsed)||Array.isArray(parsed?.projects)){
       const rawList=Array.isArray(parsed)?parsed:parsed.projects;
       if(!rawList||!rawList.length)throw new Error('복원할 프로젝트가 없는 백업 파일입니다.');
       const valid=rawList.slice(0,50).map(item=>Y.validateProject(item));
       const count=Y.store.importMany(valid);
       Y.toast(`${count}개 프로젝트를 복원했습니다.`);
       if(!inEditor)home();
       return;
     }
     const project=Y.validateProject(parsed);
     Y.store.save();Y.store.open(project);Y.enterEditor(project.scenes.length?5:1);navigateEditor();
     Y.toast('이미지와 장면을 포함한 프로젝트를 불러왔습니다.');
   }catch(error){Y.toast('불러오기 실패: '+(error.message||'JSON 파일을 읽을 수 없습니다.'));}
 }

 function navigateEditor(){if(location.hash==='#editor')route();else location.hash='editor';}
 Y.openPRDProject=project=>{const current=Y.store.get();if(current&&(current.title||current.scenes.length||current.images.length))Y.store.save();Y.store.open(project);Y.enterEditor(5);navigateEditor();Y.store.save();};
 function newProject(){Y.store.save();Y.store.open(Y.store.fresh());Y.enterEditor(1);navigateEditor();}
 function route(){
  if(location.hash==='#editor'&&Y.store.get()){
    if(inIntro){inIntro=false;document.body.classList.remove('intro-active');syncThemeColor();}
    inEditor=true;Y.renderEditor();window.scrollTo(0,0);
  }else if(shouldShowIntro()){
    renderIntro();
  }else{
    home();
  }
 }
 Y.store.subscribe(()=>{if(inEditor)Y.renderEditor();else if(!inIntro&&location.hash!=='#editor')home();});
 window.addEventListener('hashchange',route);
 document.querySelectorAll('a[href="#home"]').forEach(a=>a.addEventListener('click',ev=>{if(!inEditor&&!inIntro)return;ev.preventDefault();try{history.pushState(null,'','#home');}catch{location.hash='home';}route();}));
 document.querySelectorAll('a[href="#intro"]').forEach(a=>a.addEventListener('click',ev=>{ev.preventDefault();try{history.pushState(null,'','#intro');}catch{location.hash='intro';}route();}));
 $('#project-file').onchange=async ev=>{const file=ev.target.files[0];ev.target.value='';if(!file)return;try{const project=await Y.importProject(file);Y.store.save();Y.store.open(project);Y.enterEditor(project.scenes.length?5:1);navigateEditor();Y.toast('이미지와 장면을 포함한 프로젝트를 불러왔습니다.');}catch(error){Y.toast(error.message);}};
 if($('#backup-file'))$('#backup-file').onchange=async ev=>{
   const file=ev.target.files[0];ev.target.value='';if(!file)return;
   try{
     if(file.size>120*1024*1024)throw new Error('백업 파일은 120MB 이하로 불러올 수 있습니다.');
     const parsed=JSON.parse(await file.text());
     const rawList=Array.isArray(parsed)?parsed:(Array.isArray(parsed?.projects)?parsed.projects:(parsed?.version===1&&Array.isArray(parsed.scenes)?[parsed]:null));
     if(!rawList||!rawList.length)throw new Error('지원하는 전체 백업 또는 project.json 파일이 아닙니다.');
     const valid=rawList.slice(0,50).map(item=>Y.validateProject(item));
     const count=Y.store.importMany(valid);
     Y.toast(`${count}개 프로젝트를 복원했습니다.`);
     if(!inEditor)home();
   }catch(error){Y.toast('백업 복원 실패: '+(error.message||'파일을 읽을 수 없습니다.'));}
 };
 $('#help').onclick=()=>Y.modal('처음 만드는 소개영상',`<div class="onboard-steps"><div><b>1</b><span>웹앱 이름과 핵심 기능을 입력하거나 PRD 문서를 바로 붙여 넣으세요.</span></div><div><b>2</b><span><span class="desktop-only">스크린샷을 올리거나 Ctrl+V로 붙여 넣고,</span><span class="touch-only">사진첩에서 스크린샷을 선택하고,</span> 5종 글꼴·디바이스 목업·비율을 고르세요.</span></div><div><b>3</b><span>목소리 녹음과 내장 BGM·효과음을 더한 뒤 MP4/WebM 동영상·표지 PNG·HTML·ZIP으로 저장하세요.</span></div></div><p class="hint"><span class="desktop-only">Space/K 재생 · J/L ±5초 · ←/→ 장면 이동 · Ctrl+V 스크린샷 붙여넣기 · Ctrl+S 저장 · Ctrl+Z 되돌리기 · Ctrl+D 복제 · Delete 삭제<br>입력창에서는 글자 편집 단축키가 우선합니다.</span><span class="touch-only">모바일에서는 화면 아래 <b>설정 · 타임라인 · 장면 편집</b> 탭으로 한 손 편집이 가능하며, 상단 미리보기는 필요할 때 접어 둘 수 있어요.</span></p><div class="actions" style="margin-top:14px"><button id="help-sample" class="small">▶ 샘플 바로 체험</button><button id="help-prd" class="small">✦ PRD로 시작</button><button id="help-new" class="primary" style="flex:1">30초 만에 직접 만들기</button></div>`);
 document.querySelector('#modal').addEventListener('click',ev=>{
   if(ev.target.id==='help-new'){document.querySelector('#modal').close();newProject();}
   else if(ev.target.id==='help-prd'){document.querySelector('#modal').close();Y.openPRDImport();}
   else if(ev.target.id==='help-sample'){document.querySelector('#modal').close();openSamplePreview();}
 });
 Y.openShortcutsModal=()=>Y.modal('키보드 단축키',`
   <p class="hint">입력창에 커서가 있을 때는 글자 편집 키가 우선 동작합니다.</p>
   <div class="kbd-grid">
     <div class="kbd-group">
       <h3>재생 &amp; 탐색</h3>
       <div class="kbd-row"><span>재생 / 일시정지</span><span class="kbd-keys"><kbd>Space</kbd><kbd>K</kbd></span></div>
       <div class="kbd-row"><span>5초 뒤로 / 앞으로</span><span class="kbd-keys"><kbd>J</kbd><kbd>L</kbd></span></div>
       <div class="kbd-row"><span>이전 / 다음 장면</span><span class="kbd-keys"><kbd>←</kbd><kbd>→</kbd></span></div>
       <div class="kbd-row"><span>단축키 보기</span><span class="kbd-keys"><kbd>?</kbd></span></div>
     </div>
     <div class="kbd-group">
       <h3>편집 &amp; 저장</h3>
       <div class="kbd-row"><span>스크린샷 바로 붙여넣기</span><span class="kbd-keys"><kbd>Ctrl</kbd><kbd>V</kbd></span></div>
       <div class="kbd-row"><span>프로젝트 저장</span><span class="kbd-keys"><kbd>Ctrl</kbd><kbd>S</kbd></span></div>
       <div class="kbd-row"><span>되돌리기 / 다시 실행</span><span class="kbd-keys"><kbd>Ctrl</kbd><kbd>Z</kbd></span></div>
       <div class="kbd-row"><span>선택 장면 복제 / 삭제</span><span class="kbd-keys"><kbd>Ctrl</kbd><kbd>D</kbd><kbd>Del</kbd></span></div>
     </div>
   </div>
 `);
 window.addEventListener('keydown',ev=>{
  if(!inEditor||$('#modal').open)return;
  const editing=/INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)||ev.target.isContentEditable,ctrl=ev.ctrlKey||ev.metaKey;
  if(ctrl&&ev.key.toLowerCase()==='s'){ev.preventDefault();Y.store.save();Y.toast(Y.store.warning()||'프로젝트를 저장했습니다.');return;}
  if(editing)return;
  const key=ev.key.toLowerCase();
  if(ev.key==='?'&&!ctrl&&!ev.altKey){ev.preventDefault();Y.openShortcutsModal();}
  else if(ctrl&&key==='z'){ev.preventDefault();ev.shiftKey?Y.store.redo():Y.store.undo();}
  else if(ctrl&&key==='d'){ev.preventDefault();Y.duplicateScene();}
  else if(ev.key==='Delete'){ev.preventDefault();Y.deleteScene();}
  else if(ev.code==='Space'&&ev.target.tagName!=='BUTTON'){ev.preventDefault();Y.player?.toggle();}
  else if(!ctrl&&!ev.altKey&&key==='k'){ev.preventDefault();Y.player?.toggle();}
  else if(!ctrl&&!ev.altKey&&key==='j'){ev.preventDefault();if(Y.player)Y.player.seek(Y.player.position()-5);}
  else if(!ctrl&&!ev.altKey&&key==='l'){ev.preventDefault();if(Y.player)Y.player.seek(Y.player.position()+5);}
  else if(!ctrl&&!ev.altKey&&!ev.target.closest('[role="tablist"]')&&(ev.key==='ArrowLeft'||ev.key==='ArrowRight')){ev.preventDefault();Y.stepScene?.(ev.key==='ArrowLeft'?-1:1);}
 });
 route();
 if('speechSynthesis' in window)speechSynthesis.getVoices();
})();
