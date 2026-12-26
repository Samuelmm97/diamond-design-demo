'use strict';
// Keep the invitation only in memory. Chat recovery is encrypted and scoped to this tab.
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
 missing_photo:'The original photo is missing or changed. Please attach it again before we continue. No new image was requested.',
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
 network:'The studio didn’t respond. Your draft is still here.',
 delivery:'The preview download was interrupted.',
 not_ready:'Your preview is still being prepared.',
 interrupted:'Generation was interrupted. Nothing was resubmitted.',
 absent:'The preview didn’t start.',
 gone:'This preview is no longer stored. No new image was requested.',
 saved:'Use the same invitation to resume this chat.'
};
async function request(kind,data,access=pass,abort=newRequests()){
  const local=newRequests(),stop=()=>local.abort();
  const quick=['preview','status','result'].includes(kind);
  const timer=setTimeout(stop,quick?(kind==='result'?28000:14000):70000);
  abort.signal.addEventListener('abort',stop,{once:true});
  try{
    if(abort.signal.aborted)throw Error('network');
    const res=await fetch(api+kind,{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',
      headers:{'Content-Type':'application/json','Authorization':'Bearer '+access},
      body:JSON.stringify(data),signal:local.signal});
    const type=res.headers.get('Content-Type')||'';
    if(kind==='result'&&res.ok&&type.includes('image/jpeg')){
      const bytes=new Uint8Array(await res.arrayBuffer());
      if(bytes.length<1000||bytes.length>1350000||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)throw Error('delivery');
      return await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(String(reader.result).split(',')[1]);
        reader.onerror=()=>reject(Error('delivery'));
        reader.readAsDataURL(new Blob([bytes],{type:'image/jpeg'}));
      });
    }
    if(!type.includes('application/json'))throw Error('network');
    const body=await res.json();
    if(!res.ok)throw Error(Object.hasOwn(notices,body.error)?body.error:'unavailable');
    if(!body?.state?.payload||!body.state.proof)throw Error('answer');
    return body;
  }catch(e){throw Error(Object.hasOwn(notices,e.message)?e.message:'network')}
  finally{clearTimeout(timer);abort.signal.removeEventListener('abort',stop)}
}

