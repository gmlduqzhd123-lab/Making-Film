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
 Y.scenesData=p=>({project:{title:p.title,duration:p.duration,ratio:p.ratio,style:p.style,url:p.url,concept:p.concept,message:p.message,bgmStyle:p.bgmStyle},scenes:p.scenes.map(s=>({...s,image:p.images.find(i=>i.id===s.imageId)?.originalName || ''}))});
})();
