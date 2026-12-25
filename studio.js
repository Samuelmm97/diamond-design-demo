'use strict';
// This client holds an invitation and the active thread only in memory.
// It knows no OpenAI credentials. It never accepts arbitrary endpoints, uploads or tools.
const api='https://diamond-design-demo.menagedsamuel.workers.dev/v1/';
const $=s=>document.querySelector(s);
const el=id=>document.getElementById(id);
const html=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=name=>'<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
const action=(key,label,css='',value='')=>'<button type="button" data-action="'+key+'" class="'+css+'" data-value="'+html(value)+'">'+label+'</button>';
const original='./assets/manta.jpg',plum='./assets/plum.jpg';
const prompt='An Art Nouveau manta ray brooch in rose gold with translucent teal wings, three lab diamonds and a spiral tail.';
const revision='Keep the shape and stones. Change just the enamel to deep plum.';
let pass='',session,turns=[],images=[],spec=null,briefOpen=false,reviewed=false,pending='',stale=false,alertText='',allowed=7,remainingImages=4,working=false;
let checks=new Set(),lastFocus,toastClock,progressTimer;
const current=()=>images.at(-1);
const imageSrc=pic=>pic?'data:image/jpeg;base64,'+pic.data:'';
const latestName=()=>spec?.name||spec?.piece||'Your piece';
const notify=s=>{el('live').textContent=s};
const toast=s=>{
  el('toast').textContent=s;el('toast').hidden=false;clearTimeout(toastClock);
  toastClock=setTimeout(()=>el('toast').hidden=true,3000);
};
const notices={
 invite:'That invitation didn’t match. Check the code your host shared.',
 rate:'Please wait a moment before trying again.',
 busy:'This invitation is already working on a request. Give it a moment.',
 expired:'This consultation has expired. Save the draft and start a new chat.',
 state:'The design history couldn’t be verified. Save your draft and start over.',
 ended:'This private demo has ended. Ask your host for a new invitation.',
 setup:'The private studio is currently offline. Please check with your host.',
 private:'Please remove contact details, payment information, private keys and links.',
 scope:'This studio accepts original jewelry design ideas only.',
 invalid:'I couldn’t read the request. Try a shorter jewelry description.',
 size:'Please shorten your description to 800 characters or fewer.',
 unavailable:'The studio is temporarily unavailable. Your earlier work is still here.',
 model_access:'The model is unavailable to this project. Your host can check API access.',
 provider_limit:'The model reached a usage limit. Please ask your host to check the project.',
 provider_declined:'The model couldn’t accept that request. Try describing just the piece.',
 answer:'The designer’s response couldn’t be verified. Please try a shorter description.',
 upstream:'The model didn’t finish. Your existing draft is still here.',
 thread_limit:'You’ve reached this conversation’s allowance. You can still save the brief.',
 demo_limit:'The private demo allowance has been used. You can still save the brief.',
 duplicate:'That request was already processed. No duplicate was submitted.',
 image:'The generated image didn’t come through. Your design details are still here.',
 network:'Couldn’t reach the studio. Check your connection and try again.'
};
async function request(kind,data,access=pass){
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),kind==='render'?115000:70000);
  try{
    const res=await fetch(api+kind,{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',
      headers:{'Content-Type':'application/json','Authorization':'Bearer '+access},
      body:JSON.stringify(data),signal:abort.signal});
    if(!res.headers.get('Content-Type')?.includes('application/json'))throw Error('network');
    const body=await res.json();
    if(!res.ok)throw Error(Object.hasOwn(notices,body.error)?body.error:'unavailable');
    if(!body?.state?.payload||!body.state.proof)throw Error('answer');
    return body;
  }catch(e){
    throw Error(Object.hasOwn(notices,e.message)?e.message:'network');
  }finally{clearTimeout(timer)}
}
function announceError(s){
  alertText=s;el('alert').textContent=s;el('alert').hidden=!s;
}
function showDialog(markup,css=''){
  const dialog=el('modal');
  if(!dialog.open)lastFocus=document.activeElement;
  dialog.className=css;
  dialog.innerHTML='<button type="button" data-action="close" class="close" aria-label="Close">'+icon('close')+'</button>'+markup;
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
}
function closeDialog(){
  const d=el('modal');
  if(d.open)d.close();
  d.replaceChildren();
  if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true});
}
function accessDialog(){
  showDialog('<div class="eyebrow">'+icon('lock')+' Private demo</div><h2 id="modal-title">Enter your invitation</h2>'+
    '<p>Use the code from your host. This demo uses OpenAI to create designs from your messages. Please use fictional details only.</p>'+
    '<form id="access" autocomplete="off"><label for="code">Invite code</label><input type="password" id="code" maxlength="34" spellcheck="false" autocomplete="off" autocapitalize="characters" required aria-describedby="code-status" placeholder="Enter the 24-character code">'+
    '<p id="code-status" role="alert">Never enter an API key here.</p><button id="unlock" class="primary" type="submit">Start designing '+icon('next')+'</button></form>','invite');
  el('code').focus();
}
function about(){
  showDialog('<div class="eyebrow">Private prototype</div><h2 id="modal-title">How the studio works</h2>'+
    '<p>Describe any piece in a message. GPT-6.3 Astra develops the design brief. GPT Image 2.6 Flare creates a new concept and can edit the previous image when you change a detail.</p>'+
    '<p>Your messages and generated references are processed by OpenAI through a private server. The demo keeps your chat in this tab and uses anonymous counters for its limits. Use fictional details only.</p>'+
    '<p>Each chat lasts up to one hour, with up to seven messages and four images while the invitation has capacity. Refreshing clears this tab. Save anything important first.</p>'+
    '<p>Concepts can miss details. A jeweler must verify materials, dimensions, stone count, feasibility, costs and timing. No real order or outgoing message is created.</p>'+
    action('close','Got it','primary'));
}
function inspect(src,name,note,save=false){
  showDialog('<div class="eyebrow">AI concept image</div><h2 id="modal-title">'+html(name)+'</h2><img class="single" src="'+src+'" alt="'+html(note)+'">'+
    '<p>'+html(note)+'</p>'+(save?'<a class="primary" download="jewelry-concept.jpg" href="'+src+'">'+icon('save')+' Save image</a>':''),'zoom');
}
function compare(ex=false,index=images.length-1){
  const pair=ex?[original,plum]:[imageSrc(images[index-1]),imageSrc(images[index])];
  if(!pair[0]||!pair[1])return;
  const note=ex?revision:images[index].message;
  showDialog('<div class="eyebrow">'+(ex?'Example from a real AI session':'Your design history')+'</div><h2 id="modal-title">'+(ex?'One change by text':'Compare concepts')+'</h2>'+
    '<div class="pair">'+pair.map((src,i)=>'<figure><img src="'+src+'" alt="'+(i?'Revised':'Earlier')+' jewelry concept"><figcaption>'+(ex?(i?'Plum enamel':'Teal enamel'):'Concept '+(index+i))+'</figcaption></figure>').join('')+'</div>'+
    '<blockquote>“'+html(note)+'”</blockquote><p>AI illustrations can vary. Check the details with a jeweler before requesting a quote.</p>'+
    action('close',ex?'Back to the chat':'Keep designing','primary'),'comparison');
}
function intro(){
  return '<div class="hello"><div class="bubble">Hi, I’m Lia. What piece would you love to make?</div>'+
    '<div class="bubble">Start with a story, a sketch in words, or a single detail. I’ll create a first image, then you can tell me what to change.</div></div>'+
    (turns.length||pending?'':'<div class="example"><div class="eyebrow">From a real AI session</div>'+
      '<div class="example-text"><img class="mobile-example" src="'+original+'" alt="AI concept of a teal enamel manta ray brooch"><blockquote>“'+prompt+'”</blockquote></div>'+
      action('example',icon('compare')+' See the color revision','inline')+'</div>');
}
function card(pic,i){
  return '<aside class="photo-message"><button type="button" data-action="zoom" data-value="'+i+'" class="view-photo" aria-label="Open concept '+(i+1)+'"><img src="'+imageSrc(pic)+'" alt="'+html(pic.desc)+'"><span>'+icon('expand')+'</span></button>'+
    '<div class="photo-body"><div class="eyebrow">AI concept '+String(i+1).padStart(2,'0')+'</div><h3>'+html(pic.title)+'</h3>'+
    '<div class="photo-actions">'+(i>0?action('compare',icon('compare')+' Compare','inline',i):'')+action('brief','View brief '+icon('next'),'inline')+'</div></div></aside>';
}
function turnMarkup(t){
  return '<div class="turn">'+(t.message?'<div class="bubble mine" dir="auto">'+html(t.message)+'</div>':'')+
    (t.answer?'<div class="bubble" dir="auto">'+html(t.answer)+'</div>':'')+
    (t.picture!=null?card(images[t.picture],t.picture):'')+
    (t.issue?'<div class="issue">'+html(t.issue)+'</div>':'')+'</div>';
}
function thread(scroll=true){
  el('thread').innerHTML=intro()+turns.map(turnMarkup).join('')+
    (pending?'<div class="progress"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><span id="progress-text">'+html(pending)+'</span></div>':'');
  if(scroll){
    const end=()=>{const t=el('thread');t.scrollTop=t.scrollHeight};
    end();requestAnimationFrame(end);
  }
}
function board(){
  const p=current(),empty=!p;
  const label=p?(stale?'Earlier AI concept':'AI concept '+String(images.length).padStart(2,'0')):'Example · AI concept';
  const renderPending=pending&&session;
  const graphic='<button class="art" type="button" data-action="'+(empty?'showExample':'zoom')+'" aria-label="'+html(label)+' · Enlarge '+(empty?'example':'design')+(renderPending?' · '+html(pending):'')+'">'+
    '<img class="light" src="'+(empty?original:imageSrc(p))+'" alt="" aria-hidden="true"><img src="'+(empty?original:imageSrc(p))+'" alt="'+(p?html(p.desc):'Example of a teal and rose gold manta ray brooch')+'"><span class="badge">'+icon('sparkle')+label+'</span><span class="expand">'+icon('expand')+'</span>'+
    (renderPending?'<span class="thinking">'+html(pending)+'</span>':'')+'</button>';
  const details=p?'<div class="eyebrow">Your design</div><h2>'+html(p.title)+'</h2><p>'+html(p.desc)+'</p>':
    '<div class="eyebrow">Made from a message</div><h2>Tidal Reverie</h2><p>Rose gold, teal enamel and three lab-grown diamonds in an Art Nouveau manta ray brooch.</p>';
  el('board').innerHTML=graphic+'<div class="art-desc">'+details+(stale&&p?'<div class="caution">Earlier illustration. Your latest changes are in the brief.</div>':'')+
    '<div class="art-actions">'+(p?(images.length>1?action('compare',icon('compare')+' Compare','inline'):'')+action('brief','Jeweler brief '+icon('next'),'primary'):action('example',icon('compare')+' Compare the two versions','secondary'))+'</div></div>';
  const t=el('thumb');
  t.hidden=empty;
  t.innerHTML=empty?'':'<img alt="" src="'+imageSrc(p)+'">'+icon('expand');
  $('.model').classList.toggle('compact',!!p);
  el('brief-dot').hidden=!spec||briefOpen;
}
function autosize(){
  const box=el('message');
  const lines=getComputedStyle(box).lineHeight;
  if(!lines||briefOpen)return;
  box.rows=1;
  const size=parseFloat(lines);
  box.rows=Math.min(4,Math.max(1,Math.round((box.scrollHeight-12)/size)));
  controls();
}
function controls(){
  const input=el('message');
  el('send').disabled=!input.value.trim()||working||allowed===0;
  input.placeholder=allowed===0?'Message limit reached':turns.length?'Ask a question or change a detail…':'Describe your idea…';
  input.readOnly=allowed===0;
  el('disclosure').textContent=session?allowed+' message'+(allowed===1?'':'s')+' left · '+remainingImages+' image'+(remainingImages===1?'':'s')+' left · Private demo':'Sent to OpenAI · Use fictional details only';
  $('[data-action="new"]').disabled=working;
}
function progress(value){
  pending=value;
  clearTimeout(progressTimer);
  thread();board();controls();
  if(value){
    notify(value);
    progressTimer=setTimeout(()=>{if(el('progress-text'))el('progress-text').textContent='Still working on the details…'},18000);
  }
}

