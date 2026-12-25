// Combined Chemistry 03 module. No shared H2/Pure/MCQ cache, globals, table or state.
const T='combined_structured_';
const E=(tag,txt)=>{const e=document.createElement(tag); if(txt!==undefined)e.textContent=String(txt);return e};
const by=(a,b)=>a.order_index-b.order_index;
const query=async (builder)=>{const {data,error}=await builder;if(error)throw new Error(error.message);return data||[];};
const add=(parent,...nodes)=>{parent.append(...nodes);return parent};
const hashKey=(q,p)=>q.question_key+'|'+p.part_label;
const buttons=(container,label,fn)=>{const b=E('button',label);b.type='button';b.onclick=fn;container.append(b);return b};
function safeFragment(text,figure) {
  // Content is author-written, but still untrusted HTML. Allow formatting only.
  const raw=new DOMParser().parseFromString(text||'','text/html').body;
  const out=document.createDocumentFragment();
  const copy=(node,parent)=>{
    if(node.nodeType===3) {
      const tokens=node.textContent.split(/(\[\[fig:[^\]]+\]\]|\[\[lead:\([^)]+\)\]\])/g);
      for(const t of tokens) {
        const f=/^\[\[fig:([^\]]+)\]\]$/.exec(t);
        if(f) parent.append(figure(f[1]));
        else if(/^\[\[lead:/.test(t)) parent.append(E('br'),E('br'));
        else parent.append(document.createTextNode(t));
      }
    } else if(node.nodeType===1){
      const tag=node.tagName.toLowerCase();
      if(['script','style','iframe','object','embed','link','meta','img','svg'].includes(tag)) return;
      const wrap=['b','strong','em','i','u','sub','sup','br','ul','ol','li','p','span'].includes(tag)?E(tag):parent;
      if(wrap!==parent)parent.append(wrap);
      for(const child of node.childNodes)copy(child,wrap);
    }
  };
  for(const child of raw.childNodes)copy(child,out);
  return out;
}
function routeRows(qs,chosen) {
  return qs.filter(q=>!q.choice_group||(Array.isArray(chosen[q.choice_group])?chosen[q.choice_group]:[chosen[q.choice_group]]).includes(q.question_key)).sort(by);
}
function worksheetParts(qs, parts, picks) {
  // Include preceding contextual parts recursively but score only selected parts.
  const ids=new Set(picks), out=[];
  for(const q of qs) {
    const ps=parts.filter(p=>p.question_key===q.question_key).sort(by);
    const required=new Set();
    function require(label){
      if(required.has(label))return;
      const p=ps.find(x=>x.part_label===label);if(!p)throw Error('Unresolved context: '+label);
      required.add(label);for(const dep of p.context_parts||[])require(dep);
    }
    for(const p of ps)if(ids.has(hashKey(q,p)))require(p.part_label);
    if(required.size)out.push({q,ps:ps.filter(p=>required.has(p.part_label)).map(p=>({p,scored:ids.has(hashKey(q,p))}))});
  }
  return out;
}
function printPolicy(role,source){
  const staff=['admin','teacher'].includes(role);
  const studentPaper=['premium_student','tutor_olevel'].includes(role)&&source==='Prelim';
  return {staff,studentPaper,allowedQuestionPrint:staff||studentPaper,allowedKeyPrint:staff};
}
// One button per clip, on the last displayed part it covers, so a clip shared by (i) and (ii) appears once.
const validVideo=id=>/^[\w-]{11}$/.test(id||'');
function partVideos(videos,questionKey,shownLabels) {
  const out=new Map();
  for(const v of videos) {
    if(v.question_key!==questionKey||!(v.part_labels||[]).length||!validVideo(v.youtube_id))continue;
    const last=shownLabels.filter(l=>v.part_labels.includes(l)).pop();
    if(last)out.set(last,[...(out.get(last)||[]),v]);
  }
  return out;
}
export {routeRows,worksheetParts,printPolicy,partVideos};
export async function openCombinedChemistry({client,isAllowed,getRole=()=>null}) {
  if(!isAllowed())return;
  if(document.getElementById('combined-structured-dialog'))return;
  const d=E('dialog');d.id='combined-structured-dialog';d.setAttribute('aria-label','Combined Science Chemistry');
  d.dataset.printState='blocked';
  const style=E('style');style.textContent='#combined-structured-dialog{box-sizing:border-box;max-width:min(1060px,95vw);width:95vw;max-height:92vh;overflow:auto;border:1px solid #aaa;border-radius:12px;background:#fff;color:#12263b;padding:20px;font:15px/1.5 Arial,sans-serif}#combined-structured-dialog::backdrop{background:#0009}#combined-structured-dialog button,#combined-structured-dialog select{padding:8px 12px;margin:4px;border-radius:6px}#combined-structured-dialog article{border:1px solid #ccd5df;border-radius:7px;padding:12px;margin:10px 0}#combined-structured-dialog figure{margin:12px 0;text-align:center}#combined-structured-dialog img{max-width:100%;height:auto}#combined-structured-dialog .comb03-print-notice{display:none}#combined-structured-dialog .comb03-copyright{font-size:.75rem;opacity:.7;margin-top:.7rem}#combined-structured-dialog .comb03-actions{margin-top:8px}#combined-structured-dialog .comb03-watch{background:#00666f;color:#fff;border:1px solid #00666f}#combined-structured-dialog .comb03-video{position:relative;padding-top:56.25%;margin:8px 4px;border-radius:8px;overflow:hidden;background:#000}#combined-structured-dialog .comb03-video[hidden]{display:none}#combined-structured-dialog .comb03-video iframe{position:absolute;inset:0;width:100%;height:100%;border:0}#combined-structured-dialog .comb03-controls{position:sticky;top:0;background:white;border-bottom:1px solid #ddd;padding:8px;z-index:2}@media print{body>*:not(#combined-structured-dialog){display:none!important}#combined-structured-dialog{display:block!important;position:static!important;width:auto;max-width:none;max-height:none;overflow:visible;border:none;padding:0}#combined-structured-dialog .comb03-controls,#combined-structured-dialog button,#combined-structured-dialog input,#combined-structured-dialog .comb03-video{display:none!important}#combined-structured-dialog article{break-inside:avoid}#combined-structured-dialog[data-print-state="blocked"] > :not(.comb03-print-notice){display:none!important}#combined-structured-dialog[data-print-state="blocked"] > .comb03-print-notice{display:block!important}}';
  d.append(style);
  const notice=E('p','Combined Chemistry practice is view-only on screen. Use the question worksheet print button for a prelim paper.');
  notice.className='comb03-print-notice';d.append(notice);
  const control=E('div');control.className='comb03-controls';d.append(control);
  buttons(control,'Close',()=>d.close());const heading=E('h2','Combined Science Chemistry');const status=E('p','Loading papers...');const render=E('div');d.append(heading,status,render);document.body.append(d);
  const afterPrint=()=>{if(!printPolicy(getRole(),null).staff)d.dataset.printState='blocked'};
  const beforePrint=()=>{
    const role=getRole();
    if(!isAllowed()){d.dataset.printState='blocked';return;}
    if(!printPolicy(role,null).staff&&!(['premium_student','tutor_olevel'].includes(role)&&d.dataset.printState==='prelim-question'))d.dataset.printState='blocked';
  };
  window.addEventListener('beforeprint',beforePrint);
  window.addEventListener('afterprint',afterPrint);
  const boundaryTimer=setInterval(()=>{if(!isAllowed()&&d.open){d.replaceChildren();d.close();}},100);
  d.addEventListener('close',()=>{clearInterval(boundaryTimer);window.removeEventListener('beforeprint',beforePrint);window.removeEventListener('afterprint',afterPrint);d.remove()},{once:true});d.showModal();
  let revision=0;
  function still(r){return d.isConnected&&isAllowed()&&r===revision;}
  try {
    const papers=await query(client.from(T+'papers').select('id,source,source_year,school,syllabus_code,paper,component,session_label,candidate_marks,stored_marks,release_status,answer_source,source_scope_note').eq('release_status','published').eq('track','combined').eq('component','chemistry').eq('paper','03').order('source_year',{ascending:false}));
    if(!d.isConnected||!isAllowed())return d.close();
    if(!papers.length){status.textContent='No published Combined Chemistry papers available for your account yet.';return;}
    const select=E('select');select.setAttribute('aria-label','Choose paper');
    for(const paper of papers){const op=E('option',paper.source_year+' '+paper.source+' '+paper.school+' | '+paper.syllabus_code+'/'+paper.paper+' | '+paper.session_label);op.value=paper.id;select.append(op)}control.append(select);
    const load=async()=>{
      const r=++revision;d.dataset.printState='blocked';render.replaceChildren();status.textContent='Loading...';
      const paper=papers.find(p=>p.id===select.value);if(!paper)return;
      const policy=()=>printPolicy(getRole(),paper.source);
      const [qs,parts,figs,videos]=await Promise.all([
        query(client.from(T+'questions').select('paper_id,question_key,printed_label,section,choice_group,choice_count,order_index,stem,total_marks').eq('paper_id',paper.id).order('order_index')),
        query(client.from(T+'parts').select('paper_id,question_key,part_label,printed_part_label,order_index,marks,part_text,topic,answer_type,context_parts,figure_keys,grouped_labels,grouped_topics,stem_required,self_contained').eq('paper_id',paper.id).order('order_index')),
        query(client.from(T+'figures').select('question_key,figure_key,kind,caption,object_path,part_label').eq('paper_id',paper.id).eq('kind','question')),
        // Videos are an extra: if they cannot be read, the paper still opens without them.
        query(client.from(T+'videos').select('question_key,part_labels,youtube_id').eq('paper_id',paper.id)).catch(()=>[])
      ]);
      if(!still(r))return;
      d.dataset.printState=policy().staff?'staff':'blocked';
      status.textContent=paper.candidate_marks+' marks attempted | '+paper.stored_marks+' marks including alternatives | '+paper.answer_source;
      if(paper.source_scope_note)render.append(E('p',paper.source_scope_note));
      const filters=E('div');render.append(filters);const choices={};const groups=[...new Set(qs.map(q=>q.choice_group).filter(Boolean))];
      for(const group of groups){
        const offered=qs.filter(q=>q.choice_group===group).sort(by), n=offered[0].choice_count;
        if(!Number.isInteger(n)||n<1||n>=offered.length||offered.some(q=>q.choice_count!==n))throw Error('Invalid choice route');
        choices[group]=offered.slice(0,n).map(q=>q.question_key);
        const controls=Array.from({length:n},(_,i)=>{const s=E('select');s.setAttribute('aria-label',group+' choice '+(i+1));return s});
        function refreshChoices(){
          controls.forEach((s,i)=>{const current=choices[group][i];s.replaceChildren();for(const q of offered){if(q.question_key!==current&&choices[group].includes(q.question_key))continue;const o=E('option',q.printed_label);o.value=q.question_key;s.append(o)}s.value=current;
            s.onchange=()=>{choices[group][i]=s.value;refreshChoices();draw()};});
        }
        refreshChoices();filters.append(E('span','Choose '+n+' of '+offered.length+': '),...controls)
      }
      const topic=E('select');topic.setAttribute('aria-label','Filter topic');topic.append(E('option','All topics'));topic.options[0].value='';
      for(const t of [...new Set(parts.flatMap(p=>[p.topic,...Object.values(p.grouped_topics||{})]))].sort()){const o=E('option',t);o.value=t;topic.append(o)}filters.append(topic);
      const pane=E('div');render.append(pane);let drawRev=0;let selected=new Set();
      const figure=(q,key,kind,list)=>{
        const found=list.find(f=>f.question_key===q.question_key&&f.figure_key===key&&f.kind===kind);
        if(!found){const e=E('p','[Figure unavailable]');e.dataset.figureFailed='1';return e;}
        const f=E('figure');f.dataset.objectPath=found.object_path;const img=E('img');img.alt=found.caption||key;f.append(img);f.dataset.figurePending='1';
        client.storage.from('combined-structured-figures').createSignedUrl(found.object_path,60).then(({data,error})=>{
          if(!error&&data&&f.isConnected&&still(r)){img.onload=()=>delete f.dataset.figurePending;img.onerror=()=>{delete f.dataset.figurePending;f.dataset.figureFailed='1';};img.src=data.signedUrl;}
          else if(f.isConnected){delete f.dataset.figurePending;f.dataset.figureFailed='1';f.append(E('p','Figure unavailable; reload to retry.'));}
        });return f;
      };
      function content(parent,q,text,kind,list,seen=new Set()){
        parent.append(safeFragment(text,k=>{if(seen.has(k))return document.createTextNode('');seen.add(k);return figure(q,k,kind,list)}));
      }
      function partContent(parent,q,p,scored,seen){
        const mark=scored?' | '+p.marks+' marks':' | context (not scored)';
        const raw=p.part_text||'';
        const lead=/\[\[lead:(\([^)]+\))\]\]/.exec(raw);
        if(lead){
          parent.append(E('h4',lead[1]));
          content(parent,q,raw.slice(0,lead.index),'question',figs,seen);
          const leaf=(p.printed_part_label||'').startsWith(lead[1])?p.printed_part_label.slice(lead[1].length):p.printed_part_label;
          parent.append(E('h4',(leaf||'')+mark));
          content(parent,q,raw.slice(lead.index+lead[0].length),'question',figs,seen);
        }else{
          parent.append(E('h4',(p.printed_part_label||'')+mark));
          content(parent,q,raw,'question',figs,seen);
        }
        for(const k of p.figure_keys||[])if(!seen.has(k)){seen.add(k);parent.append(figure(q,k,'question',figs))}
      }
      function attribution(parent){
        if(paper.source==='TYS'){const note=E('div','\u00a9 SEAB. Reproduced for students\u2019 own practice; view only.');note.className='comb03-copyright';parent.append(note);}
      }
      const typeset=()=>{try{window.MathJax?.typesetPromise?.([pane]).catch(()=>{})}catch{}};
      async function answer(q,p,box,renderId,teacherKey=false){
        if(!still(r)||renderId!==drawRev)return;
        if(!policy().staff)d.dataset.printState='blocked';
        box.replaceChildren(E('p','Loading answer...'));
        const [a,af]=await Promise.all([
          query(client.from(T+'answers').select('mark_scheme,reviewed_mark_scheme,review_note,answer_source,answer_figure_keys,reviewed_answer_figure_keys').eq('paper_id',paper.id).eq('question_key',q.question_key).eq('part_label',p.part_label)),
          query(client.from(T+'figures').select('question_key,figure_key,kind,caption,object_path,part_label,answer_part_labels').eq('paper_id',paper.id).eq('question_key',q.question_key).eq('kind','answer'))
        ]);
        if(!still(r)||renderId!==drawRev||!box.isConnected)return;box.replaceChildren();
        if(!a.length){box.append(E('p','Answer not available.'));return;}
        const ownedFigures=af.filter(f=>f.answer_part_labels?.includes(p.part_label));const a0=a[0];const revised=a0.reviewed_mark_scheme;
        if(revised)box.append(E('strong','Reviewed solution'));
        const seen=new Set();
        content(box,q,revised||a0.mark_scheme,'answer',ownedFigures,seen);
        for(const k of ((revised&&a0.reviewed_answer_figure_keys!==null)?a0.reviewed_answer_figure_keys:a0.answer_figure_keys)||[])if(!seen.has(k)){seen.add(k);box.append(figure(q,k,'answer',ownedFigures))}
        if(a0.review_note){const note=E('p','Source review note: ');note.append(safeFragment(a0.review_note,()=>E('span','[source reference omitted]')));box.append(note)}
        if(a0.answer_source)box.append(E('p','Source: '+a0.answer_source));
        if(teacherKey&&revised){
          box.append(E('h5','Original source marking scheme (preserved for reference)'));
          const originalSeen=new Set();
          content(box,q,a0.mark_scheme,'answer',ownedFigures,originalSeen);
          for(const k of a0.answer_figure_keys||[])if(!originalSeen.has(k)&&!seen.has(k)){originalSeen.add(k);box.append(figure(q,k,'answer',ownedFigures))}
        }typeset();
      }
      // The player is created only when opened, and removed when closed or when another one opens.
      function watch(parent,label,id){
        const box=E('div');box.hidden=true;box.className='comb03-video';
        const b=buttons(parent,'\u25b6 '+label,()=>{
          const open=box.hidden;
          for(const other of pane.querySelectorAll('.comb03-video:not([hidden])'))other.closeVideo();
          if(!open)return;
          const f=E('iframe');f.src='https://www.youtube-nocookie.com/embed/'+id+'?rel=0&playsinline=1';f.title=label;
          f.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';f.allowFullscreen=true;
          box.append(f);box.hidden=false;b.textContent='Hide video';b.setAttribute('aria-expanded','true');
        });
        b.className='comb03-watch';b.setAttribute('aria-expanded','false');
        box.closeVideo=()=>{box.replaceChildren();box.hidden=true;b.textContent='\u25b6 '+label;b.setAttribute('aria-expanded','false')};
        parent.append(box);
      }
      function draw(){
        const rid=++drawRev;d.dataset.printState=policy().staff?'staff':'blocked';pane.replaceChildren();const route=routeRows(qs,choices);
        for(const q of route){
          const ps=parts.filter(p=>p.question_key===q.question_key && (!topic.value||p.topic===topic.value||Object.values(p.grouped_topics||{}).includes(topic.value))).sort(by);if(!ps.length)continue;
          const contexts=worksheetParts([q],parts,ps.map(p=>hashKey(q,p)))[0].ps;
          const a=E('article');a.append(E('h3','Q '+q.printed_label+' | '+q.total_marks+' marks'));const seen=new Set();content(a,q,q.stem,'question',figs,seen);
          const clips=partVideos(videos,q.question_key,ps.map(p=>p.part_label));
          for(const {p,scored} of contexts){
            const row=E('div');partContent(row,q,p,scored,seen);
            if(scored){
              if(policy().allowedQuestionPrint){
                const l=E('label',' Include in worksheet');const cb=E('input');cb.type='checkbox';cb.checked=selected.has(hashKey(q,p));cb.onchange=()=>cb.checked?selected.add(hashKey(q,p)):selected.delete(hashKey(q,p));l.prepend(cb);row.append(l);
              }
              const ans=E('div'),act=E('div');act.className='comb03-actions';row.append(act);buttons(act,'Show answer',()=>answer(q,p,ans,rid).catch(e=>ans.replaceChildren(E('p',e.message))));
              for(const v of clips.get(p.part_label)||[])watch(act,'Watch explanation'+(v.part_labels.length>1?': '+v.part_labels.join(', '):''),v.youtube_id);
              row.append(ans);
            }
            a.append(row)
          }attribution(a);pane.append(a)
        }typeset()
      }
      topic.onchange=draw;
      const printReady=async(key=false)=>{
        const end=Date.now()+12000;
        while(pane.querySelector('[data-figure-pending]')&&Date.now()<end)await new Promise(resolve=>setTimeout(resolve,100));
        if(pane.querySelector('[data-figure-pending],[data-figure-failed]'))throw Error('Print paused: a worksheet figure could not be loaded. Retry before printing.');
        if(!still(r))return;
        const now=policy();
        if((key&&!now.allowedKeyPrint)||(!key&&!now.allowedQuestionPrint)){d.dataset.printState='blocked';return}
        d.dataset.printState=now.staff?'staff':'prelim-question';
        window.print();
        if(!now.staff)d.dataset.printState='blocked';
      };
      async function worksheet(key){
        const now=policy();
        if(!still(r)||(key&&!now.allowedKeyPrint)||(!key&&!now.allowedQuestionPrint))return;
        d.dataset.printState='blocked';
        const rid=++drawRev;pane.replaceChildren();
        const rows=worksheetParts(routeRows(qs,choices),parts,[...selected]);
        if(!rows.length){pane.append(E('p','Select at least one visible part.'));return;}
        let marks=0;for(const item of rows)for(const entry of item.ps)if(entry.scored)marks+=entry.p.marks;
        pane.append(E('h2',(key?'Teacher marking scheme':'Student worksheet')+' | '+marks+' marks'));
        for(const {q,ps} of rows){
          const box=E('article');box.append(E('h3','Q '+q.printed_label));
          const seen=new Set();
          if(!key)content(box,q,q.stem,'question',figs,seen);
          pane.append(box);
          for(const {p,scored} of ps){
            if(key&&!scored)continue;
            const part=E('div');box.append(part);
            if(key){part.append(E('h4',(p.printed_part_label||'')+' | '+p.marks+' marks'));const keyBody=E('div');part.append(keyBody);await answer(q,p,keyBody,rid,true);}else partContent(part,q,p,scored,seen);
          }
          attribution(box);
        }typeset();await printReady(key)
      }
      if(policy().allowedQuestionPrint)buttons(filters,'Print selected student worksheet',()=>worksheet(false).catch(e=>status.textContent=e.message));
      if(policy().allowedKeyPrint)buttons(filters,'Print separate teacher key',()=>worksheet(true).catch(e=>status.textContent=e.message));
      buttons(filters,'Back to questions',draw);draw()
    };
    select.onchange=()=>load().catch(e=>status.textContent=e.message);await load();
  }catch(e){status.textContent='Could not load Combined Chemistry. '+e.message}
}

