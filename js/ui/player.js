(() => {
 const Y=window.YVM;
 // This runtime is deliberately self-contained: the same function powers editor, HTML and ZIP output.
 Y.playerRuntime=function(root,project,options={}){
   const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
   const time=s=>`${String(Math.floor(s/60)).padStart(2,'0')}:${String(Math.floor(s%60)).padStart(2,'0')}`;
   const themes={Adventure:['#142e4e','#76e1c0'],Emotional:['#422e43','#ffd6be'],'Modern Education':['#162e62','#9ebeff'],Game:['#25204f','#aff46a'],Cinematic:['#131c2b','#e1be85'],'Traditional Korea':['#302d28','#ead6a2'],Retro:['#4b3432','#ffd168'],Minimal:['#eef2f8','#3867f4']};
   const speeds=[0.75,1,1.25,1.5];
   function applyTheme(){
     const theme=themes[project.style]||themes['Modern Education'];
     root.style.setProperty('--video-bg',theme[0]);
     root.style.setProperty('--video-accent',theme[1]);
     root.style.setProperty('--video-text',project.style==='Minimal'?'#1e293b':'#fff');
   }
   function applySubStyle(el){
     const st=project.subtitleStyle||{};
     el.dataset.subPos=st.position==='top'?'top':'bottom';
     el.dataset.subSize=st.size==='large'?'large':'normal';
     el.dataset.subTheme=st.theme==='outline'?'outline':'box';
   }
   root.classList.add('yvm-player');
   applyTheme();
   const ratio=project.ratio||'16:9';
   root.innerHTML=`<div class="vp-stage-wrap" data-ratio="${esc(ratio)}"><div class="vp-stage" data-ratio="${esc(ratio)}" aria-label="영상 미리보기"><div class="vp-backdrop"></div><div class="vp-previous"></div><div class="vp-shot"><div class="vp-image"></div><div class="vp-shade"></div><div class="vp-copy"><div class="vp-kicker"></div><div class="vp-caption"></div><div class="vp-title"></div></div><div class="vp-callout" hidden><span class="vp-callout-label"></span></div><div class="vp-qr-card" hidden><img alt="웹앱 접속 QR 코드"><span>스캔해서 바로 열기</span></div></div><div class="vp-subtitle"></div><div class="vp-brand">${esc(project.title || '나의 웹앱')}</div><div class="vp-scene-no"></div><div class="vp-empty">화면 자료를 넣고<br>영상 구성을 만들어 보세요.</div></div></div><div class="vp-controls"><button class="vp-play" aria-label="재생">▶</button><button class="vp-reset" aria-label="처음으로">↺</button><button class="vp-back" aria-label="10초 뒤로">−10</button><button class="vp-forward" aria-label="10초 앞으로">+10</button><span class="vp-time">00:00 / ${time(project.duration)}</span><button class="vp-speed" aria-label="재생 속도">1x</button><button class="vp-loop" aria-label="현재 장면 반복" aria-pressed="false">🔁</button><button class="vp-mute" aria-label="음소거" aria-pressed="false">♪</button><button class="vp-subtoggle" aria-label="자막 표시 전환" aria-pressed="true">CC</button><button class="vp-full" aria-label="전체화면">⛶</button></div><input class="vp-scrub" type="range" min="0" max="${project.duration}" step="0.1" value="0" aria-label="재생 위치">`;
   const $=s=>root.querySelector(s),stageWrap=$('.vp-stage-wrap'),stage=$('.vp-stage'),shot=$('.vp-shot'),image=$('.vp-image'),copy=$('.vp-copy'),caption=$('.vp-caption'),previous=$('.vp-previous'),qrCard=$('.vp-qr-card'),qrImg=$('.vp-qr-card img'),calloutEl=$('.vp-callout'),calloutLabel=$('.vp-callout-label'),subEl=$('.vp-subtitle');
   applySubStyle(subEl);

   let bgmSrc=project.bgm?.src||'';
   let bgm=bgmSrc?new Audio(bgmSrc):null;
   if(bgm){bgm.loop=!!project.bgmLoop;bgm.preload='metadata';}
   let position=0,playing=false,muted=false,index=-1,lastStamp=0,frame=0,sfx=null,voice=null,destroyed=false,subs=true,audioNotice=false,speedIdx=1,sceneLoop=false;
   const rate=()=>speeds[speedIdx];
   function notifyAudio(){if(!audioNotice){options.onAudioError?.('브라우저가 음악 재생을 막았거나 이 형식을 지원하지 않습니다. 재생 버튼을 다시 누르거나 다른 파일을 사용하세요.');audioNotice=true;}}
   function syncBgm(){
     if(!bgm)return;
     bgm.loop=!!project.bgmLoop;
     bgm.playbackRate=rate();
     if(Number.isFinite(bgm.duration)&&bgm.duration>0){const t=bgm.loop?position%bgm.duration:Math.min(position,bgm.duration);if(Math.abs(bgm.currentTime-t)>.5)bgm.currentTime=t;}
     if(playing&&!muted)bgm.play().catch(notifyAudio);else bgm.pause();
   }
   function syncVoice(scene,local,forceStart=false){
     if(!scene?.voice?.src){if(voice){voice.pause();voice=null;}return;}
     if(forceStart||!voice||voice._src!==scene.voice.src){
       if(voice){voice.pause();voice=null;}
       voice=new Audio(scene.voice.src);
       voice._src=scene.voice.src;
       voice.preload='auto';
     }
     voice.playbackRate=rate();
     voice.muted=muted;
     voice.volume=1;
     if(playing&&!muted){
       const dur=Number.isFinite(voice.duration)&&voice.duration>0?voice.duration:(scene.voice.duration||Infinity);
       if(local>=dur){voice.pause();return;}
       if(forceStart||Math.abs((voice.currentTime||0)-local)>0.45){try{voice.currentTime=Math.max(0,local);}catch{}}
       voice.play().catch(notifyAudio);
     }else{
       voice.pause();
     }
   }
   function renderCallout(c){
     if(!c||!Number.isFinite(Number(c.w))||Number(c.w)<=0){calloutEl.hidden=true;return;}
     calloutEl.hidden=false;
     calloutEl.style.left=Math.max(0,Math.min(95,Number(c.x)||0))+'%';
     calloutEl.style.top=Math.max(0,Math.min(95,Number(c.y)||0))+'%';
     calloutEl.style.width=Math.max(5,Math.min(100,Number(c.w)||24))+'%';
     calloutEl.style.height=Math.max(5,Math.min(100,Number(c.h)||16))+'%';
     calloutLabel.textContent=c.label||'';
     calloutLabel.hidden=!String(c.label||'').trim();
   }
   function display(){
     const scenes=project.scenes;
     const next=scenes.length?Math.max(0,scenes.findIndex(s=>position<s.end)):-1;
     const actual=position>=project.duration&&scenes.length?scenes.length-1:next;
     $('.vp-empty').hidden=!!scenes.length;shot.hidden=!scenes.length;
     let voiceActive=false;
     if(actual>=0){
       const scene=scenes[actual], local=Math.max(0,position-scene.start), progress=Math.min(1,local/scene.duration);
       const layout=scene.layout||'overlay';
       const fit=scene.imageFit||'contain';
       const shade=Math.max(0,Math.min(100,scene.shade??65))/100;
       if(actual!==index){
         previous.innerHTML=actual===index+1 && index>=0 ? shot.innerHTML : '';
         previous.dataset.layout=shot.dataset.layout||'overlay';
         previous.style.opacity='0';index=actual;
         const img=layout!=='typo'?project.images.find(img=>img.id===scene.imageId):null;
         image.style.backgroundImage=img?`url(${JSON.stringify(img.src)})`:'none';
         image.style.backgroundSize=fit;
         shot.dataset.layout=layout;stage.dataset.layout=layout;
         shot.style.setProperty('--vp-shade',String(shade));
         shot.classList.toggle('has-image',!!img);stage.classList.toggle('has-image',!!img);
         const showQr=scene.type==='cta'&&project.showEndingQr!==false&&!!project.endingQrSvg;
         qrCard.hidden=!showQr;
         if(showQr&&qrImg.src!==project.endingQrSvg)qrImg.src=project.endingQrSvg;
         shot.classList.toggle('has-qr',showQr);
         renderCallout(scene.callout);
         caption.textContent=scene.caption;
         $('.vp-kicker').textContent=scene.type==='cta'?'지금 시작해 보세요':project.style+' / '+scene.title;
         $('.vp-title').textContent=scene.type==='cta'?(project.url||project.title):project.title;
         $('.vp-scene-no').textContent=`${String(actual+1).padStart(2,'0')} / ${String(scenes.length).padStart(2,'0')}`;
         if(sfx){sfx.pause();sfx=null;}
         if(scene.sfx?.src&&playing&&!muted&&local<0.35){sfx=new Audio(scene.sfx.src);sfx.volume=Math.max(0.25,(project.bgmVolume??35)/100);sfx.play().catch(notifyAudio);}
         syncVoice(scene,local,true);
       }
       if(scene.voice?.src&&playing&&!muted){
         const vDur=(voice&&Number.isFinite(voice.duration)&&voice.duration>0)?voice.duration:(scene.voice.duration||scene.duration);
         if(local<vDur)voiceActive=true;
       }
       let transform='none',opacity=1,filter='none';
       const ease=playing?Math.min(1,local/.7):1;
       switch(scene.animation){
         case 'slowZoom':transform=`scale(${1+progress*.12})`;break;
         case 'zoomOut':transform=`scale(${1.12-progress*.12})`;break;
         case 'panLeft':transform=`scale(1.12) translateX(${4-progress*8}%)`;break;
         case 'panRight':transform=`scale(1.12) translateX(${-4+progress*8}%)`;break;
         case 'slideUp':transform=`translateY(${(1-ease)*18}%)`;opacity=ease;break;
         case 'slideDown':transform=`translateY(${-(1-ease)*18}%)`;opacity=ease;break;
         case 'parallax':transform=`scale(1.1) translate(${(progress-.5)*5}%,${(progress-.5)*-3}%)`;break;
         case 'float':transform=`scale(1.04) translateY(${Math.sin(local)*1.2}%)`;break;
         case 'pulse':transform=`scale(${1.025+Math.sin(local*2)*.025})`;break;
         case 'blurIn':filter=`blur(${(1-ease)*10}px)`;opacity=ease;break;
         case 'fade':case 'crossfade':opacity=ease;break;
       }
       image.style.transform=transform;image.style.opacity=opacity;image.style.filter=filter;
       const transition=playing?Math.min(1,local/.65):1;
       shot.style.opacity=scene.transition==='cut'?1:transition;
       shot.style.transform=scene.transition==='slide'?`translateX(${(1-transition)*10}%)`:'none';
       previous.style.opacity=scene.transition==='crossfade'?1-transition:0;
       let textOpacity=1,textTransform='none',clip='none';
       switch(scene.textAnimation){
         case 'typewriter':caption.textContent=playing?scene.caption.slice(0,Math.ceil(local*18)):scene.caption;break;
         case 'slide':textTransform=`translateY(${(1-ease)*30}px)`;textOpacity=ease;break;
         case 'scale':textTransform=`scale(${.9+ease*.1})`;textOpacity=ease;break;
         case 'wordReveal':{const words=scene.caption.split(' ');caption.textContent=playing?words.slice(0,Math.ceil(local*3)).join(' '):scene.caption;break;}
         case 'lineReveal':clip=`inset(0 ${100-ease*100}% 0 0)`;break;
         default:textOpacity=ease;
       }
       if(scene.animation==='textReveal')clip=`inset(0 ${100-ease*100}% 0 0)`;
       copy.style.opacity=textOpacity;copy.style.transform=textTransform;copy.style.clipPath=clip;
       subEl.textContent=scene.narration;
       subEl.hidden=!subs || !scene.narration;
     }else{subEl.hidden=true;}
     if(bgm){
       const fadeIn=Math.max(.01,Number(project.bgmFadeIn)||0),fadeOut=Math.max(.01,Number(project.bgmFadeOut)||0);
       const baseVol=Math.min(1,position/fadeIn,(project.duration-position)/fadeOut)*((project.bgmVolume??35)/100);
       const duck=voiceActive?0.32:1;
       bgm.volume=muted?0:Math.max(0,Math.min(1,baseVol*duck));
     }
     $('.vp-time').textContent=`${time(position)} / ${time(project.duration)}`;$('.vp-scrub').value=position;
     $('.vp-play').textContent=playing?'Ⅱ':'▶';$('.vp-play').setAttribute('aria-label',playing?'일시정지':'재생');
     options.onTick?.(position,index,playing);
   }
   function loop(stamp){
     if(!playing||destroyed)return;
     const activeScene=index>=0?project.scenes[index]:null;
     if(lastStamp)position=Math.min(project.duration,position+(stamp-lastStamp)/1000*rate());
     lastStamp=stamp;
     if(sceneLoop&&activeScene&&position>=activeScene.end-0.02){
       position=activeScene.start;index=-1;
     }
     display();
     if(position>=project.duration&&!sceneLoop){pause();options.onEnd?.();}
     else frame=requestAnimationFrame(loop);
   }
   function play(){
     if(!project.scenes.length)return;
     if(position>=project.duration)position=0;
     playing=true;lastStamp=performance.now();syncBgm();
     if(index>=0){
       const s=project.scenes[index], local=Math.max(0,position-s.start);
       if(s.sfx?.src&&!muted&&local<0.25){sfx?.pause();sfx=new Audio(s.sfx.src);sfx.volume=Math.max(0.25,(project.bgmVolume??35)/100);sfx.play().catch(notifyAudio);}
       syncVoice(s,local,true);
     }
     display();cancelAnimationFrame(frame);frame=requestAnimationFrame(loop);
   }
   function pause(){playing=false;cancelAnimationFrame(frame);bgm?.pause();sfx?.pause();voice?.pause();display();}
   function seek(t){position=Math.max(0,Math.min(project.duration,t));lastStamp=0;index=-1;syncBgm();display();}
   $('.vp-play').onclick=()=>playing?pause():play();
   $('.vp-reset').onclick=()=>{pause();seek(0);};
   $('.vp-back').onclick=()=>seek(position-10);
   $('.vp-forward').onclick=()=>seek(position+10);
   $('.vp-scrub').oninput=e=>seek(Number(e.target.value));
   $('.vp-speed').onclick=()=>{speedIdx=(speedIdx+1)%speeds.length;$('.vp-speed').textContent=rate()+'x';syncBgm();if(voice)voice.playbackRate=rate();};
   $('.vp-loop').onclick=()=>{sceneLoop=!sceneLoop;$('.vp-loop').setAttribute('aria-pressed',String(sceneLoop));$('.vp-loop').classList.toggle('active',sceneLoop);};
   $('.vp-mute').onclick=()=>{
     muted=!muted;
     $('.vp-mute').textContent=muted?'♫ ×':'♪';
     $('.vp-mute').setAttribute('aria-label',muted?'음소거 해제':'음소거');
     $('.vp-mute').setAttribute('aria-pressed',String(muted));
     if(sfx)sfx.muted=muted;
     if(voice)voice.muted=muted;
     syncBgm();
     if(!muted&&playing&&index>=0&&project.scenes[index]){
       const s=project.scenes[index];
       syncVoice(s,Math.max(0,position-s.start),true);
     }
     display();
   };
   $('.vp-subtoggle').onclick=()=>{subs=!subs;$('.vp-subtoggle').setAttribute('aria-pressed',String(subs));display();};
   $('.vp-full').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else root.requestFullscreen?.().catch(()=>options.onAudioError?.('이 환경에서는 전체화면을 지원하지 않습니다.'));};
   const visibility=()=>{if(document.hidden&&playing)pause();};document.addEventListener('visibilitychange',visibility);
   display();if(options.autoplay){play();}
   return {
     play,pause,seek,toggle:()=>playing?pause():play(),position:()=>position,isPlaying:()=>playing,
     update(next){
       project=next;applyTheme();applySubStyle(subEl);
       const nextBgmSrc=project.bgm?.src||'';
       if(nextBgmSrc!==bgmSrc){
         bgm?.pause();
         if(bgm){bgm.removeAttribute('src');bgm.load();}
         bgmSrc=nextBgmSrc;
         bgm=bgmSrc?new Audio(bgmSrc):null;
         if(bgm){bgm.loop=!!project.bgmLoop;bgm.preload='metadata';}
       }else if(bgm){bgm.loop=!!project.bgmLoop;}
       const r=project.ratio||'16:9';stageWrap.dataset.ratio=r;stage.dataset.ratio=r;
       position=Math.min(position,project.duration);index=-1;
       $('.vp-scrub').max=project.duration;$('.vp-brand').textContent=project.title||'나의 웹앱';
       syncBgm();
       display();
     },
     destroy(){destroyed=true;playing=false;cancelAnimationFrame(frame);bgm?.pause();sfx?.pause();voice?.pause();if(bgm){bgm.removeAttribute('src');bgm.load();}if(voice){voice.removeAttribute('src');voice.load();}document.removeEventListener('visibilitychange',visibility);root.innerHTML='';}
   };
 };
 Y.playerCSS=`.yvm-player{--video-bg:#162e62;--video-accent:#9ebeff;--video-text:#fff;background:var(--paper,#fff);border-radius:12px;overflow:hidden;font-family:Arial,'Malgun Gothic',sans-serif}.vp-stage-wrap{display:flex;justify-content:center;background:#0b1326;border-radius:10px;overflow:hidden}.vp-stage{position:relative;width:100%;aspect-ratio:16/9;overflow:hidden;background:var(--video-bg);color:var(--video-text);container-type:inline-size;border-radius:10px}.vp-stage[data-ratio="9:16"]{aspect-ratio:9/16;max-width:310px}.vp-stage[data-ratio="1:1"]{aspect-ratio:1/1;max-width:460px}.vp-stage.picking-callout{cursor:crosshair}.vp-backdrop{position:absolute;inset:0;background:radial-gradient(circle at 85% 10%,var(--video-accent),transparent 55%);opacity:.23}.vp-backdrop:after{content:'';position:absolute;border:4cqw solid var(--video-accent);opacity:.2;border-radius:50%;width:40cqw;height:40cqw;right:-15cqw;bottom:-15cqw}.vp-shot,.vp-previous{position:absolute;inset:0;--vp-shade:.65}.vp-image{position:absolute;inset:0;background-size:contain;background-position:center;background-repeat:no-repeat;will-change:transform}.vp-shade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(11,25,61,calc(var(--vp-shade)*1.15)) 0%,rgba(11,25,61,calc(var(--vp-shade)*.65)) 65%,rgba(11,25,61,calc(var(--vp-shade)*.2)))}.vp-shot:not(.has-image) .vp-shade{background:none}.vp-copy{position:absolute;left:7%;right:7%;top:24%}.vp-shot.has-qr .vp-copy{right:34%}.vp-shot[data-layout="split"].has-image .vp-shade{display:none}.vp-shot[data-layout="split"].has-image .vp-image{left:48%;right:5%;top:15%;bottom:17%;border-radius:1.8cqw;box-shadow:0 12px 32px rgba(0,0,0,.35);background-color:rgba(15,23,42,.24)}.vp-shot[data-layout="split"].has-image .vp-copy{left:6%;right:54%;top:22%}.vp-stage[data-ratio="9:16"] .vp-shot[data-layout="split"].has-image .vp-copy{left:7%;right:7%;top:13%}.vp-stage[data-ratio="9:16"] .vp-shot[data-layout="split"].has-image .vp-image{left:7%;right:7%;top:44%;bottom:16%}.vp-shot[data-layout="focus"].has-image .vp-shade{background:linear-gradient(180deg,transparent 42%,rgba(11,25,61,calc(var(--vp-shade)*1.05)) 100%)}.vp-shot[data-layout="focus"].has-image .vp-copy{top:auto;bottom:18%;left:6%;right:6%}.vp-shot[data-layout="focus"].has-image .vp-caption{font-size:clamp(16px,3.6cqw,44px)}.vp-callout{position:absolute;border:3px solid #ffb84d;border-radius:10px;background:rgba(255,184,77,.14);box-shadow:0 0 0 2px rgba(15,23,42,.55),0 0 22px rgba(255,184,77,.45);z-index:4;pointer-events:none;animation:vpPulse 1.8s ease-in-out infinite}.vp-callout-label{position:absolute;left:0;bottom:calc(100% + 6px);background:#ffb84d;color:#0f172a;font-weight:800;font-size:clamp(11px,1.7cqw,17px);padding:.35cqw 1cqw;border-radius:999px;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,.35)}@keyframes vpPulse{0%,100%{box-shadow:0 0 0 2px rgba(15,23,42,.55),0 0 14px rgba(255,184,77,.35)}50%{box-shadow:0 0 0 3px rgba(15,23,42,.55),0 0 26px rgba(255,184,77,.75)}}.vp-qr-card{position:absolute;right:5%;top:22%;width:22cqw;max-width:195px;background:#fff;color:#0f172a;padding:1.2cqw;border-radius:1.6cqw;text-align:center;box-shadow:0 12px 32px rgba(0,0,0,.35);z-index:3}.vp-qr-card img{width:100%;display:block;image-rendering:pixelated}.vp-qr-card span{display:block;font-size:clamp(10px,1.4cqw,13px);font-weight:700;margin-top:.6cqw}.vp-shot[data-layout="split"].has-qr .vp-copy{right:54%}.vp-shot[data-layout="split"].has-qr .vp-qr-card{top:auto;bottom:16%;right:4%;width:16cqw;max-width:140px;padding:1cqw}.vp-stage[data-ratio="9:16"] .vp-shot.has-qr .vp-copy{right:7%}.vp-stage[data-ratio="9:16"] .vp-qr-card{top:auto;bottom:17%;right:6%;width:25cqw;max-width:130px}.vp-kicker{color:var(--video-accent);font-size:1.7cqw;letter-spacing:.12em;margin-bottom:2cqw}.vp-caption{font-weight:800;font-size:5.4cqw;line-height:1.4;letter-spacing:-.04em;white-space:pre-wrap;overflow-wrap:anywhere;max-width:90%;text-shadow:0 1px 8px #0002;text-wrap:balance;word-break:keep-all}.vp-shot[data-layout="split"].has-image .vp-caption{font-size:clamp(16px,4cqw,48px);max-width:100%}.vp-title{font-size:1.8cqw;margin-top:2cqw;opacity:.85;overflow-wrap:anywhere}.vp-brand{position:absolute;left:7%;top:6%;font-size:1.5cqw;font-weight:700}.vp-scene-no{position:absolute;right:5%;top:6%;font-size:1.5cqw;letter-spacing:.1em;opacity:.75}.vp-subtitle{position:absolute;bottom:5%;left:7%;right:7%;padding:1cqw 1.6cqw;background:#0a122bcc;color:#fff;border-radius:6px;font-size:clamp(14px,2cqw,24px);text-align:center;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere;z-index:5}.vp-subtitle[data-sub-pos="top"]{bottom:auto;top:13%}.vp-subtitle[data-sub-size="large"]{font-size:clamp(17px,2.7cqw,34px);font-weight:700;padding:1.2cqw 2cqw}.vp-subtitle[data-sub-theme="outline"]{background:transparent;text-shadow:0 2px 6px rgba(0,0,0,.95),0 0 10px rgba(0,0,0,.85),1px 1px 0 #000,-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000}.vp-empty{position:absolute;inset:0;display:grid;place-content:center;text-align:center;font-size:3cqw;color:var(--video-text);opacity:.8;line-height:1.8}.vp-controls{display:flex;align-items:center;gap:5px;padding:12px 0 4px;color:var(--ink,#1e293b);flex-wrap:wrap}.vp-controls button{border:0;background:var(--surface-subtle,#f0f4fa);padding:7px 9px;border-radius:7px;color:var(--ink,#1e293b);font:600 13px Arial;cursor:pointer;min-height:32px}.vp-controls button:hover{background:var(--soft-strong,#dbe5ff)}.vp-controls button.active{background:var(--primary,#3867f4);color:#fff}.vp-controls .vp-play{background:var(--primary,#3867f4);color:#fff;width:36px}.vp-time{font-size:13px;flex:1;min-width:86px;text-align:center;font-variant-numeric:tabular-nums}.vp-scrub{width:100%;accent-color:var(--primary,#3867f4);display:block;margin:7px 0 0}.yvm-player:fullscreen{border-radius:0;background:#111;display:flex;flex-direction:column;justify-content:center;padding:20px}.yvm-player:fullscreen .vp-stage-wrap{background:transparent;max-height:85vh}.yvm-player:fullscreen .vp-stage{max-height:85vh;width:auto;max-width:100%}.yvm-player:fullscreen .vp-stage[data-ratio="16:9"]{width:100%}.yvm-player:fullscreen .vp-time{color:#fff}.vp-controls button:focus-visible{outline:3px solid #23b5a9}.yvm-player [hidden]{display:none!important}.vp-stage.has-image:not([data-layout="split"]){color:#fff}.vp-stage.has-image:not([data-layout="split"]) .vp-kicker{color:#c7e9ed}.vp-kicker,.vp-title,.vp-brand,.vp-scene-no{font-size:clamp(13px,1.8cqw,19px)}.vp-caption{font-size:clamp(18px,5.2cqw,68px)}@media(max-width:600px){.vp-controls{gap:3px}.vp-controls button{padding:7px 6px;font-size:12px}.vp-time{font-size:11px}}`;
 const style=document.createElement('style');style.textContent=Y.playerCSS;document.head.append(style);
})();
