(() => {
 const Y=window.YVM;
 const syllables=text=>Array.from(String(text||'').replace(/[\s\p{P}\p{S}]/gu,'')).length;
 Y.estimateNarrationSec=text=>Math.round(syllables(text)/3.5*10)/10;
 Y.quality=p=>{
   const warnings=[],scenes=p.scenes;
   if(!p.title.trim())warnings.push('영상 제목이 없습니다.');
   if(!scenes.length)warnings.push('장면을 먼저 생성하세요.');
   scenes.forEach((s,i)=>{
     if(!p.images.some(img=>img.id===s.imageId))warnings.push(`Scene ${i+1}에 이미지가 없습니다.`);
     if(syllables(s.narration)/3.5>s.duration)warnings.push(`Scene ${i+1} 내레이션이 장면 시간보다 길 수 있습니다.`);
     if(s.caption.length>70)warnings.push(`Scene ${i+1} 화면 문구를 짧게 다듬어 주세요.`);
   });
   const narrationTime=Math.ceil(scenes.reduce((n,s)=>n+syllables(s.narration)/3.5,0));
   if(narrationTime>p.duration)warnings.push(`전체 내레이션 예상 ${narrationTime}초가 영상 길이를 초과합니다.`);
   if(scenes.at(-1)?.duration<1)warnings.push('마지막 CTA 시간이 1초 미만입니다.');
   if(scenes.length && scenes.at(-1).type!=='cta')warnings.push('마지막 장면에 CTA를 넣어 주세요.');
   if(p.images.some(img=>img.kind==='illustration'))warnings.push('샘플 이미지는 예시 그림입니다. 실제 웹앱 스크린샷으로 교체해 주세요.');
   const scores={
     스토리:scenes.length>=5?20:scenes.length?10:0,
     가독성:Math.max(0,20-scenes.filter(s=>s.caption.length>70 || !s.caption).length*4),
     '장면 다양성':Math.min(20,new Set(scenes.map(s=>s.imageId).filter(Boolean)).size*4),
     '영상 길이':scenes.length?Math.max(0,20-Math.ceil(Math.abs(p.duration-p.targetDuration))):0,
     CTA:scenes.at(-1)?.type==='cta'&&scenes.at(-1)?.caption?20:0
   };
   return {warnings,scores,score:Object.values(scores).reduce((a,b)=>a+b,0),narrationTime,imageCount:new Set(scenes.map(s=>s.imageId).filter(id=>p.images.some(i=>i.id===id))).size};
 };
 Y.autoFitNarrationDurations=p=>{
   let adjusted=0;
   p.scenes.forEach(s=>{
     const voiceSec=s.voice?.duration?s.voice.duration+0.5:0;
     const textSec=Y.estimateNarrationSec(s.narration);
     const needed=Math.max(voiceSec,textSec>0?textSec+0.6:0);
     if(needed>s.duration){
       s.duration=Math.min(120,Math.ceil(needed*2)/2);
       adjusted++;
     }
   });
   Y.retime(p);
   return adjusted;
 };
 Y.rebalanceToTargetDuration=p=>{
   if(!p.scenes.length)return false;
   const target=Number(p.targetDuration)||60;
   const currentTotal=p.scenes.reduce((n,s)=>n+(Number(s.duration)||5),0);
   if(!currentTotal||Math.abs(currentTotal-target)<0.05)return false;
   const ratio=target/currentTotal;
   let used=0;
   p.scenes.forEach((s,i)=>{
     if(i===p.scenes.length-1){
       s.duration=Math.max(1,Math.min(120,Math.round((target-used)*10)/10));
     }else{
       s.duration=Math.max(1,Math.min(120,Math.round(s.duration*ratio*10)/10));
       used=Math.round((used+s.duration)*10)/10;
     }
   });
   Y.retime(p);
   return true;
 };
 Y.autoAssignImages=p=>{
   if(!p.images.length||!p.scenes.length)return 0;
   let filled=0;
   p.scenes.forEach((s,i)=>{
     if(!s.imageId||!p.images.some(img=>img.id===s.imageId)){
       s.imageId=p.images[i%p.images.length].id;
       filled++;
     }
   });
   return filled;
 };
 Y.applyEffectsToAll=(p,source)=>{
   if(!source||!p.scenes.length)return 0;
   p.scenes.forEach(s=>{
     s.layout=source.layout||'overlay';
     s.imageFit=source.imageFit||'contain';
     s.imagePos=source.imagePos||'50% 50%';
     s.deviceFrame=source.deviceFrame||'none';
     s.shade=source.shade??65;
     s.animation=source.animation||'slowZoom';
     s.transition=source.transition||'crossfade';
     s.textAnimation=source.textAnimation||'fade';
   });
   return p.scenes.length;
 };
})();
