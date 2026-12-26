'use strict';
// This client holds an invitation and the active thread only in memory.
// Only a small locally re-encoded jewelry reference can accompany a message.
const api='https://diamond-design-demo.menagedsamuel.workers.dev/v1/';
const $=s=>document.querySelector(s);
const el=id=>document.getElementById(id);
const html=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=name=>'<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
const action=(key,label,css='',value='')=>'<button type="button" data-action="'+key+'" class="'+css+'" data-value="'+html(value)+'">'+label+'</button>';
const original='./assets/oval.jpg',pave='./assets/pave.jpg';
const prompt='I’d love an oval lab diamond on a slim yellow gold band. Just a simple solitaire.';
const revision='Could you add a little pavé on both sides and keep the oval just as it is?';
let pass='',session,turns=[],images=[],spec=null,briefOpen=false,reviewed=false,pending='',stale=false,alertText='',allowed=7,remainingImages=4,working=false;
let checks=new Set(),lastFocus,toastClock,progressTimer;
let attached='',reading=false,readNumber=0,turnNumber=0,activeRequest,preview,queued,pace=0;
let signIn;
const newRequests=()=>new AbortController();
const current=()=>images.at(-1);
const imageSrc=pic=>pic?'data:image/jpeg;base64,'+pic.data:'';
const latestName=()=>spec?.name||spec?.piece||'Your piece';
const notify=s=>{el('live').textContent=s};
const toast=s=>{
  el('toast').textContent=s;el('toast').hidden=false;clearTimeout(toastClock);
  toastClock=setTimeout(()=>el('toast').hidden=true,3000);
};
const notices={
 attachment:'Please use a small, clear jewelry photo or sketch. A still JPEG, PNG or WebP works best.',
 invite:'That invitation didn’t match. Check the code your host shared.',
 rate:'Please wait a moment before trying again.',
 busy:'An earlier request is still finishing. Give it a moment, then resend.',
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
async function request(kind,data,access=pass,abort=newRequests()){
  const timer=setTimeout(()=>abort.abort(),kind==='render'?115000:70000);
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
  if(signIn&&el('access')){signIn.abort();signIn=null;working=false;controls()}
  if(d.open)d.close();
  d.replaceChildren();
  if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true});
}
function accessDialog(){
  showDialog('<div class="eyebrow">'+icon('lock')+' Private demo</div><h2 id="modal-title">Enter your invitation</h2>'+
    '<p>Use the code from your host. OpenAI processes your messages and any attached picture. Use fictional details and jewelry-only images you can share.</p>'+
    '<form id="access" autocomplete="off"><label for="code">Invite code</label><input type="password" id="code" maxlength="34" spellcheck="false" autocomplete="off" autocapitalize="characters" required aria-describedby="code-status" placeholder="Enter the 24-character code">'+
    '<p id="code-status" role="alert">Never enter an API key here.</p><button id="unlock" class="primary" type="submit">Start designing '+icon('next')+'</button></form>','invite');
  el('code').focus();
}

