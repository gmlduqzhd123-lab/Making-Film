(() => {
 const Y=window.YVM,$=s=>document.querySelector(s),e=Y.esc;
 let inEditor=false, searchQuery='', sortBy='updated', sampleFilter='all', previewModalPlayer=null;
 const STYLE_COLORS={Adventure:'#23b5a9',Emotional:'#a66c87','Modern Education':'#3867f4',Game:'#7959d4',Cinematic:'#b68d4d','Traditional Korea':'#b46b46',Retro:'#d98542',Minimal:'#64748b'};
 const SAMPLE_GROUPS={
   all:()=>true,
   edu:p=>['Traditional Korea','Cinematic','Modern Education'].includes(p.style),
   play:p=>['Adventure','Game','Retro'].includes(p.style),
   mood:p=>['Emotional','Cinematic'].includes(p.style)
 };

 function applyTheme(theme){
   const mode=theme==='dark'?'dark':'light';
   document.documentElement.dataset.theme=mode;
   document.querySelector('meta[name="theme-color"]')?.setAttribute('content',mode==='dark'?'#0b1220':'#3867f4');
   const btn=$('#theme-toggle');
   if(btn){
     btn.innerHTML=Y.icon(mode==='dark'?'sun':'moon',15);
     btn.setAttribute('aria-label',mode==='dark'?'밝은 테마로 전환':'다크모드로 전환');
     btn.setAttribute('aria-pressed',String(mode==='dark'));
   }
   try{localStorage.setItem('yeopssam-theme',mode);}catch{}
 }
 let savedTheme='light';
 try{savedTheme=localStorage.getItem('yeopssam-theme')||'light';}catch{}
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

 function home(){
  if(inEditor)Y.store.save();Y.leaveEditor();inEditor=false;
  const projects=Y.store.all();
  const visible=filteredProjects(projects);
  const visibleSamples=Y.catalog.samples.filter(SAMPLE_GROUPS[sampleFilter]||SAMPLE_GROUPS.all);
  const usage=Y.store.usage();
  const usageClass=usage.percent>=85?'danger':usage.percent>=65?'warn':'';
  const storageText=usage.idbBytes?`${(usage.bytes/1048576).toFixed(1)}MB · 대용량 ${(usage.idbBytes/1048576).toFixed(1)}MB`:`${(usage.bytes/1048576).toFixed(1)}MB / 5MB`;
  $('#app').innerHTML=`<div class="home" id="home-drop-zone"><div id="home-drop-cue" class="home-drop-cue" hidden><span>${Y.icon('upload',22)}</span><strong>project.json 또는 전체 백업 파일을 놓아 바로 불러오세요</strong></div><section class="hero"><div><div class="eyebrow">FOR TEACHERS, BY TEACHERS</div><h1>웹앱 하나,<br><em>영상 한 편.</em></h1><p>좋은 웹앱을 만들었다면, 이제 보여줄 차례입니다.<br>소개영상 제작은 엽쌤스쿨 영상제작기가 도와드립니다.</p><div class="actions"><button id="new-project" class="primary large">＋ 내 웹앱 영상 만들기</button><button id="import-project" class="large">프로젝트 불러오기</button></div><span class="hero-note">무료로, 가입 없이. 내 화면과 이야기만 준비하세요.</span></div><div class="hero-art"><button type="button" class="mock-player" id="hero-preview-btn" aria-label="대표 샘플 영상 미리보기"><span class="tiny">YOUR CLASSROOM, YOUR STORY</span><strong>교사가 만든 좋은 수업,<br>더 많은 교실에 닿도록.</strong><span class="play-row"><span class="play-circle" aria-hidden="true">${Y.icon('play',18)}</span><span class="play-hint">클릭해서 샘플 영상 바로 보기</span></span></button><div class="floating-tag">60초, 우리 수업의 가능성</div></div></section><div class="steps-strip"><span><b>01</b>웹앱 정보 입력</span><span><b>02</b>화면과 특징 선택</span><span><b>03</b>60초 영상 구성</span><span><b>04</b>녹음·동영상 저장</span></div><section id="projects"><div class="section-head"><div><h2>내 프로젝트</h2><p class="hint">이 브라우저에 저장한 이야기 · JSON 파일을 끌어다 놓아 바로 불러올 수 있어요</p></div><div class="actions"><span class="storage-pill ${usageClass}"><span class="mini-bar"><i style="width:${usage.percent}%"></i></span>${storageText}</span><span class="hint num">${projects.length}개 프로젝트</span>${projects.length?`<button type="button" id="backup-all-projects" class="small">${Y.icon('download',13)} 전체 백업</button>`:''}<button type="button" id="restore-all-projects" class="small quiet">${Y.icon('upload',13)} 백업 복원</button></div></div>${projects.length>=2?`<div class="dashboard-tools"><input type="search" id="project-search" value="${e(searchQuery)}" placeholder="프로젝트 이름·스타일 검색…" aria-label="프로젝트 검색"><select id="project-sort" aria-label="프로젝트 정렬"><option value="updated" ${sortBy==='updated'?'selected':''}>최근 수정순</option><option value="title" ${sortBy==='title'?'selected':''}>이름순</option></select></div>`:''}<div id="project-list-wrap">${visible.length?`<div class="card-grid">${visible.map(projectCard).join('')}</div>`:(projects.length?'<div class="empty">검색어와 일치하는 프로젝트가 없습니다.</div>':'<div class="empty">아직 저장한 영상이 없어요. 새 영상이나 샘플로 첫 이야기를 시작해 보세요.<div class="actions"><button type="button" class="small primary" id="empty-sample-start">▶ 대표 샘플로 바로 시작</button><button type="button" class="small" id="empty-prd-start">✦ PRD 문서로 시작</button></div></div>')}</div></section><section id="samples"><div class="section-head"><div><h2>이런 영상은 어떨까요?</h2><p class="hint">6개의 샘플을 미리 보거나 열고, 내 웹앱에 맞게 바꿔 보세요.</p></div><div class="filter-chips" role="group" aria-label="샘플 스타일 필터">${[['all','전체 6개'],['edu','수업·교과'],['play','놀이·활동'],['mood','감성·시네마']].map(([k,lbl])=>`<button type="button" class="filter-chip ${sampleFilter===k?'active':''}" data-sample-filter="${k}" aria-pressed="${sampleFilter===k}">${lbl}</button>`).join('')}</div></div><div id="sample-grid" class="card-grid">${visibleSamples.map(sampleCard).join('')}</div></section></div>`;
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
 function route(){if(location.hash==='#editor'&&Y.store.get()){inEditor=true;Y.renderEditor();window.scrollTo(0,0);}else home();}
 Y.store.subscribe(()=>{if(inEditor)Y.renderEditor();else if(location.hash!=='#editor')home();});
 window.addEventListener('hashchange',route);
 document.querySelectorAll('a[href="#home"]').forEach(a=>a.addEventListener('click',ev=>{if(!inEditor)return;ev.preventDefault();try{history.pushState(null,'','#home');}catch{location.hash='home';}route();}));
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
 let seen=false;try{seen=localStorage.getItem('yeopssam-onboarded')==='1';}catch{}
 if(!seen){$('#help').click();try{localStorage.setItem('yeopssam-onboarded','1');}catch{}}
 if('speechSynthesis' in window)speechSynthesis.getVoices();
})();
