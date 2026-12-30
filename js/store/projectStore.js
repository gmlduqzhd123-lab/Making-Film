(() => {
  const Y=window.YVM, STORAGE_KEY='yeopssam-projects-v1', PRESET_KEY='yeopssam-style-preset-v1', HISTORY_LIMIT=40, AUTOSAVE_MS=1000, STORAGE_LIMIT_BYTES=5*1024*1024, IDB_OFFLOAD_BYTES=3.4*1024*1024;
  let current=null, saved=[], undo=[], redo=[], timer, listeners=[], warning='', lastGroup='', lastEdit=0, usingIdb=false, dirty=false;
  try {
    const data=JSON.parse(localStorage.getItem(STORAGE_KEY)||'[]');
    if(Array.isArray(data)) saved=data.filter(p=>p&&typeof p.id==='string'&&typeof p.title==='string'&&typeof p.style==='string'&&Array.isArray(p.scenes)&&Array.isArray(p.images)&&Array.isArray(p.features));
  } catch { warning='저장 공간을 읽을 수 없습니다. JSON 다운로드로 프로젝트를 보관하세요.'; }

  function loadStylePreset(){
    try {
      const raw=JSON.parse(localStorage.getItem(PRESET_KEY)||'null');
      return raw&&typeof raw==='object'?raw:null;
    } catch { return null; }
  }

  function normalizeProject(p){
    if(!p)return p;
    if(!p.ratio)p.ratio='16:9';
    if(p.showEndingQr===undefined)p.showEndingQr=true;
    if(p.showProgressBar===undefined)p.showProgressBar=true;
    if(!p.storyPreset)p.storyPreset='standard';
    if(!p.fontStyle)p.fontStyle='modern';
    if(typeof p.watermark!=='string')p.watermark='';
    if(typeof p.logoSrc!=='string')p.logoSrc='';
    if(!p.subtitleStyle||typeof p.subtitleStyle!=='object')p.subtitleStyle={position:'bottom',size:'normal',theme:'box'};
    if(!Number.isFinite(Number(p.sfxVolume)))p.sfxVolume=65;
    if(!Number.isFinite(Number(p.voiceVolume)))p.voiceVolume=100;
    if(!p.customColors||typeof p.customColors!=='object')p.customColors={enabled:false,bg:'#162e62',accent:'#9ebeff'};
    (p.scenes||[]).forEach(s=>{if(!Array.isArray(s.masks))s.masks=[];});
    return p;
  }

  function status(text){ const el=document.querySelector('#save-status'); if(el) el.textContent=text; }
  function byteSize(str){ return new Blob([str||'']).size; }
  const notify=()=>listeners.forEach(fn=>fn());

  function saveIndexAndMedia(){
    const fullJson=JSON.stringify(saved);
    const shouldOffload=fullJson.length>IDB_OFFLOAD_BYTES && !!Y.dehydrateProjects && !!Y.mediaDB;
    if(!shouldOffload){
      try {
        localStorage.setItem(STORAGE_KEY,fullJson);
        usingIdb=false;
        dirty=false;
        status('✓ 저장됨');
        warning='';
        return true;
      } catch {
        // Fall through to IndexedDB offload attempt below
      }
    }
    if(Y.dehydrateProjects && Y.mediaDB){
      const {slim,blobs,activeIds}=Y.dehydrateProjects(saved);
      try {
        localStorage.setItem(STORAGE_KEY,JSON.stringify(slim));
        usingIdb=blobs.length>0;
        dirty=false;
        status(usingIdb?'✓ 대용량 저장됨 (IndexedDB)':'✓ 저장됨');
        warning='';
        Y.mediaDB.putMany(blobs).then(()=>Y.mediaDB.prune(activeIds));
        return true;
      } catch {
        Y.mediaDB.putMany(blobs).catch(()=>{});
      }
    }
    dirty=false;
    status('⚠ JSON 저장 필요');
    warning='브라우저 저장 용량을 초과했거나 저장이 차단되어 있습니다. 이미지·음악이 포함된 project.json을 다운로드하세요.';
    Y.toast(warning);
    return false;
  }

  function persist(){
    if(!current)return;
    clearTimeout(timer);
    current.updatedAt=new Date().toISOString();
    const index=saved.findIndex(p=>p.id===current.id);
    if(index>=0)saved[index]=Y.clone(current); else saved.unshift(Y.clone(current));
    saveIndexAndMedia();
  }

  const readyPromise=(Y.mediaDB && Y.hydrateProject)
    ? Y.mediaDB.getAll().then(blobMap=>{
        if(!blobMap.size)return false;
        let changed=false;
        saved.forEach(p=>{if(Y.hydrateProject(p,blobMap))changed=true;});
        if(current&&Y.hydrateProject(current,blobMap))changed=true;
        if(changed){usingIdb=true;notify();}
        return changed;
      }).catch(()=>false)
    : Promise.resolve(false);

  const hasIdbRef=p=>{
    if(!p)return false;
    const isIdb=s=>typeof s==='string'&&s.startsWith('idb://');
    if(isIdb(p.logoSrc)||isIdb(p.bgm?.src))return true;
    if((p.images||[]).some(img=>isIdb(img?.src)))return true;
    return (p.scenes||[]).some(s=>isIdb(s?.sfx?.src)||isIdb(s?.voice?.src));
  };

  Y.store={
    get:()=>current, all:()=>Y.clone(saved), warning:()=>warning, isDirty:()=>dirty, ready:()=>readyPromise, hasUnhydrated:hasIdbRef, subscribe:fn=>listeners.push(fn),
    open(project){clearTimeout(timer);dirty=false;current=normalizeProject(Y.clone(project));undo=[];redo=[];lastGroup='';notify();},
    change(fn, {render=true,history=true,group=''}={}){if(!current)return;const now=Date.now();if(history){if(!group||group!==lastGroup||now-lastEdit>900){undo.push(Y.clone(current));if(undo.length>HISTORY_LIMIT)undo.shift();}redo=[];lastGroup=group;lastEdit=now;}fn(current);Y.retime(current);dirty=true;status('저장 중…');clearTimeout(timer);timer=setTimeout(persist,AUTOSAVE_MS);if(render)notify();else{const undoButton=document.querySelector('#undo');if(undoButton)undoButton.disabled=!undo.length;const redoButton=document.querySelector('#redo');if(redoButton)redoButton.disabled=!redo.length;}},
    undo(){if(!undo.length)return;redo.push(Y.clone(current));current=undo.pop();lastGroup='';dirty=true;clearTimeout(timer);timer=setTimeout(persist,AUTOSAVE_MS);notify();},
    redo(){if(!redo.length)return;undo.push(Y.clone(current));current=redo.pop();lastGroup='';dirty=true;clearTimeout(timer);timer=setTimeout(persist,AUTOSAVE_MS);notify();},
    canUndo:()=>undo.length>0,canRedo:()=>redo.length>0, save:persist,
    saveDefaultPreset(){
      if(!current)return false;
      const preset={
        style:current.style,fontStyle:current.fontStyle||'modern',ratio:current.ratio||'16:9',
        storyPreset:current.storyPreset||'standard',subtitleStyle:Y.clone(current.subtitleStyle||{position:'bottom',size:'normal',theme:'box'}),
        showEndingQr:current.showEndingQr!==false,showProgressBar:current.showProgressBar!==false,
        watermark:current.watermark||'',logoSrc:current.logoSrc||'',
        customColors:Y.clone(current.customColors||{enabled:false,bg:'#162e62',accent:'#9ebeff'})
      };
      try{localStorage.setItem(PRESET_KEY,JSON.stringify(preset));return true;}catch{return false;}
    },
    clearDefaultPreset(){try{localStorage.removeItem(PRESET_KEY);}catch{}},
    hasDefaultPreset:()=>!!loadStylePreset(),
    usage(){
      let total=0;
      try { total=byteSize(localStorage.getItem(STORAGE_KEY)||'[]'); } catch { total=byteSize(JSON.stringify(saved)); }
      const idb=Y.mediaDB?.stats?.()||{bytes:0,count:0};
      const projectBytes=current?byteSize(JSON.stringify(current)):0;
      const percent=Math.min(100,Math.round(total/STORAGE_LIMIT_BYTES*100));
      return {bytes:total,idbBytes:idb.bytes,usingIdb:usingIdb||idb.bytes>0,projectBytes,limit:STORAGE_LIMIT_BYTES,percent};
    },
    async compressImages(maxEdge=1280,quality=0.72){
      if(!current||!current.images.length)return {count:0,savedBytes:0};
      const before=byteSize(JSON.stringify(current));
      const updated=[];
      for(const img of current.images){
        if(!img.src.startsWith('data:image/')||img.src.startsWith('data:image/svg+xml')){updated.push(img);continue;}
        try{
          const el=new Image();
          await new Promise((res,rej)=>{el.onload=res;el.onerror=rej;el.src=img.src;});
          const scale=Math.min(1,maxEdge/Math.max(el.width,el.height));
          const canvas=document.createElement('canvas');
          canvas.width=Math.max(1,Math.round(el.width*scale));
          canvas.height=Math.max(1,Math.round(el.height*scale));
          canvas.getContext('2d').drawImage(el,0,0,canvas.width,canvas.height);
          let nextSrc=canvas.toDataURL('image/webp',quality);
          if(!nextSrc.startsWith('data:image/webp'))nextSrc=canvas.toDataURL('image/jpeg',quality);
          updated.push(nextSrc.length<img.src.length?{...img,width:canvas.width,height:canvas.height,src:nextSrc}:img);
        }catch{updated.push(img);}
      }
      const changed=updated.filter((u,i)=>u.src!==current.images[i].src).length;
      if(changed){this.change(p=>{p.images=updated;});persist();}
      const after=byteSize(JSON.stringify(current));
      return {count:changed,savedBytes:Math.max(0,before-after)};
    },
    remove(id){
      saved=saved.filter(p=>p.id!==id);
      if(current?.id===id){clearTimeout(timer);dirty=false;current=null;}
      saveIndexAndMedia();
    },
    duplicate(id){const p=saved.find(p=>p.id===id);if(!p)return;const copy=Y.clone(p);copy.id=Y.id();copy.title+=' (복사)';this.open(copy);persist();},
    importMany(list){
      if(!Array.isArray(list)||!list.length)return 0;
      let count=0;
      const existingIds=new Set(saved.map(p=>p.id));
      for(const raw of list){
        const p=normalizeProject(Y.clone(raw));
        if(existingIds.has(p.id))p.id=Y.id();
        existingIds.add(p.id);
        p.updatedAt=p.updatedAt||new Date().toISOString();
        saved.unshift(p);
        count++;
      }
      saveIndexAndMedia();
      notify();
      return count;
    },
    fresh(){
      const preset=loadStylePreset()||{};
      return normalizeProject({version:1,id:Y.id(),title:'',url:'',description:'',category:'체육',subject:'체육',grade:'전학년',usage:'도입',login:'직접 입력',classTime:'',participation:'',features:['','',''],images:[],scenes:[],duration:60,targetDuration:60,ratio:preset.ratio||'16:9',showEndingQr:preset.showEndingQr!==false,showProgressBar:preset.showProgressBar!==false,storyPreset:preset.storyPreset||'standard',fontStyle:preset.fontStyle||'modern',watermark:preset.watermark||'',logoSrc:preset.logoSrc||'',customColors:preset.customColors?Y.clone(preset.customColors):{enabled:false,bg:'#162e62',accent:'#9ebeff'},subtitleStyle:preset.subtitleStyle?Y.clone(preset.subtitleStyle):{position:'bottom',size:'normal',theme:'box'},style:preset.style||'Adventure',mood:'밝고 신나는',purpose:'서비스 소개',audience:['교사'],bgm:null,bgmVolume:35,sfxVolume:65,voiceVolume:100,bgmLoop:true,bgmFadeIn:2,bgmFadeOut:3});
    }
  };
  window.addEventListener('pagehide',()=>{if(current&&dirty)persist();});
  window.addEventListener('beforeunload',ev=>{if(current&&dirty){persist();if(dirty){ev.preventDefault();ev.returnValue='';}}});
})();