function about(){
  showDialog('<div class="eyebrow">Private demo</div><h2 id="modal-title">Inside the studio</h2>'+
    '<p>Text Lia about a piece, send a sketch, or ask for advice. GPT-6.3 Astra shapes your brief. GPT Image 2.6 Flare creates a visual once the main details are clear.</p>'+
    '<fieldset class="timings"><legend>Preview timing</legend>'+
    '<label><input name="pace" type="radio" value="0" '+(pace?'':'checked')+'><span>As soon as it’s ready<small>Allow time for AI generation.</small></span></label>'+
    '<label><input name="pace" type="radio" value="120000" '+(pace?'checked':'')+'><span>About two minutes<small>Schedule the reveal in this tab. You can show a finished image sooner.</small></span></label></fieldset>'+
    '<p>OpenAI processes messages and any reference image. A reference helps Lia describe the design. Please use fictional details and jewelry-only images you have permission to share.</p>'+
    '<p>Each chat lasts up to an hour, with up to seven messages and four previews while your invite has capacity. Requests already started may count even if you cancel. Refreshing clears the tab and stops pending previews.</p>'+
    '<p>AI images are concepts. A jeweler needs to check construction, stones, timing and price. Nothing here places an order or sends a real message.</p>'+
    action('close','Back to the studio','primary'));
}
function showReference(data){
  if(!data)return;
  showDialog('<div class="eyebrow">Your reference</div><h2 id="modal-title">Design inspiration</h2><img class="single" src="'+imageSrc({data})+'" alt="Your jewelry reference"><p>Lia uses the visible details as inspiration. A jeweler would need to verify the materials and measurements.</p>','zoom');
}
function referenceTray(){
  const slot=el('attachment-tray');
  slot.hidden=!attached&&!reading;
  slot.innerHTML=reading?'<span>Preparing your picture…</span>':attached?'<button type="button" data-action="view-ref" aria-label="View attached reference"><img src="'+imageSrc({data:attached})+'" alt=""></button><span>Reference ready<small>Jewelry only. Sent to OpenAI with your message.</small></span>'+action('remove-ref',icon('close')+'<span class="sr">Remove reference</span>','remove-ref'):'';
  controls();
}
async function readPicture(file){
  if(!file||!allowed||working||queued)return;
  const ticket=++readNumber;
  attached='';reading=true;announceError('');referenceTray();
  try{
    const data=await jewelryReference.prepare(file);
    if(ticket!==readNumber)return;
    attached=data;notify('Reference ready. Describe what you like or send the picture.');
  }catch(err){
    if(ticket===readNumber)announceError(/^Please |^Try |^Couldn’t /.test(err.message)?err.message:notices.attachment);
  }finally{if(ticket===readNumber){reading=false;referenceTray()}}
}
function removePicture(){
  ++readNumber;reading=false;attached='';el('file-picker').value='';referenceTray();
}
el('file-picker').addEventListener('change',e=>{const f=e.target.files?.[0];e.target.value='';readPicture(f)});
el('message').addEventListener('paste',e=>{
  const file=e.clipboardData?.files?.[0];
  if(file){e.preventDefault();readPicture(file)}
});

function inspect(src,name,note,save=false){
  showDialog('<div class="eyebrow">AI concept image</div><h2 id="modal-title">'+html(name)+'</h2><img class="single" src="'+src+'" alt="'+html(note)+'">'+
    '<p>'+html(note)+'</p>'+(save?'<a class="primary" download="jewelry-concept.jpg" href="'+src+'">'+icon('save')+' Save image</a>':''),'zoom');
}
function compare(ex=false,index=images.length-1){
  const pair=ex?[original,pave]:[imageSrc(images[index-1]),imageSrc(images[index])];
  if(!pair[0]||!pair[1])return;
  const note=ex?revision:images[index].message;
  showDialog('<div class="eyebrow">'+(ex?'Illustrative AI example':'Your design history')+'</div><h2 id="modal-title">'+(ex?'Plain or pavé?':'Compare concepts')+'</h2>'+
    '<div class="pair">'+pair.map((src,i)=>'<figure><img src="'+src+'" alt="'+(i?'Revised':'Earlier')+' jewelry concept"><figcaption>'+(ex?(i?'Pavé shoulders':'Plain band'):'Concept '+(index+i))+'</figcaption></figure>').join('')+'</div>'+
    '<blockquote>“'+html(note)+'”</blockquote><p>AI illustrations can vary. Check the details with a jeweler before requesting a quote.</p>'+
    action('close',ex?'Back to the chat':'Keep designing','primary'),'comparison');
}
function intro(){
  return '<div class="hello"><div class="bubble">Hi, I’m Lia. What are you thinking of having made?</div>'+
    '<div class="bubble">If you have a photo or sketch, send it over and tell me what caught your eye.</div></div>'+
    (turns.length||pending?'':'<div class="example"><div class="eyebrow">Example · Oval solitaire</div>'+
      '<div class="example-text"><img class="mobile-example" src="'+original+'" alt="AI concept of an oval diamond solitaire on a yellow gold band"><blockquote>“'+prompt+'”</blockquote></div>'+
      action('example',icon('compare')+' See it with pavé','inline')+'</div>');
}
function card(pic,i){
  return '<aside class="photo-message"><button type="button" data-action="zoom" data-value="'+i+'" class="view-photo" aria-label="Open concept '+(i+1)+'"><img src="'+imageSrc(pic)+'" alt="'+html(pic.desc)+'"><span>'+icon('expand')+'</span></button>'+
    '<div class="photo-body"><div class="eyebrow">AI concept '+String(i+1).padStart(2,'0')+'</div><h3>'+html(pic.title)+'</h3>'+
    '<div class="photo-actions">'+(i>0?action('compare',icon('compare')+' Compare','inline',i):'')+action('brief','View brief '+icon('next'),'inline')+'</div></div></aside>';
}