// A per-tab encrypted recovery copy includes the small, metadata-free reference but never the invitation.
const archiveKey='diamond-chat.4';
const textBytes=value=>new TextEncoder().encode(value);
const b64buf=bytes=>{let text='';for(let i=0;i<bytes.length;i+=16384)text+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(text)};
const buf64=str=>{const bin=atob(str),out=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);return out};
let saveRevision=0,saveTimer,restoreMode=false,saveNote=false;
function discardSaved(){
  ++saveRevision;clearTimeout(saveTimer);
  try{sessionStorage.removeItem(archiveKey)}catch{}
}
function savedChat(){
  try{
    const record=JSON.parse(sessionStorage.getItem(archiveKey));
    if(record&&record.until>Date.now()&&typeof record.box==='string'&&record.box.length<3400000)return record;
    if(record)discardSaved();
  }catch{}
  return null;
}
async function archiveCrypto(code,salt){
  const key=await crypto.subtle.importKey('raw',textBytes(code),'HKDF',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt,info:textBytes('Diamond Studio / tab recovery / 4')},
    key,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function checkpoint(){
  if(!pass||!session?.state||!turns.length)return;
  const revision=++saveRevision;
  const until=JSON.parse(session.state.payload).exp;
  if(until<=Date.now()){discardSaved();return}
  const job=preview||recovery;
  const waiting=job&&{turn:turns.indexOf(job.turn),reference:job.reference,started:job.started,request:job.request,picture:job.picture,submitted:job.submitted};
  const lastOnly=images.reduce((n,p)=>n+p.data.length,0)>1800000;
  const kept=lastOnly?images.slice(-1):images;
  let room=2130000-kept.reduce((n,p)=>n+p.data.length,0);
  const included=new Set();
  // Newest first. The active reference always fits alongside the newest image.
  for(const t of turns.slice().reverse()){
    if(!t.file||t.unsent||!t.photoHash||t.file.length>room)continue;
    included.add(t);room-=t.file.length;
  }
  const transcript=turns.map(t=>{
    const {file,...rest}=t;
    if(lastOnly&&t.picture!=null){
      if(t.picture!==images.length-1){delete rest.picture;rest.issue='Earlier preview omitted from this saved chat.'}
      else rest.picture=0;
    }
    if(included.has(t))rest.file=file;
    else if(file)rest.wasAttached=true;
    return rest;
  });
  const content=JSON.stringify({session,turns:transcript,waiting,images:kept,
    allowed,remainingImages,pace,reviewed,stale,turnNumber,checks:[...checks],draft:queued?.message||''});
  try{
    const nonce=crypto.getRandomValues(new Uint8Array(12)),salt=crypto.getRandomValues(new Uint8Array(16));
    const key=await archiveCrypto(pass,salt);
    const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv:nonce,additionalData:textBytes(String(until))},key,textBytes(content));
    if(revision!==saveRevision||!pass)return;
    sessionStorage.setItem(archiveKey,JSON.stringify({until,salt:b64buf(salt),iv:b64buf(nonce),box:b64buf(new Uint8Array(encrypted))}));
    clearTimeout(saveTimer);
    saveTimer=setTimeout(discardSaved,Math.max(1,until-Date.now()));
  }catch{
    if(revision===saveRevision&&!saveNote){
      saveNote=true;toast('Keep this tab open. This browser couldn’t save a recovery copy.');
    }
  }
}
async function readSaved(code){
  try{
    const r=savedChat();if(!r)return;
    const key=await archiveCrypto(code,buf64(r.salt));
    const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:buf64(r.iv),additionalData:textBytes(String(r.until))},key,buf64(r.box));
    const saved=JSON.parse(new TextDecoder().decode(raw)),state=JSON.parse(saved.session.state.payload);
    if(state.id!==saved.session.id||state.exp!==r.until||r.until<=Date.now()||!Array.isArray(saved.turns)||!Array.isArray(saved.images))return;
    if(saved.images.length>4||saved.images.some(p=>typeof p.data!=='string'||p.data.length>1800000||!p.data.startsWith('/9j/')||/[^A-Za-z0-9+/=]/.test(p.data)))return;
    if(saved.turns.some(t=>t.number!=null&&!Number.isSafeInteger(t.number)||t.picture!=null&&!saved.images[t.picture]))return;
    for(const t of saved.turns){
      if(t.file&&(typeof t.file!=='string'||t.file.length>240000||!t.file.startsWith('/9j/')||/[^A-Za-z0-9+/=]/.test(t.file)||await sourceHash(t.file)!==t.photoHash))return;
    }
    return saved;
  }catch{}
}
function restoreChat(saved,opened){
  const draft=el('message').value;
  session=saved.session;turns=saved.turns;images=saved.images;
  spec=JSON.parse(session.state.payload).spec;
  reviewed=!!saved.reviewed;stale=!!saved.stale;checks=new Set(saved.checks||[]);
  turnNumber=saved.turnNumber;pace=saved.pace===120000?120000:0;
  allowed=Math.min(saved.allowed,opened.turns);remainingImages=Math.min(saved.remainingImages,opened.images);
  el('message').value=draft||saved.draft||'';
  el('resume-note').hidden=true;refresh();autosize();
  const state=chatState();
  if(!state.photo&&state.history.some(h=>h.sharedJewelryReference)){
    announceError('This saved chat needs a new photo message. You can still save your brief.');
    if(saved.waiting&&!saved.waiting.submitted){checkpoint();return}
  }else if(state.photo&&!latestReference()&&!state.pending){
    announceError('Reattach the original photo with your next message to keep working from it.');
  }
  if(saved.waiting){
    const info=saved.waiting;
    const t=turns[info.turn];
    if(t){
      recovery={...info,turn:t};
      if(info.submitted){retryPreview();return}
      t.issue=startNote;
      refresh();
    }
  }else if(state.pending&&state.renderId&&[notices.absent,notices.missing_photo].some(reason=>turns.at(-1)?.issue==='Preview unavailable. '+reason+' Your written brief is still here.')){
    // An older screen discarded its retry button after a confirmed missing job.
    // Recheck the same signed design before offering an explicit start.
    const turn=turns.at(-1);
    recovery={turn,request:crypto.randomUUID(),started:Date.now(),submitted:true,
      reference:!!state.image,picture:previewDetails(turn,state.photoMode)};
    retryPreview();return;
  }
  checkpoint();notify('Conversation restored. No messages resent.');
}
function showSaved(){
  if(!savedChat())return;
  el('resume-note').hidden=false;
  el('resume-note').innerHTML='<div><strong>Continue your design?</strong><small>Use your invitation to reopen this chat.</small></div>'+
    action('resume','Resume','inline')+action('discard','Delete','inline');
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
function accessDialog(resume=false){
  restoreMode=resume;
  showDialog('<div class="eyebrow">'+icon('lock')+' Private demo</div><h2 id="modal-title">'+(resume?'Resume your design':'Enter your invitation')+'</h2>'+
    '<p>Use the code from your host. OpenAI processes the chat and your photo on follow-ups and edits. An encrypted copy stays in this tab for up to an hour. Use fictional details and jewelry-only photos you can share.</p>'+
    '<form id="access" autocomplete="off"><label for="code">Invite code</label><input type="password" id="code" maxlength="34" spellcheck="false" autocomplete="off" autocapitalize="characters" required aria-describedby="code-status" placeholder="Enter the 24-character code">'+
    '<p id="code-status" role="alert">Never enter an API key here.</p><button id="unlock" class="primary" type="submit">'+(resume?'Resume chat':'Start designing')+' '+icon('next')+'</button></form>','invite');
  el('code').focus();
}

function about(){
  showDialog('<div class="eyebrow">Private demo</div><h2 id="modal-title">Inside the studio</h2>'+
    '<p>Text Lia about a piece, send a sketch, or ask for advice. GPT-6.3 Astra shapes your brief. GPT Image 2.6 Flare creates a visual once the main details are clear.</p>'+
    '<fieldset class="timings"><legend>Preview timing</legend>'+
    '<label><input name="pace" type="radio" value="0" '+(pace?'':'checked')+'><span>As soon as it’s ready<small>Allow time for AI generation.</small></span></label>'+
    '<label><input name="pace" type="radio" value="120000" '+(pace?'checked':'')+'><span>About two minutes<small>Schedule the reveal in this tab. You can show a finished image sooner.</small></span></label></fieldset>'+
    '<p>OpenAI uses your latest photo directly for messages and image edits. We ask it to keep the original shape unless you request a redesign. Send another photo to replace it or start over to remove it. Use fictional details and jewelry-only images you can share.</p>'+
    '<p>Each chat lasts up to an hour, with up to seven messages and four previews while your invite has capacity. Requests already started may count even if you cancel. An encrypted copy of the chat and reduced photo in this tab lets you resume with the same invitation. Start over to erase it. Protected image jobs expire within 15 minutes.</p>'+
    '<p>AI images are concepts. A jeweler needs to check construction, stones, timing and price. Nothing here places an order or sends a real message.</p>'+
    action('close','Back to the studio','primary'));
}
function showReference(data){
  if(!data)return;
  showDialog('<div class="eyebrow">Your reference</div><h2 id="modal-title">Jewelry reference</h2><img class="single" src="'+imageSrc({data})+'" alt="Your jewelry reference"><p>Lia edits from the photo. Tell her what to change or ask for a fresh design inspired by it. A jeweler must verify materials and measurements.</p>','zoom');
}
function referenceTray(){
  const slot=el('attachment-tray');
  slot.hidden=!attached&&!reading;
  slot.innerHTML=reading?'<span>Preparing your picture…</span>':attached?'<button type="button" data-action="view-ref" aria-label="View attached reference"><img src="'+imageSrc({data:attached})+'" alt=""></button><span>Reference ready<small>OpenAI uses this photo for chat and edits.</small></span>'+action('remove-ref',icon('close')+'<span class="sr">Remove reference</span>','remove-ref'):'';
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
// Older tabs saved the brief and a signed photo fingerprint but omitted the photo.
function needsOriginal(){
  return !!(recovery&&!recovery.submitted&&chatState().photo&&!latestReference());
}
async function restoreOriginal(file){
  if(!file||!needsOriginal()||reading||working||preview)return;
  const job=recovery,state=chatState(),ticket=++readNumber;
  reading=true;announceError('');referenceTray();
  try{
    const data=await jewelryReference.prepare(file),hash=await sourceHash(data);
    if(ticket!==readNumber||job!==recovery||!session||chatState().renderId!==state.renderId)return;
    if(hash!==state.photo){
      announceError('That’s a different image. Choose the same original photo, without edits or cropping. Nothing was sent.');
      return;
    }
    const source=turns.findLast(t=>!t.unsent&&t.number===state.photoTurn)||job.turn;
    source.file=data;source.photoHash=hash;delete source.wasAttached;
    job.picture=previewDetails(job.turn,state.photoMode);
    job.turn.issue='Original photo matched. Start preview uses the budget for one image. Your text won’t be sent again.';
    refresh();await checkpoint();
    if(ticket===readNumber&&job===recovery)notify(job.turn.issue);
  }catch{
    if(ticket===readNumber)announceError('I couldn’t read that photo. Choose the same original file. Nothing was sent.');
  }finally{if(ticket===readNumber){reading=false;referenceTray()}}
}
// Make the control available even if a tab still has the previous HTML.
const recoverPicker=el('file-picker').cloneNode(false);
recoverPicker.id='recover-original';
recoverPicker.setAttribute('aria-label','Restore the original reference photo');
el('file-picker').after(recoverPicker);
recoverPicker.addEventListener('change',e=>{const file=e.target.files?.[0];e.target.value='';restoreOriginal(file)});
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
const sourceHash=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',textBytes(data))),x=>x.toString(16).padStart(2,'0')).join('');
const chatState=()=>session?.state?JSON.parse(session.state.payload):{};
const referenceFor=pic=>pic?.photoHash?turns.findLast(t=>t.file&&t.photoHash===pic.photoHash&&!t.unsent):null;
const latestReference=()=>referenceFor({photoHash:chatState().photo});
const referenceMode=()=>chatState().photoMode==='inspiration'?'Redesign inspired by the photo':'Keep the shape and setting unless changed';
function referenceAction(pic,i,short=false){
  if(referenceFor(pic))return action('compare-photo',icon('compare')+(short?' Photo vs AI':' Compare to photo'),'inline',i);
  return i>0?action('compare',icon('compare')+' Compare','inline',i):'';
}
function comparePhoto(index){
  const pic=images[index],ref=referenceFor(pic);
  if(!ref)return;
  const redesign=pic.photoMode==='inspiration';
  const note=redesign?'An intentional redesign inspired by your photo.':'Look at the outline, openings, setting and stones. Check any differences with your jeweler.';
  const figure=(src,title,alt,source=false)=>'<figure><button type="button" class="compare-zoom" data-action="'+(source?'inspect-original':'inspect-edit')+'" data-value="'+index+'" aria-label="Enlarge '+html(title)+'"><img src="'+src+'" alt="'+html(alt)+'"><span>'+icon('expand')+'</span></button><figcaption>'+html(title)+'</figcaption></figure>';
  showDialog('<div class="eyebrow">Your photo &amp; AI concept '+String(index+1).padStart(2,'0')+'</div><h2 id="modal-title">'+(redesign?'Compare the redesign':'Compare the details')+'</h2>'+
    '<div class="pair photo-pair">'+figure(imageSrc({data:ref.file}),'Your reference','Original jewelry reference',true)+
    figure(imageSrc(pic),redesign?'AI redesign':pic.metal?pic.metal+' · AI':'AI concept',pic.desc)+'</div>'+
    '<p>'+html(note)+'</p><div class="comparison-links">'+(index>0?action('compare',icon('compare')+' Compare AI versions','inline',index):'')+
    action('close','Back to design','primary')+'</div>','comparison');
}
function inspectPair(index,original){
  const pic=images[index],ref=referenceFor(pic);
  if(!ref)return;
  const tag=original?'Your reference':pic.photoMode==='inspiration'?'AI redesign':'AI concept';
  const title=original?'Original photo':pic.title;
  const image=original?imageSrc({data:ref.file}):imageSrc(pic);
  showDialog('<div class="eyebrow">'+tag+'</div><h2 id="modal-title">'+html(title)+'</h2>'+
    '<img class="single" src="'+image+'" alt="'+html(original?'Original jewelry reference':pic.desc)+'">'+
    '<div class="comparison-links">'+action('compare-photo',icon('compare')+' Side by side','inline',index)+
    action(original?'inspect-edit':'inspect-original',original?'Show AI concept':'Show original','primary',index)+'</div>','zoom');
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
    '<div class="photo-body"><div class="eyebrow">'+(pic.photoMode==='inspiration'?'AI redesign ':'AI concept ')+String(i+1).padStart(2,'0')+'</div><h3>'+html(pic.title)+'</h3>'+
    '<div class="photo-actions">'+referenceAction(pic,i)+action('brief','View brief '+icon('next'),'inline')+'</div></div></aside>';
}

function timeLeft(){
  const s=Math.max(0,Math.ceil((preview.started+pace-Date.now())/1000));
  return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
}
function previewStatus(){
  if(!preview)return '';
  if(preview.phase==='ready')return 'Preview ready · showing in '+timeLeft();
  if(preview.phase==='waiting')return 'Waiting a moment between previews…';
  if(preview.phase==='checking')return 'Checking your preview…';
  if(preview.phase==='receiving')return 'Loading your picture…';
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
function previewIssue(t){
  if(!t.issue)return '';
  const retry=recovery?.turn===t;
  if(retry&&needsOriginal()){
    return '<div class="issue">Your brief is saved. Choose the original photo again to start this preview without repeating your message.'+
      action('restore-photo','Reattach original photo','secondary retry')+'</div>';
  }
  return '<div class="issue">'+html(t.issue)+(retry?action('recover',recovery.submitted?'Check preview':'Start preview','secondary retry'):'')+'</div>';
}
function turnMarkup(t){
  return '<div class="turn">'+
    (t.file?'<button class="shared" type="button" data-value="'+t.number+'" data-action="sent-reference" aria-label="View jewelry reference"><img src="'+imageSrc({data:t.file})+'" alt="Shared jewelry sketch or photo"><span>Reference</span></button>':'')+
    (!t.file&&t.wasAttached?'<div class="bubble mine">Reference shared earlier</div>':'')+
    (t.message?'<div class="bubble mine" dir="auto">'+html(t.message)+'</div>':'')+
    (t.answer?'<div class="bubble" dir="auto">'+html(t.answer)+'</div>':'')+
    (t.cue?'<div class="bubble preview-cue">'+html(t.cue)+'</div>':'')+
    (t.picture!=null?card(images[t.picture],t.picture):'')+
    previewIssue(t)+'</div>';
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
function board(){
  const p=current(),empty=!p;
  const label=p?(stale?'Previous AI preview':(p.photoMode==='inspiration'?'AI redesign ':'AI concept ')+String(images.length).padStart(2,'0')):'Example · AI concept';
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
      '<div class="art-actions">'+(p?referenceAction(p,images.length-1,true)+action('brief','Jeweler brief '+icon('next'),'primary'):action('example',icon('compare')+' Compare plain and pavé bands','secondary'))+'</div></div>';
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
  input.placeholder=allowed===0?'Message limit reached':queued?'Message queued':attached?'What would you change?':turns.length?'Message Lia…':'Describe your idea…';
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
const startNote='This preview didn’t start. Starting it now uses the demo budget for one image. Your brief is still here.';
let recovery=null;
function clearJob(job){
  clearInterval(job.clock);clearTimeout(job.cue);clearTimeout(job.start);job.wake?.();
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
  stale=false;turns.push({picture});
  notify('Your new preview is ready.');
  refresh();checkpoint();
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
  const sent=job.submitted;
  clearJob(job);job.controller.abort();
  job.turn.issue=sent?'Preview paused. A request already started may count. Check it again within 15 minutes.':'Preview canceled before generation.';
  if(sent)recovery=job;
  if(queued){const saved=queued;queued=null;restoreInput(saved)}
  refresh();checkpoint();notify(job.turn.issue);
}
function pausePoll(job,ms){
  return new Promise(resolve=>{
    const finish=()=>{clearTimeout(timer);job.wake=null;resolve()};
    const timer=setTimeout(finish,ms);job.wake=finish;
  });
}
async function fetchPreview(job,checkOnly){
  const t=job.turn;
  const reference=job.picture.photoHash||chatState().photo;
  const previous=reference?referenceFor({photoHash:reference})?.file:job.reference?current()?.data:'';
  const data={id:session.id,state:session.state,request:job.request};
  let command=checkOnly?'status':'preview',attempts=0,round=0,waitedForRate=false;
  const deadline=Date.now()+147000;
  const phase=name=>{
    if(preview!==job||job.phase===name)return;
    job.phase=name;stepClock();notify(previewStatus());
  };
  try{
    if(previous===undefined&&!checkOnly)throw Error(reference?'missing_photo':'state');
    if(!job.submitted){
      job.submitted=true;
      await checkpoint();
      if(preview!==job)return;
    }
    while(preview===job){
      if(Date.now()>=deadline)throw Error('delivery');
      try{
        if(command==='preview'&&previous===undefined)throw Error(reference?'missing_photo':'state');
        const status=await request(command,command==='preview'?{...data,image:previous}:data,pass,job.controller);
        if(preview!==job)return;
        if(status.model!=='gpt-image-2.6-flare')throw Error('answer');
        updateBalance(status);controls();
        if(status.phase==='absent'){
          // Checking for an existing preview never starts a generation.
          if(checkOnly)throw Error('absent');
          command='preview';await pausePoll(job,600);continue;
        }
        command='status';
        if(status.phase==='failed'){
          if(status.problem==='absent')throw Error('absent');
          job.terminal=true;
          throw Error(Object.hasOwn(notices,status.problem)?status.problem:'image');
        }
        if(status.phase==='ready'){
          phase('receiving');
          const image=await request('result',data,pass,job.controller);
          if(preview!==job)return;
          if(typeof image!=='string'||image.length>1800000||!image.startsWith('/9j/'))throw Error('delivery');
          const hash=await sourceHash(image);
          if(preview!==job)return;
          if(hash!==JSON.parse(status.state.payload).image)throw Error('delivery');
          job.result={...status,image};job.phase='ready';recovery=null;
          if(queued||Date.now()>=job.started+pace)revealPreview();
          else{refresh();checkpoint();notify('Your preview is ready. It will appear at the scheduled time.')}
          break;
        }
        if(!['waiting','working'].includes(status.phase))throw Error('answer');
        phase('building');attempts=0;
        await pausePoll(job,round++<3?950:2300);
      }catch(e){
        if(preview!==job)return;
        if(!job.terminal&&command==='preview'&&e.message==='rate'&&!waitedForRate){
          waitedForRate=true;phase('waiting');await pausePoll(job,4700);command='status';continue;
        }
        if(job.terminal||!['network','delivery','not_ready','unavailable'].includes(e.message)||++attempts>3)throw e;
        phase('checking');command='status';
        await pausePoll(job,900*Math.pow(2,attempts-1));
      }
    }
  }catch(err){
    if(preview!==job)return;
    clearJob(job);
    if(!job.terminal&&['network','unavailable','delivery','busy','rate','not_ready','absent'].includes(err.message)){
      recovery=job;
      if(err.message==='absent')job.submitted=false;
      job.mayResume=job.submitted&&!job.autoChecked&&['network','delivery','not_ready','unavailable'].includes(err.message);
      t.issue=err.message==='absent'?startNote:err.message==='rate'||err.message==='busy'?notices[err.message]:
        'I couldn’t confirm delivery. Check preview looks for the existing image without starting a new one.';
    }else{
      t.issue='Preview unavailable. '+(notices[err.message]||notices.image)+' Your written brief is still here.';
      if(err.message==='thread_limit'||err.message==='demo_limit')remainingImages=0;
    }
    if(queued){const saved=queued;queued=null;restoreInput(saved)}
    refresh();checkpoint();notify(t.issue);return;
  }
  if(queued&&!preview){
    const next=queued;queued=null;restoreInput(next);
    if(allowed)send();
  }
}
function resumeDelivery(){
  if(!document.hidden&&navigator.onLine!==false&&recovery?.submitted&&recovery.mayResume&&!recovery.autoChecked&&!preview&&!working&&session){
    recovery.autoChecked=true;
    retryPreview();
  }
}
function retryPreview(){
  if(!recovery||working||preview||!session||needsOriginal())return;
  const j=recovery;recovery=null;
  const job={request:j.request,reference:j.reference,turn:j.turn,picture:j.picture,started:j.started,
    phase:j.submitted?'checking':'intro',submitted:j.submitted,autoChecked:!!j.autoChecked,controller:newRequests()};
  delete job.turn.issue;
  preview=job;job.clock=setInterval(stepClock,1000);refresh();
  fetchPreview(job,!!j.submitted);
}
function previewDetails(t,photoMode){
  return {photoHash:chatState().photo||'',photoMode:photoMode||'',metal:spec?.metal||'',title:latestName(),desc:[spec?.piece,spec?.metal,spec?.construction].filter(Boolean).join(' · ')||'Custom jewelry concept',message:t.message};
}
function startPreview(t,turn){
  const job={turn:t,started:Date.now(),phase:'intro',controller:newRequests(),submitted:false,
    request:crypto.randomUUID(),reference:turn.reference,picture:previewDetails(t,turn.photoMode)};
  preview=job;
  job.cue=setTimeout(()=>{
    if(preview!==job)return;
    t.cue=turn.reference?'Let me show you how that change looks.':'Let me put together a visual of what we’ve discussed.';
    notify(t.cue);thread();checkpoint();
  },780);
  job.clock=setInterval(stepClock,1000);
  job.start=setTimeout(()=>{
    if(preview!==job)return;
    job.phase='building';refresh();fetchPreview(job,false);
  },1550);
}
async function send(){
  if(working||!allowed||reading||queued)return;
  const box=el('message'),message=box.value.trim(),file=attached;
  if(!message&&!file)return;
  if(/\b(?:sk-|ghp_|xox[bap]-)[a-zA-Z0-9_-]{9,}|[\w.+-]+@[\w-]+\.[a-z]{2,}|(?:\d[ ().-]*){9,}|\b(?:https?|data):|www\./iu.test(message)||pass&&message.replace(/[\s-]/g,'').toUpperCase().includes(pass)){
    announceError(notices.private);return;
  }
  if(!pass){accessDialog(!!savedChat());return}
  announceError('');
  if(preview?.phase==='ready')revealPreview();
  if(preview){
    queued={message,file};box.value='';removePicture();autosize();thread();checkpoint();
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
    const photo=file||latestReference()?.file;
    const state=chatState();
    if(!photo&&(state.photo||state.history.some(h=>h.sharedJewelryReference)))throw Error('missing_photo');
    const input=file?{attachment:file}:photo?{reference:photo}:{};
    const turn=await request('turn',{id:session.id,state:session.state,request:crypto.randomUUID(),message,...input},pass,handle);
    if(activeRequest!==handle)return;
    if(typeof turn.reply!=='string'||turn.model!=='gpt-6.3-astra')throw Error('answer');
    const returned=JSON.parse(turn.state.payload);
    if(photo&&(turn.source!=='photo'||returned.photo!==await sourceHash(photo)))throw Error('missing_photo');
    if(activeRequest!==handle)return;
    if(file){t.photoHash=returned.photo;if(current())stale=true}
    session.state=turn.state;t.answer=turn.reply;updateBalance(turn);recovery=null;
    if(turn.spec){spec=turn.spec;if(turn.action!=='decline'){reviewed=false;checks.clear()}}
    notify(t.answer);
    if(turn.render){
      stale=true;
      if(remainingImages<=0)t.issue='The preview allowance is used. Your written design is in the brief.';
      else startPreview(t,turn);
    }
    checkpoint();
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

const fields=[['piece','Piece'],['metal','Metal'],['stones','Stones'],['construction','Construction'],['finish','Finish'],['fit','Size & fit'],['personalization','Engraving & accents'],['budget','Budget'],['timing','Timing']];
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
    ...(latestReference()?['Reference photo — '+referenceMode()+'. Image omitted from this file.']:[]),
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
    (latestReference()?'<button type="button" class="ref-summary" data-action="sent-reference" data-value="'+latestReference().number+'"><img src="'+imageSrc({data:latestReference().file})+'" alt=""><span>Buyer’s reference<small>'+html(referenceMode())+'</small></span>'+icon('expand')+'</button>':'')+
    (referenceFor(photo)?'<div class="brief-compare">'+referenceAction(photo,images.length-1)+'</div>':'')+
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
  discardSaved();recovery=null;el('resume-note').hidden=true;restoreMode=false;
  stopActivity();
  closeDialog();turns=[];images=[];spec=null;checks.clear();session=null;pending='';reviewed=false;stale=false;allowed=7;remainingImages=4;
  el('message').value='';el('toast').hidden=true;announceError('');removePicture();switchView(false);refresh();notify('New conversation');
}
function requestReset(){
  if(!savedChat()&&!turns.length&&!attached&&!reading&&!el('message').value){reset();return}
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
    case 'restore-photo':if(needsOriginal()&&!working&&!reading)recoverPicker.click();break;
    case 'recover':retryPreview();break;
    case 'resume':accessDialog(true);break;
    case 'discard':requestReset();break;
    case 'reveal':revealPreview();break;
    case 'unqueue':{const old=queued;queued=null;restoreInput(old);thread();checkpoint();el('message').focus();break}
    case 'example':compare(true);break;
    case 'showExample':inspect(original,'Oval solitaire',prompt);break;
    case 'compare':compare(false,v?Number(v):images.length-1);break;
    case 'compare-photo':comparePhoto(v?Number(v):images.length-1);break;
    case 'inspect-original':case 'inspect-edit':inspectPair(Number(v),k==='inspect-original');break;
    case 'zoom':{
      const pic=v?images[Number(v)]:current();if(pic)inspect(imageSrc(pic),pic.title,pic.desc,true);break;
    }
    case 'review':
      if(spec&&!working&&!preview){reviewed=true;checkpoint();renderBrief();window.scrollTo({top:0,behavior:'instant'});toast('Handoff simulated. Nothing sent.')}break;
    case 'save':saveBrief();break;
    case 'copy':copyBrief();break;
  }
});
document.addEventListener('change',e=>{
  if(e.target.matches('input[name="pace"]')){
    pace=e.target.value==='120000'?120000:0;
    if(preview){stepClock();refresh()}checkpoint();
    return;
  }
  if(!e.target.matches('[data-task]'))return;
  const i=+e.target.dataset.task;checks[e.target.checked?'add':'delete'](i);
  el('count').textContent=(tasks().length-checks.size)+' open';checkpoint();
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
    const saved=restoreMode?await readSaved(code):null;
    if(!submit.isConnected||signIn!==handle)return;
    if(restoreMode&&!saved)throw Error('saved');
    if(!opened.turns&&!saved)throw Error('demo_limit');
    session=opened;pass=code;updateBalance(opened);
    signIn=null;working=false;closeDialog();
    if(saved){restoreMode=false;restoreChat(saved,opened);return}
    send();
  }catch(err){
    if(!submit.isConnected||signIn!==handle)return;
    signIn=null;working=false;status.textContent=notices[err.message]||notices.network;input.focus();
    submit.disabled=false;submit.textContent=restoreMode?'Resume chat':'Start designing';controls();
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
window.addEventListener('pagehide',()=>{stopActivity();pass='';session=null;attached='';turns=[];images=[];spec=null;recovery=null});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){stepClock();preview?.wake?.();resumeDelivery()}});
window.addEventListener('online',()=>{preview?.wake?.();resumeDelivery()});
thread(false);board();controls();showSaved();
