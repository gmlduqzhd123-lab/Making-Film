(() => {
 const Y=window.YVM;
 Y.narration=p=>p.scenes.map((s,i)=>`[${String(i+1).padStart(2,'0')} · ${Y.time(s.start)}–${Y.time(s.end)}] ${s.title}\n${s.narration}`).join('\n\n');
 const stamp=(seconds,sep=',')=>{const ms=Math.round(seconds*1000);return `${String(Math.floor(ms/3600000)).padStart(2,'0')}:${String(Math.floor(ms/60000)%60).padStart(2,'0')}:${String(Math.floor(ms/1000)%60).padStart(2,'0')}${sep}${String(ms%1000).padStart(3,'0')}`;};
 Y.srt=p=>p.scenes.filter(s=>s.narration.trim()).map((s,i)=>`${i+1}\n${stamp(s.start,',')} --> ${stamp(s.end,',')}\n${s.narration.replace(/\r/g,'')}\n`).join('\n');
 Y.vtt=p=>'WEBVTT\n\n'+p.scenes.filter(s=>s.narration.trim()).map((s,i)=>`${i+1}\n${stamp(s.start,'.')} --> ${stamp(s.end,'.')}\n${s.narration.replace(/\r/g,'')}\n`).join('\n');
 Y.youtubeChapters=p=>{
   const safeUrl=Y.safeURL?Y.safeURL(p.url):'';
   const lines=[];
   lines.push(`${p.title||'교육 웹앱'} 소개영상`);
   if(p.description)lines.push(p.description.trim());
   if(safeUrl)lines.push(`▶ 웹앱 바로 열기: ${safeUrl}`);
   if(p.scenes?.length){
     lines.push('');
     lines.push('📌 타임라인 챕터');
     p.scenes.forEach((s,i)=>lines.push(`${Y.time(i===0?0:s.start)} ${s.title||`장면 ${i+1}`}`));
   }
   const tags=['#교육웹앱','#수업도구',p.subject?`#${p.subject.replace(/\s+/g,'')}`:'',p.watermark?`#${p.watermark.replace(/[^\p{L}\p{N}]/gu,'')}`:''].filter(Boolean);
   lines.push('');
   lines.push([...new Set(tags)].join(' '));
   return lines.join('\n');
 };
 const parseTime=str=>{
   const parts=String(str||'').trim().replace(',','.').split(':').map(Number);
   if(parts.some(n=>!Number.isFinite(n)))return NaN;
   if(parts.length===3)return parts[0]*3600+parts[1]*60+parts[2];
   if(parts.length===2)return parts[0]*60+parts[1];
   return NaN;
 };
 Y.parseSubtitles=raw=>{
   const text=String(raw||'').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim();
   if(!text)return [];
   const blocks=text.split(/\n{2,}/);
   const cues=[];
   for(const block of blocks){
     const lines=block.split('\n').map(l=>l.trim()).filter(Boolean);
     if(!lines.length||/^WEBVTT\b/i.test(lines[0])||/^NOTE\b/i.test(lines[0])||/^STYLE\b/i.test(lines[0]))continue;
     const timeIdx=lines.findIndex(l=>l.includes('-->'));
     if(timeIdx<0)continue;
     const m=lines[timeIdx].match(/(\d{1,2}:\d{2}(?::\d{2})?[.,]\d{1,3})\s*-->\s*(\d{1,2}:\d{2}(?::\d{2})?[.,]\d{1,3})/);
     if(!m)continue;
     const start=parseTime(m[1]), end=parseTime(m[2]);
     const body=lines.slice(timeIdx+1).join('\n').replace(/<[^>]+>/g,'').trim();
     if(!body||!Number.isFinite(start)||!Number.isFinite(end))continue;
     const duration=Math.max(1,Math.min(120,Math.round(Math.max(1,end-start)*10)/10));
     cues.push({start,end,duration,text:body});
   }
   return cues;
 };
 Y.applySubtitlesToProject=(project,cues,{syncTiming=false}={})=>{
   if(!project||!Array.isArray(cues)||!cues.length)return 0;
   const limit=Math.min(100,cues.length);
   let applied=0;
   for(let i=0;i<limit;i++){
     const cue=cues[i];
     if(!project.scenes[i]&&Y.scene){
       project.scenes.push(Y.scene({title:`장면 ${i+1}`,caption:cue.text.split('\n')[0].slice(0,48),narration:cue.text,duration:cue.duration}));
     }
     const s=project.scenes[i];
     if(!s)break;
     s.narration=cue.text;
     if(syncTiming)s.duration=cue.duration;
     applied++;
   }
   Y.retime(project);
   return applied;
 };
 Y.scenesData=p=>({project:{title:p.title,duration:p.duration,ratio:p.ratio,style:p.style,url:p.url,concept:p.concept,message:p.message,bgmStyle:p.bgmStyle},scenes:p.scenes.map(s=>({...s,image:p.images.find(i=>i.id===s.imageId)?.originalName || ''}))});
})();