function timeLeft(){
  const s=Math.max(0,Math.ceil((preview.started+pace-Date.now())/1000));
  return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
}
function previewStatus(){
  if(!preview)return '';
  if(preview.phase==='ready')return 'Preview ready · showing in '+timeLeft();
  if(preview.phase==='building')return pace&&timeLeft()!=='0:00'?'Creating preview · scheduled in '+timeLeft():'Creating your preview…';
  return 'Preparing your preview…';
}
function previewMarkup(){
  if(!preview)return '';
  const ready=preview.phase==='ready';
  return '<div class="preview-status">'+
    '<div class="preview-line">'+icon(ready?'check':'clock-icon')+'<strong id="preview-clock">'+previewStatus()+'</strong></div>'+
    '<p>'+(ready?'Sending a message will also show it now.':queued?'Your follow-up will send when this finishes.':'You can type a follow-up while you wait.')+'</p>'+
    '<div class="preview-actions">'+(ready?action('reveal','Show now','inline'):action('about','Timing','inline'))+
    action('stop','Cancel preview','inline')+'</div></div>';
}
function turnMarkup(t){
  return '<div class="turn">'+
    (t.file?'<button class="shared" type="button" data-value="'+t.number+'" data-action="sent-reference" aria-label="View jewelry reference"><img src="'+imageSrc({data:t.file})+'" alt="Shared jewelry sketch or photo"><span>Reference</span></button>':'')+
    (t.message?'<div class="bubble mine" dir="auto">'+html(t.message)+'</div>':'')+
    (t.answer?'<div class="bubble" dir="auto">'+html(t.answer)+'</div>':'')+
    (t.cue?'<div class="bubble preview-cue">'+html(t.cue)+'</div>':'')+
    (t.picture!=null?card(images[t.picture],t.picture):'')+
    (t.issue?'<div class="issue">'+html(t.issue)+'</div>':'')+'</div>';
}
function thread(scroll=true){
  const stage=el('thread');
  stage.innerHTML=intro()+turns.map(turnMarkup).join('')+
    (pending?'<div class="progress"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><span id="progress-text">'+html(pending)+'</span></div>':'')+
    previewMarkup()+(queued?'<section class="queued"><strong>Waiting to send</strong><p dir="auto">'+html(queued.message||'Jewelry reference')+'</p>'+action('unqueue','Edit message','inline')+'</section>':'');
  if(scroll){
    const end=()=>{stage.scrollTop=stage.scrollHeight};
    end();requestAnimationFrame(end);
  }
}
const latestReference=()=>turns.findLast(t=>t.file&&!t.unsent);
function board(){
  const p=current(),empty=!p;
  const label=p?(stale?'Previous AI preview':'AI concept '+String(images.length).padStart(2,'0')):'Example · AI concept';
  const example=empty&&!turns.length;
  const gallery=el('board');
  const source=latestReference();
  if(!example&&!p){
    const items=[spec?.piece,spec?.metal,spec?.stones,spec?.construction].filter(Boolean);
    const heading=spec?.name||(items.length?'Your design':'Your inspiration');
    gallery.innerHTML='<div class="live-board">'+
      (source?'<button type="button" data-action="sent-reference" data-value="'+source.number+'" class="board-ref"><img src="'+imageSrc({data:source.file})+'" alt="Your jewelry reference">'+
        '<span class="badge">Your reference</span><span class="expand">'+icon('expand')+'</span></button>':'<div class="draft-symbol">'+icon('gem')+'</div>')+
      '<div class="art-desc"><div class="eyebrow">'+(preview?'Preview in progress':items.length?'From your messages':'Our conversation')+'</div>'+
      '<h2 dir="auto">'+html(heading)+'</h2>'+
      (items.length?'<p dir="auto">'+items.map(html).join(' · ')+'</p>':'<p>We’ll keep track of the details you like here.</p>')+
      (preview?'<p class="working-note" id="board-clock">'+html(previewStatus())+'</p>':'')+
      (spec?'<div class="art-actions">'+action('brief','View your brief '+icon('next'),'secondary')+'</div>':'')+'</div></div>';
  }else{
    const graphic='<div class="board-art"><button class="art" type="button" data-action="'+(empty?'showExample':'zoom')+'" aria-label="'+html(label)+' · Enlarge '+(empty?'example':'design')+'">'+
      '<img class="light" src="'+(empty?original:imageSrc(p))+'" alt="" aria-hidden="true"><img src="'+(empty?original:imageSrc(p))+'" alt="'+(p?html(p.desc):'Example oval diamond solitaire in yellow gold')+'"><span class="badge">'+icon('sparkle')+label+'</span><span class="expand">'+icon('expand')+'</span></button>'+
      (preview?'<span class="thinking" aria-hidden="true" id="board-clock">'+html(previewStatus())+'</span>':'')+'</div>';
    const details=p?'<div class="eyebrow">Your design</div><h2>'+html(p.title)+'</h2><p>'+html(p.desc)+'</p>':
      '<div class="eyebrow">A classic setting</div><h2>Oval solitaire</h2><p>Four fine prongs frame an oval lab diamond on a slim, polished yellow gold band.</p>';
    gallery.innerHTML=graphic+'<div class="art-desc">'+details+(stale&&p&&!preview?'<div class="caution">Earlier illustration. Your latest changes are in the brief.</div>':'')+
      '<div class="art-actions">'+(p?(images.length>1?action('compare',icon('compare')+' Compare','inline'):'')+action('brief','Jeweler brief '+icon('next'),'primary'):action('example',icon('compare')+' Compare plain and pavé bands','secondary'))+'</div></div>';
  }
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
  el('send').disabled=(!input.value.trim()&&!attached)||working||reading||!!queued||allowed===0;
  el('attach-photo').disabled=working||reading||!!queued||allowed===0;
  input.placeholder=allowed===0?'Message limit reached':queued?'Message queued':attached?'What do you like about it?':turns.length?'Message Lia…':'Describe your idea…';
  input.readOnly=allowed===0||!!queued;
  el('disclosure').textContent=session?allowed+' message'+(allowed===1?'':'s')+' left · '+remainingImages+' preview'+(remainingImages===1?'':'s')+' left · Private demo':'Sent to OpenAI · Use fictional details only';
}
function refresh(){
  thread();board();controls();
  if(briefOpen)renderBrief();
}
function progress(value){
  pending=value;clearTimeout(progressTimer);
  refresh();
  if(value){
    notify(value);
    progressTimer=setTimeout(()=>{if(el('progress-text'))el('progress-text').textContent='Still working on the details…'},18000);
  }
}
function updateBalance(data){
  if(Number.isInteger(data.turns))allowed=Math.max(0,Math.min(7,data.turns));
  if(Number.isInteger(data.images))remainingImages=Math.max(0,Math.min(4,data.images));
}
function clearJob(job){
  clearInterval(job.clock);clearTimeout(job.cue);clearTimeout(job.start);
  if(job===preview)preview=null;
}
function restoreInput(m){
  if(!m)return;
  const box=el('message');
  box.value=m.message;
  attached=m.file||'';
  referenceTray();autosize();
}
function revealPreview(){
  const j=preview;
  if(!j||j.phase!=='ready')return;
  clearJob(j);
  session.state=j.result.state;
  updateBalance(j.result);
  const picture=images.push({...j.picture,data:j.result.image})-1;
  stale=false;
  turns.push({picture});
  notify('Your new preview is ready.');
  refresh();
  if(briefOpen)toast('Your preview is ready');
}
function stepClock(){
  if(!preview)return;
  if(preview.phase==='ready'&&Date.now()>=preview.started+pace){revealPreview();return}
  for(const id of ['preview-clock','board-clock'])if(el(id))el(id).textContent=previewStatus();
}
function cancelPreview(){
  const job=preview;
  if(!job)return;
  const sent=job.phase!=='intro';
  clearJob(job);
  job.controller.abort();
  job.turn.issue=sent?'Preview canceled. The request may still count toward your allowance.':'Preview canceled before generation.';
  if(queued){const saved=queued;queued=null;restoreInput(saved)}
  refresh();notify(job.turn.issue);
}
function startPreview(t,turn){
  const job={turn:t,started:Date.now(),phase:'intro',controller:newRequests(),
    picture:{title:latestName(),desc:[spec?.piece,spec?.metal,spec?.construction].filter(Boolean).join(' · ')||'Custom jewelry concept',message:t.message}};
  preview=job;
  job.cue=setTimeout(()=>{
    if(preview!==job)return;
    t.cue=turn.reference?'Let me show you how that change looks.':'Let me put together a visual of what we’ve discussed.';
    notify(t.cue);thread();
  },780);
  job.clock=setInterval(stepClock,1000);
  job.start=setTimeout(async()=>{
    if(preview!==job)return;
    const previous=turn.reference?current()?.data:'';
    job.phase='building';remainingImages=Math.max(0,remainingImages-1);refresh();
    try{
      if(previous===undefined)throw Error('state');
      const result=await request('render',{id:session.id,state:session.state,request:crypto.randomUUID(),image:previous},pass,job.controller);
      if(preview!==job)return;
      if(result.model!=='gpt-image-2.6-flare'||typeof result.image!=='string'||result.image.length>1800000||!/^\/9j\/[A-Za-z0-9+/]+=*$/.test(result.image))throw Error('image');
      job.result=result;job.phase='ready';
      if(queued||Date.now()>=job.started+pace)revealPreview();
      else{refresh();notify('Your preview is ready. It will appear at the scheduled time.')}
    }catch(err){
      if(preview!==job)return;
      clearJob(job);t.issue='Preview unavailable. '+(notices[err.message]||notices.image)+' Your written brief is still here.';
      if(err.message==='thread_limit'||err.message==='demo_limit')remainingImages=0;
      if(queued){const saved=queued;queued=null;restoreInput(saved)}
      refresh();notify(t.issue);
    }
    if(queued&&!preview){
      const next=queued;queued=null;restoreInput(next);
      if(allowed)send();
    }
  },1550);
}
async function send(){
  if(working||!allowed||reading||queued)return;
  const box=el('message'),message=box.value.trim(),file=attached;
  if(!message&&!file)return;
  if(/\b(?:sk-|ghp_|xox[bap]-)[a-zA-Z0-9_-]{9,}|[\w.+-]+@[\w-]+\.[a-z]{2,}|(?:\d[ ().-]*){9,}|\b(?:https?|data):|www\./iu.test(message)||pass&&message.replace(/[\s-]/g,'').toUpperCase().includes(pass)){
    announceError(notices.private);return;
  }
  if(!pass){accessDialog();return}
  announceError('');
  if(preview?.phase==='ready')revealPreview();
  if(preview){
    queued={message,file};box.value='';removePicture();autosize();thread();
    notify('Your next message will send after the preview finishes.');return;
  }
  const number=++turnNumber,handle=newRequests();
  activeRequest=handle;working=true;
  const t={message,file,number};
  turns.push(t);box.value='';removePicture();autosize();
  if(matchMedia('(pointer:coarse)').matches)box.blur();
  progress(file?'Lia is looking at your reference…':'Lia is typing…');
  try{
    if(!session){
      const opened=await request('connect',{},pass,handle);
      if(activeRequest!==handle)return;
      session=opened;updateBalance(opened);if(!allowed)throw Error('demo_limit');
    }
    const turn=await request('turn',{id:session.id,state:session.state,request:crypto.randomUUID(),message,...(file?{attachment:file}:{})},pass,handle);
    if(activeRequest!==handle)return;
    if(typeof turn.reply!=='string'||turn.model!=='gpt-6.3-astra')throw Error('answer');
    session.state=turn.state;t.answer=turn.reply;updateBalance(turn);
    if(turn.spec){spec=turn.spec;if(turn.action!=='decline'){reviewed=false;checks.clear()}}
    notify(t.answer);
    if(turn.render){
      stale=true;
      if(remainingImages<=0)t.issue='The preview allowance is used. Your written design is in the brief.';
      else startPreview(t,turn);
    }
  }catch(err){
    if(activeRequest!==handle)return;
    turns.pop();
    if(!box.value&&!attached)restoreInput(t);
    else turns.push({...t,issue:'Couldn’t send. '+(notices[err.message]||notices.network),unsent:true});
    if(err.message==='invite')pass='';
    if(err.message==='thread_limit'||err.message==='demo_limit')allowed=0;
    announceError(notices[err.message]||notices.network);
  }finally{
    if(activeRequest===handle){
      activeRequest=null;working=false;progress('');autosize();
      if(!briefOpen&&!el('modal').open&&!matchMedia('(pointer:coarse)').matches)box.focus({preventScroll:true});
    }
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
    ...(latestReference()?['Reference picture shared for inspiration. It is omitted from this text file.']:[]),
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
    (latestReference()?'<button type="button" class="ref-summary" data-action="sent-reference" data-value="'+latestReference().number+'"><img src="'+imageSrc({data:latestReference().file})+'" alt=""><span>Buyer’s reference<small>For inspiration only</small></span>'+icon('expand')+'</button>':'')+
    (photo?'<a href="'+imageSrc(photo)+'" download="jewelry-concept.jpg" class="inline">'+icon('save')+' Save concept image</a>':'')+'</section></div>';
  lead+='<div class="stack"><div class="sheet pad"><header class="lead-id"><span>AL</span><div><strong>Avery L.</strong><small>Fictional buyer · avery@example.com</small></div></header>'+
    list('Requested by the buyer',spec.requested)+list('Design suggestions for approval',spec.proposed)+'</div>'+
    '<section class="sheet pad"><div class="row"><h3>Before quoting</h3><span id="count" class="count">'+(open.length-checks.size)+' open</span></div>'+
    open.map((x,i)=>'<label class="task"><input type="checkbox" data-task="'+i+'" '+(checks.has(i)?'checked':'')+'><span dir="auto">'+html(x)+'</span></label>').join('')+
    '<p class="small">These checks are local to this demo. A jeweler must confirm the design, materials, price and timing.</p></section>'+
    '<div class="sheet pad"><h3>'+(reviewed?'Draft ready for review':'Request a jeweler’s review')+'</h3>'+
    '<p>'+(reviewed?'Your simulated handoff is ready. Nothing has been sent. Save the brief and image for discussion.':'Check that the brief reflects your request. You can revise anything by sending Lia a message.')+'</p>'+
    (reviewed?'':working||preview?'<p>Your design is still in progress. Return to chat to see its status.</p>':action('review','Simulate handoff '+icon('next'),'primary'))+
    action('chat',icon('chat')+' Back to the chat','secondary')+'</div></div></div>';
  out.innerHTML=lead;
}
function switchView(show){
  briefOpen=show;
  for(const k of ['chat','brief'])$('nav [data-action="'+k+'"]').setAttribute('aria-pressed',String(k===(show?'brief':'chat')));
  el('studio').hidden=show;el('brief').hidden=!show;el('brief-dot').hidden=!spec||briefOpen;
  document.body.classList.toggle('show-brief',show);
  if(show)renderBrief();else{el('brief').replaceChildren();autosize();thread()}
  window.scrollTo({top:0,behavior:'instant'});
}

function stopActivity(){
  if(preview){const j=preview;clearJob(j);j.controller.abort()}
  activeRequest?.abort();activeRequest=null;signIn?.abort();signIn=null;
  clearTimeout(progressTimer);clearTimeout(toastClock);++readNumber;
  queued=null;working=false;reading=false;
}
function reset(){
  stopActivity();
  closeDialog();turns=[];images=[];spec=null;checks.clear();session=null;pending='';reviewed=false;stale=false;allowed=7;remainingImages=4;
  el('message').value='';el('toast').hidden=true;announceError('');removePicture();switchView(false);refresh();notify('New conversation');
}
function requestReset(){
  if(!turns.length&&!attached&&!reading&&!el('message').value){reset();return}
  showDialog('<div class="eyebrow">Private demo</div><h2 id="modal-title">Start over?</h2><p>This clears the messages, pictures and brief from this tab. Save anything important first.'+
    (working||preview?' It also cancels the pending response. A request already in progress may still count.':' Your invitation’s total allowance stays the same.')+'</p>'+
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
    case 'attach':if(!working&&!queued&&!reading)el('file-picker').click();break;
    case 'remove-ref':removePicture();el('attach-photo').focus();break;
    case 'view-ref':showReference(attached);break;
    case 'sent-reference':showReference(turns.find(t=>t.number===Number(v))?.file);break;
    case 'stop':cancelPreview();break;
    case 'reveal':revealPreview();break;
    case 'unqueue':{const old=queued;queued=null;restoreInput(old);thread();el('message').focus();break}
    case 'example':compare(true);break;
    case 'showExample':inspect(original,'Oval solitaire',prompt);break;
    case 'compare':compare(false,v?Number(v):images.length-1);break;
    case 'zoom':{
      const pic=v?images[Number(v)]:current();if(pic)inspect(imageSrc(pic),pic.title,pic.desc,true);break;
    }
    case 'review':
      if(spec&&!working&&!preview){reviewed=true;renderBrief();window.scrollTo({top:0,behavior:'instant'});toast('Handoff simulated. Nothing sent.')}break;
    case 'save':saveBrief();break;
    case 'copy':copyBrief();break;
  }
});
document.addEventListener('change',e=>{
  if(e.target.matches('input[name="pace"]')){
    pace=e.target.value==='120000'?120000:0;
    if(preview){stepClock();refresh()}
    return;
  }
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
  const handle=newRequests();signIn=handle;
  input.value='';submit.disabled=true;submit.textContent='Checking invite…';working=true;
  try{
    const opened=await request('connect',{},code,handle);
    if(!submit.isConnected||signIn!==handle)return;
    if(opened.model!=='gpt-6.3-astra'||opened.artist!=='gpt-image-2.6-flare')throw Error('answer');
    if(!opened.turns)throw Error('demo_limit');
    session=opened;pass=code;updateBalance(opened);
    signIn=null;working=false;closeDialog();send();
  }catch(err){
    if(!submit.isConnected||signIn!==handle)return;
    signIn=null;working=false;status.textContent=notices[err.message]||notices.network;input.focus();
    submit.disabled=false;submit.textContent='Start designing';controls();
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
window.addEventListener('beforeunload',e=>{
  if(preview||activeRequest||queued){e.preventDefault();e.returnValue=true}
});
window.addEventListener('pagehide',()=>{stopActivity();pass='';session=null;attached='';turns=[];images=[];spec=null});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)stepClock()});
thread(false);board();controls();