async function send(){
  if(working||!allowed)return;
  const box=el('message'),message=box.value.trim();
  if(!message)return;
  if(/\b(?:sk-|ghp_|xox[bap]-)[a-zA-Z0-9_-]{9,}|[\w.+-]+@[\w-]+\.[a-z]{2,}|(?:\d[ ().-]*){9,}|\b(?:https?|data):|www\./iu.test(message)||pass&&message.replace(/[\s-]/g,'').toUpperCase().includes(pass)){
    announceError(notices.private);return;
  }
  if(!pass){accessDialog();return}
  announceError('');working=true;
  const t={message};turns.push(t);
  box.value='';autosize();
  if(matchMedia('(pointer:coarse)').matches)box.blur();
  progress('Lia is reading your message…');
  try{
    if(!session)session=await request('connect',{});
    const turn=await request('turn',{id:session.id,state:session.state,request:crypto.randomUUID(),message});
    if(typeof turn.reply!=='string'||turn.model!=='gpt-6.3-astra')throw Error('answer');
    session.state=turn.state;
    t.answer=turn.reply;allowed=turn.turns;
    if(turn.spec){
      spec=turn.spec;
      if(!['decline','clarify'].includes(turn.action)){reviewed=false;checks.clear()}
    }
    notify(t.answer);
    if(turn.render){
      stale=true;
      if(remainingImages<=0){
        t.issue='The image allowance for this chat is used. I updated your written brief.';
      }else{
        const previous=turn.reference?current()?.data:'';
        progress(turn.reference?'Revising your concept…':'Creating your concept…');
        try{
          if(previous===undefined)throw Error('state');
          const rendered=await request('render',{id:session.id,state:session.state,request:crypto.randomUUID(),image:previous});
          if(rendered.model!=='gpt-image-2.6-flare'||!/^\/9j\/[A-Za-z0-9+/]+=*$/.test(rendered.image))throw Error('image');
          session.state=rendered.state;
          const desc=[spec?.piece,spec?.metal,spec?.construction].filter(Boolean).join(' · ')||'Custom jewelry concept';
          t.picture=images.push({title:latestName(),desc,data:rendered.image,message})-1;
          remainingImages=Math.max(0,remainingImages-1);
          stale=false;
          notify(t.answer+' Concept '+images.length+' is ready.');
        }catch(err){
          t.issue='Image unavailable. '+(notices[err.message]||notices.image)+' The written design is in your brief.';
          if(err.message==='thread_limit')remainingImages=0;
          notify(t.issue);
        }
      }
    }
  }catch(err){
    turns.pop();if(!box.value)box.value=message;
    if(err.message==='invite')pass='';
    if(err.message==='thread_limit')allowed=0;
    announceError(notices[err.message]||notices.network);
  }finally{
    working=false;progress('');
    if(briefOpen)renderBrief();else autosize();
    if(!briefOpen&&!el('modal').open&&!matchMedia('(pointer:coarse)').matches)box.focus({preventScroll:true});
  }
}
const fields=[['piece','Piece'],['metal','Metal'],['stones','Stones'],['construction','Construction'],['finish','Finish'],['fit','Size & fit'],['personalization','Personal details'],['budget','Budget'],['timing','Timing']];
function tasks(){
  const basic=[];
  if(!spec.fit)basic.push('Confirm dimensions, fit and how the piece will be worn.');
  if(!spec.budget)basic.push('Ask for a comfortable budget before sourcing stones.');
  if(!spec.timing)basic.push('Ask about a preferred date and any delivery constraints.');
  return [...new Set([...spec.questions,...spec.open,...basic,'Check the concept against the written requirements, then confirm feasibility, an itemized quote and timing.'])];
}
function briefText(){
  const line=v=>v.map(x=>'• '+x).join('\n');
  return ['DIAMOND STUDIO · DEMO QUOTE REQUEST',latestName(),reviewed?'Reviewed in this demo · Unsent':'Draft · Unsent',
    ...fields.map(([k,v])=>v+' — '+(spec[k]||'Open')),
    '\nRequested by the buyer',line(spec.requested)||'See the design details.',
    '\nDesign suggestions for approval',line(spec.proposed)||'None yet.',
    '\nBefore quoting',tasks().map((v,i)=>(checks.has(i)?'[x] ':'[ ] ')+v).join('\n'),
    '\nAI concept for discussion only. A jeweler must check the design, stones, feasibility, price and timing. No order has been placed.'].join('\n');
}
function saveBrief(){
  if(!spec)return;
  const data=new Blob([briefText()],{type:'text/plain;charset=utf-8'});
  const link=document.createElement('a');link.href=URL.createObjectURL(data);
  link.download='diamond-studio-brief.txt';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000);
}
async function copyBrief(){
  if(!spec)return;
  try{await navigator.clipboard.writeText(briefText());toast('Demo brief copied')}
  catch{
    showDialog('<div class="eyebrow">Unsent draft</div><h2 id="modal-title">Copy your brief</h2><textarea class="copyable" aria-label="Draft brief" readonly>'+html(briefText())+'</textarea>'+action('close','Done','primary'));
    $('.copyable').select();
  }
}
function renderBrief(){
  const out=el('brief');
  if(!spec){
    out.innerHTML='<section class="empty sheet"><div class="avatar">'+icon('file')+'</div><h2>Your jeweler brief</h2><p>Once you describe a piece in the chat, your preferences and the jeweler’s open questions will appear here.</p>'+action('chat','Go to chat '+icon('next'),'primary')+'</section>';
    return;
  }
  const photo=current();const open=tasks();
  const list=(name,items)=>items.length?'<section class="subgroup"><h3>'+html(name)+'</h3><ul>'+items.map(x=>'<li dir="auto">'+html(x)+'</li>').join('')+'</ul></section>':'';
  const detail=fields.filter(([k])=>k!=='personalization'||spec[k]).map(([k,v])=>'<div><dt>'+v+'</dt><dd dir="auto">'+html(spec[k]||'Open')+'</dd></div>').join('');
  let lead='<header class="brief-top"><div><div class="eyebrow">Jeweler brief · Private demo</div><h2 dir="auto">'+html(latestName())+'</h2></div><div class="brief-actions">'+
    action('copy',icon('copy')+' Copy brief','secondary')+action('save',icon('save')+' Save brief','primary')+'</div></header>';
  lead+='<div class="metrics"><div><small>Buyer’s budget</small><strong>'+html(spec.budget||'Open')+'</strong></div><div><small>Requested timing</small><strong>'+html(spec.timing||'Open')+'</strong></div><div><small>Quote request</small><strong>'+(reviewed?'Reviewed · Unsent':'Draft · Unsent')+'</strong></div></div>';
  lead+='<div class="split"><div class="sheet details">'+(photo?'<button type="button" class="brief-photo" data-action="zoom" aria-label="'+(stale?'Earlier illustration':'AI concept only')+' · Enlarge concept"><img src="'+imageSrc(photo)+'" alt="'+html(photo.desc)+'"><span class="badge">'+(stale?'Earlier illustration':'AI concept only')+'</span><span class="expand">'+icon('expand')+'</span></button>':'')+
    '<section class="pad"><h3>Design details</h3><dl>'+detail+'</dl>'+
    (photo?'<a href="'+imageSrc(photo)+'" download="jewelry-concept.jpg" class="inline">'+icon('save')+' Save concept image</a>':'')+'</section></div>';
  lead+='<div class="stack"><div class="sheet pad"><header class="lead-id"><span>AL</span><div><strong>Avery L.</strong><small>Fictional buyer · avery@example.com</small></div></header>'+
    list('Requested by the buyer',spec.requested)+list('Design suggestions for approval',spec.proposed)+'</div>'+
    '<section class="sheet pad"><div class="row"><h3>Before quoting</h3><span id="count" class="count">'+(open.length-checks.size)+' open</span></div>'+
    open.map((x,i)=>'<label class="task"><input type="checkbox" data-task="'+i+'" '+(checks.has(i)?'checked':'')+'><span dir="auto">'+html(x)+'</span></label>').join('')+
    '<p class="small">These checks are local to this demo. A jeweler must confirm the design, materials, price and timing.</p></section>'+
    '<div class="sheet pad"><h3>'+(reviewed?'Draft ready for review':'Request a jeweler’s review')+'</h3>'+
    '<p>'+(reviewed?'Your simulated handoff is ready. Nothing has been sent. Save the brief and image for discussion.':'Check that the brief reflects your request. You can revise anything by sending Lia a message.')+'</p>'+
    (reviewed?'':working?'<p>Waiting for the current design…</p>':action('review','Simulate handoff '+icon('next'),'primary'))+
    action('chat',icon('chat')+' Back to the chat','secondary')+'</div></div></div>';
  out.innerHTML=lead;
}
function switchView(show){
  briefOpen=show;
  for(const k of ['chat','brief'])$('nav [data-action="'+k+'"]').setAttribute('aria-pressed',String(k===(show?'brief':'chat')));
  el('studio').hidden=show;el('brief').hidden=!show;el('brief-dot').hidden=!spec||briefOpen;
  document.body.classList.toggle('show-brief',show);
  if(show)renderBrief();else{el('brief').replaceChildren();autosize()}
  window.scrollTo({top:0,behavior:'instant'});
}
function reset(){
  if(working)return;
  closeDialog();turns=[];images=[];spec=null;checks.clear();session=null;pending='';reviewed=false;stale=false;allowed=7;remainingImages=4;
  el('message').value='';announceError('');switchView(false);thread();board();controls();notify('New conversation');
}
function requestReset(){
  if(working)return;
  if(!turns.length&&!el('message').value){reset();return}
  showDialog('<div class="eyebrow">Private demo</div><h2 id="modal-title">Start over?</h2><p>This clears the messages, images and brief from this tab. Save any designs you want to keep first. Your invitation’s total allowance stays the same.</p>'+
    action('clear','Start fresh','primary')+action('close','Keep this conversation','secondary'));
}
document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-action]');
  if(!btn)return;
  const k=btn.dataset.action,v=btn.dataset.value;
  switch(k){
    case 'about':about();break;
    case 'close':closeDialog();break;
    case 'new':requestReset();break;
    case 'clear':reset();break;
    case 'chat':switchView(false);break;
    case 'brief':switchView(true);break;
    case 'example':compare(true);break;
    case 'showExample':inspect(original,'Tidal Reverie',prompt);break;
    case 'compare':compare(false,v?Number(v):images.length-1);break;
    case 'zoom':{
      const pic=v?images[Number(v)]:current();if(pic)inspect(imageSrc(pic),pic.title,pic.desc,true);break;
    }
    case 'review':
      if(spec&&!working){reviewed=true;renderBrief();window.scrollTo({top:0,behavior:'instant'});toast('Handoff simulated. Nothing sent.')}break;
    case 'save':saveBrief();break;
    case 'copy':copyBrief();break;
  }
});
document.addEventListener('change',e=>{
  if(!e.target.matches('[data-task]'))return;
  const i=+e.target.dataset.task;checks[e.target.checked?'add':'delete'](i);
  el('count').textContent=(tasks().length-checks.size)+' open';
});
document.addEventListener('submit',async e=>{
  e.preventDefault();
  if(e.target.id==='compose'){send();return}
  if(e.target.id!=='access'||working)return;
  const input=el('code'),submit=el('unlock'),status=el('code-status');
  const code=input.value.trim().toUpperCase().replace(/[\s-]+/g,'');
  if(!/^[A-HJ-NP-Z2-9]{24}$/.test(code)){status.textContent='Use the 24-character demo invitation, never an API key.';input.focus();return}
  input.value='';submit.disabled=true;submit.textContent='Checking invite…';working=true;
  try{
    const opened=await request('connect',{},code);
    if(!submit.isConnected)return;
    if(opened.model!=='gpt-6.3-astra'||opened.artist!=='gpt-image-2.6-flare')throw Error('answer');
    session=opened;pass=code;allowed=session.turns;remainingImages=session.images;
    closeDialog();working=false;send();
  }catch(err){
    status.textContent=notices[err.message]||notices.network;input.focus();
    submit.disabled=false;submit.textContent='Start designing';working=false;
  }finally{
    if(!submit.isConnected&&!pending){working=false;controls()}
  }
});
el('message').addEventListener('input',()=>{if(alertText)announceError('');autosize()});
el('message').addEventListener('keydown',e=>{
  if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send()}
});
el('modal').addEventListener('cancel',e=>{e.preventDefault();closeDialog()});
el('modal').addEventListener('click',e=>{
  if(e.target!==el('modal'))return;
  const r=e.target.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog();
});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
thread(false);board();controls();
