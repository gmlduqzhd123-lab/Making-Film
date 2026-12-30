(() => {
 const Y=window.YVM;
 Y.recommend = category => ({체육:'Adventure',역사:'Cinematic',사회:'Cinematic',국어:'Traditional Korea',음악:'Emotional',놀이:'Retro',업무효율:'Minimal',코딩:'Game',AI:'Modern Education'})[category] || 'Modern Education';
 Y.storyPresets = [
   { id: 'standard', label: '기본 9장면 (균형 소개영상)' },
   { id: 'shorts', label: '숏폼 5장면 (30초 빠른 임팩트)' },
   { id: 'presentation', label: '연수·발표 7장면 (문제 제기 포함)' },
   { id: 'tutorial', label: '상세 튜토리얼 12장면 (5개 기능 개별)' }
 ];

 function allocateDurations(weights, total){
   const sum=weights.reduce((a,b)=>a+b,0);
   let used=0;
   return weights.map((w,i)=>{
     if(i===weights.length-1)return Math.max(1,Math.round((total-used)*10)/10);
     const d=Math.max(1,Math.round(w/sum*total*10)/10);
     used=Math.round((used+d)*10)/10;
     return d;
   });
 }

 Y.generate = p => {
   const copy=Y.catalog.copyTemplates[p.category] || Y.catalog.copyTemplates['기타'];
   const features=p.features.map(f=>f.trim()).filter(Boolean).slice(0,5), student=p.audience.includes('학생')&&!p.audience.includes('교사');
   const classroom=p.classTime?`${p.classTime}분 수업`:'수업';
   const preset=p.storyPreset || 'standard';
   const total=p.targetDuration || 60;

   let defs=[];
   if(preset==='shorts'){
     defs=[
       {type:'hook',w:5,title:'새로운 질문',caption:copy.hook,narration:copy.hook},
       {type:'service',w:6,title:p.title,caption:p.description||copy.main,narration:`${p.title}. ${p.description||copy.main}`},
       {type:'feature',w:8,title:features[0]||'핵심 기능',caption:features.slice(0,3).join(' · ')||'쉽게 시작하는 수업',narration:features.length?`${features.slice(0,3).join(', ')}까지 한 번에 경험해 보세요.`:'필요한 화면을 선택하고 바로 시작하세요.'},
       {type:'value',w:6,title:'수업에 더하는 가치',caption:student?'함께 도전하고 성장해요':'학생의 참여가 수업의 변화로',narration:student?'친구와 함께 도전하며 즐겁게 배워 보세요.':'직접 참여하는 활동으로 배움의 경험을 넓혀 보세요.'},
       {type:'cta',w:5,title:'지금 만나보세요',caption:copy.cta,narration:`${p.title}. ${copy.cta}`}
     ];
   }else if(preset==='presentation'){
     defs=[
       {type:'hook',w:5,title:'새로운 질문',caption:copy.hook,narration:copy.hook},
       {type:'problem',w:6,title:'수업의 고민',caption:`${p.subject} 수업, 어떻게 참여를 높일까요?`,narration:`${p.grade} ${p.subject} ${classroom}에서 모든 학생이 몰입하기는 쉽지 않습니다.`},
       {type:'service',w:7,title:p.title,caption:p.description||copy.main,narration:`${p.title}로 이 고민을 해결해 보세요. ${p.description||copy.main}`},
       {type:'feature',w:9,title:features[0]||'핵심 기능 1',caption:features[0]||'쉽게 시작하는 수업',narration:features[0]?`${features[0]}. 수업의 흐름에 맞게 바로 활용할 수 있습니다.`:'필요한 화면을 선택하고 바로 시작하세요.'},
       {type:'feature',w:9,title:features[1]||'핵심 기능 2',caption:features[1]||'함께 참여하는 활동',narration:features[1]?`${features[1]}. 학생들의 참여를 자연스럽게 이끌어 냅니다.`:'학생과 함께 소통하며 활동을 이어갑니다.'},
       {type:'value',w:8,title:'수업의 변화',caption:student?'함께 도전하고 성장해요':'학생의 참여가 수업의 변화로',narration:features.length>2?`또한 ${features.slice(2).join(', ')} 기능으로 ${p.usage} 수업을 더욱 풍성하게 만듭니다.`:'직접 참여하는 활동으로 배움의 경험을 넓혀 보세요.'},
       {type:'cta',w:6,title:'지금 만나보세요',caption:copy.cta,narration:`${p.title}. ${copy.cta}`}
     ];
   }else if(preset==='tutorial'){
     const featDefs=[0,1,2,3,4].map(i=>({
       type:'feature',w:7,title:features[i]||`활용 포인트 ${i+1}`,
       caption:features[i]||'간편하게 활용해요',
       narration:features[i]?`${i+1}단계, ${features[i]}. ${student?'직접 눌러 보며 도전해 보세요.':'수업 상황에 맞게 바로 활용해 보세요.'}`:'화면을 따라 차근차근 활동을 진행해 보세요.'
     }));
     defs=[
       {type:'hook',w:5,title:'새로운 질문',caption:copy.hook,narration:copy.hook},
       {type:'problem',w:5,title:'왜 필요할까요?',caption:`${p.grade} · ${p.subject} 수업의 새로운 도구`,narration:`${p.grade} ${p.subject} ${classroom}에서 바로 쓸 수 있는 직관적인 도구가 필요했습니다.`},
       {type:'service',w:6,title:p.title,caption:p.description||copy.main,narration:`${p.title}. ${p.description||copy.main}`},
       {type:'demo',w:6,title:'이렇게 시작해요',caption:student?'도전할 준비가 되었나요?':`${p.grade} · ${p.subject} · ${p.usage}`,narration:student?`${p.title}와 함께 첫 도전을 시작해 보세요.`:`${p.grade} ${p.subject} ${classroom}에서 ${p.usage} 활동으로 활용해 보세요.`},
       ...featDefs,
       {type:'value',w:6,title:'수업에 더하는 가치',caption:student?'함께 도전하고 성장해요':'학생의 참여가 수업의 변화로',narration:student?'친구와 함께 도전하며 새로운 경험을 쌓아 보세요.':'직접 참여하는 활동으로 배움의 경험을 넓혀 보세요.'},
       {type:'emotion',w:5,title:'함께 만드는 변화',caption:'좋은 수업을 더 많은 교실에',narration:'선생님이 만든 좋은 수업이 더 많은 교실에 닿도록.'},
       {type:'cta',w:5,title:'지금 만나보세요',caption:copy.cta,narration:`${p.title}. ${copy.cta}`}
     ];
     if(!student && p.login && p.login!=='직접 입력')defs[3].narration+=` 접근 방법: ${p.login}.`;
     if(!student && p.participation)defs[9].narration+=` 참여 방식: ${p.participation}.`;
   }else{
     // Default 9-scene balanced storyboard (standard)
     const titles=['새로운 질문',p.title,'이렇게 시작해요',...[0,1,2].map(i=>features[i]||'간편하게 활용해요'),'수업에 더하는 가치','함께 만드는 변화','지금 만나보세요'];
     const captions=[copy.hook,p.description || copy.main, student?'도전할 준비가 되었나요?':`${p.grade} · ${p.subject} · ${p.usage}`, ...[0,1,2].map(i=>features[i] || '쉽게 시작하는 수업'),student?'함께 도전하고 성장해요':'학생의 참여가 수업의 변화로','좋은 수업을 더 많은 교실에',copy.cta];
     const narrations=[copy.hook,`${p.title}. ${p.description || copy.main}`,student?`${p.title}와 함께 첫 도전을 시작해 보세요.`:`${p.grade} ${p.subject} ${classroom}에서 ${p.usage} 활동으로 활용해 보세요.`,...[0,1,2].map(i=>features[i]?`${features[i]}. ${student?'친구들과 직접 도전해 보세요.':'수업의 흐름에 맞게 활용해 보세요.'}`:'필요한 화면을 선택하고 활동을 시작하세요.'),features.length>3?`또한 ${features.slice(3).join(', ')}까지 함께 경험할 수 있습니다.`:student?'친구와 함께 도전하며 새로운 경험을 쌓아 보세요.':'직접 참여하는 활동으로 배움의 경험을 넓혀 보세요.','선생님이 만든 좋은 수업이 더 많은 교실에 닿도록.',`${p.title}. ${copy.cta}`];
     if(!student && p.login && p.login!=='직접 입력')narrations[2]+=` 접근 방법: ${p.login}.`;
     if(!student && p.participation)narrations[6]+=` 참여 방식: ${p.participation}.`;
     const types=['hook','service','demo','feature','feature','feature','value','emotion','cta'];
     const weights=[5,5,7,8,8,8,7,7,5];
     defs=types.map((type,i)=>({type,w:weights[i],title:titles[i],caption:captions[i],narration:narrations[i]}));
   }

   const durations=allocateDurations(defs.map(d=>d.w),total);
   p.scenes=defs.map((d,i)=>({
     id:Y.id(),type:d.type,title:d.title,caption:d.caption,narration:d.narration,duration:durations[i],
     imageId:p.images[i%p.images.length]?.id || '',
     layout:'overlay',imageFit:'contain',imagePos:'50% 50%',deviceFrame:'none',shade:65,
     animation:i%3===0?'slowZoom':i%3===1?'panLeft':'panRight',
     transition:'crossfade',textAnimation:'fade',sfx:null,voice:null,callout:null,masks:[]
   }));
   p.concept=`${p.title}의 ${p.features.filter(Boolean).slice(0,3).join(' · ')}을 중심으로, ${p.audience.join('·')}에게 전하는 ${p.mood} ${p.purpose} 영상.`;
   p.message=p.description || copy.main;p.cta=copy.cta;p.bgmStyle=Y.catalog.templates.find(t=>t.id===p.style)?.bgm || '가벼운 교육 콘텐츠 음악';
   if(!p.ratio)p.ratio='16:9';
   if(p.showEndingQr===undefined)p.showEndingQr=true;
   if(p.showProgressBar===undefined)p.showProgressBar=true;
   if(!p.fontStyle)p.fontStyle=Y.recommendFont?Y.recommendFont(p.style):'modern';
   if(!p.subtitleStyle)p.subtitleStyle={position:'bottom',size:'normal',theme:'box'};
   Y.retime(p);return p;
 };
 Y.scene = (overrides={}) => ({id:Y.id(),type:'feature',title:'새 장면',caption:'장면의 핵심 메시지를 입력하세요.',narration:'',duration:5,imageId:'',layout:'overlay',imageFit:'contain',imagePos:'50% 50%',deviceFrame:'none',shade:65,animation:'slowZoom',transition:'fade',textAnimation:'fade',sfx:null,voice:null,callout:null,masks:[],...overrides});
})();
