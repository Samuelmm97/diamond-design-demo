'use strict';
const $=sel=>document.querySelector(sel);
const escapeText=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=k=>'<svg aria-hidden="true"><use href="#'+k+'"/></svg>';
const btn=(act,caption,cls='pill',value='')=>'<button type="button" class="'+cls+'" data-act="'+act+'" data-value="'+escapeText(value)+'">'+caption+'</button>';
let state=fresh();
let view='customer';
let example={...defaults.ring};
let sample=sampleLead();
let usingSample=false;
let toastTimer;
let editingExample=false;
const thread=$('#thread');
const input=$('#message');
const dialog=$('#dialog');
const swatch=v=>'<i class="swatch '+v+'" aria-hidden="true"></i>';
const imageTag=(path,alt='')=>'<img src="'+path+'" alt="'+escapeText(alt)+'" draggable="false">';
const bubble=(text,role='')=>'<p class="bubble '+role+'">'+escapeText(text)+'</p>';
const starters=[
  ['ring','Planning a proposal','I’d love an oval engagement ring in yellow gold with a low profile, under $2,500.'],
  ['pendant','A birthday gift','I’m looking for an emerald-cut pendant in rose gold for a birthday in 6 weeks.'],
  ['studs','An everyday pair','I want round white gold studs for everyday wear. My budget is $1,500.']
];

function progress() {
  const k=stage(state);
  const step=fields.indexOf(k);
  const title=state.handed?'Handed off':k==='review'?'Review':label(k);
  $('#stage').innerHTML='<div class="stage-label"><strong>'+title+'</strong>'+(step<0?'':(step+1)+' of '+fields.length)+'</div><div class="steps" aria-hidden="true">'+
    fields.map(f=>'<i class="'+(f===k?'current':state.data[f]?'done':'')+'"></i>').join('')+'</div>';
  $('#mobile-preview').innerHTML=(customPiece(state.data)?icon('list'):imageTag(fileFor(state.data.piece?state.data:example)))+icon('expand');
}
function choices(k,d) {
  const values=options(k,d);
  const tiles=['piece','shape','setting'].includes(k);
  const items=values.map(value=>{
    let display=escapeText(label(value));
    if (tiles) {
      const picture=k==='shape' ? './assets/cut-'+value+'-solitaire-yellow.webp' : fileFor(k==='piece'?defaults[value]:{...d,setting:value});
      display=imageTag(picture)+'<span>'+display+'</span>';
    }
    if (k==='metal') display=swatch(value)+display;
    return btn('pick',display,tiles?'tile':'pill',value);
  }).join('');
  return '<div class="choices '+(tiles?'tiles':'')+(tiles&&values.length===4?' four':'')+'">'+items+'</div>'+
    '<div class="subrow">'+btn('help',icon('star')+'Help me choose','guide-link')+
    (k==='piece' ? btn('starters',icon('speak')+'Try a sample message','guide-link') : btn('pick','Leave open','guide-link','open'))+
    (state.turns.at(-1)?.offerHuman?btn('human','Ask a jeweler','guide-link'):'')+
    (state.edit?btn('cancelEdit','Cancel edit','guide-link'):'')+'</div>';
}
function board(d,large=false) {
  const c=concept(d.piece?d:example);
  const partial=Object.keys(c).some(k=>d[k]!==c[k]);
  const starter=!d.piece;
  if (customPiece(d)) return '<div class="blank-art">'+icon('gem')+'</div><div class="board-copy"><div class="kicker">Custom concept</div><h2 class="display" id="'+(large?'modal-title':'custom-heading')+'">A jeweler’s sketch</h2><p class="body-copy">This piece is outside the render collection. Your notes will guide the jeweler’s first sketch.</p>'+btn('review',icon('list')+'Review design brief','primary')+'</div>';
  const visual='<div class="visual">'+imageTag(fileFor(c),conceptName(c)+' in '+label(c.metal)+' · concept render')+
    (!large ? '<button type="button" class="photo" aria-label="Enlarge design concept" data-act="preview"></button>':'')+
    '<div class="visual-bar"><span class="badge">'+icon('gem')+(starter?'Example design':'Concept preview')+'</span>'+
    (!large ? btn('preview',icon('expand')+'<span class="sr">View larger</span>','expand'):'')+'</div></div>';
  const descriptor=starter?'Start here or build your own in the chat.':hasCustomVisual(d)?'Closest example only. Custom details need a jeweler’s sketch.':partial?'Open details use example choices in this preview.':'A concept only. Size and fit need a jeweler’s review.';
  const handoff=stage(state)==='review'&&!state.handed&&(state.data.piece||state.requestedHuman);
  const footer=handoff?btn('handoff',icon('shop')+'Simulate jeweler handoff','primary'):starter?btn('useDesign','Start with this design','primary'):(state.handed?btn('seller',icon('shop')+'View jeweler brief','primary'):btn('review',icon('list')+'Review design brief','secondary'));
  return visual+'<div class="board-copy"><div class="kicker">Lab-grown diamond'+(c.piece==='studs'?'s':'')+'</div>'+
    '<h2 class="display" '+(large?'id="modal-title"':'')+'>'+escapeText(conceptName(c))+'</h2><p class="body-copy">'+descriptor+'</p>'+
    '<div class="spec-grid">'+['shape','setting','metal'].map(k=>btn('edit','<span class="label">'+label(k)+'</span><strong>'+(k==='metal'?swatch(c[k]):'')+escapeText(label(c[k]))+' '+icon('drop')+'</strong>','spec',k)).join('')+'</div>'+footer+
    (large&&state.previous&&!customPiece(state.previous)?btn('compare','Compare with previous','text-button'):'')+'</div>';
}
function draw() {
  progress();
  $('#concept').innerHTML=board(state.data);
  const k=stage(state);
  let html='<div class="turn">'+bubble('Hi, I’m Lia. I’ll help you design a piece with lab-grown diamonds and put together a brief for a jeweler.')+bubble(question('piece',{}))+'</div>';
  for (const turn of state.turns) {
    const latest=turn===state.turns.at(-1);
    html+='<div class="turn">'+(turn.text?bubble(turn.text,'mine'):'')+(turn.reply?bubble(turn.reply):'')+
      (latest&&turn.preview&&k!=='review'?previewStrip(state.data):'')+
      (turn.ask&&(!latest||k!=='review')?bubble(turn.ask):'')+'</div>';
  }
  html+=k==='review'?reviewCard():choices(k,state.data);
  thread.innerHTML=html;
  $('#send-brief').hidden=!(k==='review'&&!state.handed&&(state.data.piece||state.requestedHuman));
  scrollToReply();
  $('#live').textContent=(state.turns.at(-1)?.reply||'')+' '+(state.handed?'':question(k,state.data));
  input.placeholder=state.handed?'Refine your design…':k==='review'?'Add a detail or ask for a change…':'Message Lia…';
}

function scrollToReply() {
  if (!state.turns.length) {
    thread.scrollTop=0;
    return;
  }
  const anchor=thread.querySelector('.review-card');
  const last=[...thread.querySelectorAll('.turn')].at(-1);
  const final=state.handed?anchor:(anchor||last);
  const top=final?.getBoundingClientRect().top-thread.getBoundingClientRect().top+thread.scrollTop;
  if (!final) {thread.scrollTop=thread.scrollHeight;return;}
  const preferred=Math.min(Math.max(0,top-12),thread.scrollHeight-thread.clientHeight);
  thread.scrollTop=(stage(state)==='review'||thread.scrollHeight-top>thread.clientHeight+55)?preferred:thread.scrollHeight;
}
function previewStrip(d) {
  return '<div class="preview-strip">'+btn('preview',imageTag(fileFor(d))+'<span><strong>'+escapeText(conceptName(d))+'</strong><small>'+escapeText(label(concept(d).metal))+' · View concept</small></span>'+icon('expand'),'strip-button')+
    (state.previous&&!customPiece(state.previous)?btn('compare','Compare','text-button'):'')+'</div>';
}
function fieldGrid(s,editable=false) {
  const d=s.data;
  return '<div class="field-grid">'+fields.map(k=>{
    const value=described(d[k])?label(d[k]):(d[k]?'Ask jeweler':'Open');
    const content='<span>'+escapeText(fieldLabel(k,d))+'</span><strong class="'+(described(d[k])?'':'undecided')+'">'+escapeText(value)+'</strong>';
    return editable?btn('edit',content+icon('edit'),'fact',k):'<div class="fact">'+content+'</div>';
  }).join('')+'</div>';
}
function customerNotes(s,editable=false) {
  return [['notes','Design notes'],['questions','Buyer questions']].map(([key,title])=>{
    if(!s[key].length)return '';
    return '<div class="notes"><h3>'+title+'</h3>'+s[key].map((note,i)=>'<div class="note"><p>'+escapeText(note)+'</p>'+
      (editable?btn('remove',icon('close')+'<span class="sr">Remove '+title.toLowerCase()+' item '+(i+1)+'</span>','remove',key+'-'+i):'')+'</div>').join('')+'</div>';
  }).join('');
}
function reviewCard() {
  const s=state,d=s.data;
  if (s.handed) return '<section class="review-card success"><div class="kicker">'+icon('check')+' Demo handoff</div><h3 class="display">Ready for review</h3>'+
    (!customPiece(d)?previewStrip(d):'')+btn('seller',icon('shop')+'View jeweler brief','primary')+btn('reopen','Edit the design','text-button')+'</section>';
  const missing=fields.filter(k=>!d[k]);
  const open=fields.filter(k=>!described(d[k]));
  const intro=s.requestedHuman?'You asked for a person. The jeweler can help with open details.':open.length?(open.length===1?'1 detail is':open.length+' details are')+' open for the jeweler.':'Tap a detail to refine it or add a note below.';
  return '<section class="review-card"><div class="kicker">Quote request · Demo</div><h3 class="display">Your design brief</h3>'+
    (d.piece&&!customPiece(d)?previewStrip(d):'')+
    (hasCustomVisual(d)?'<p class="body-copy">Custom details need a jeweler’s sketch. The image is a reference only.</p>':'')+
    '<p class="body-copy">'+intro+'</p>'+fieldGrid(s,true)+customerNotes(s,true)+
    '<div class="review-actions">'+(missing.length?btn('continue','Continue designing',d.piece?'secondary':'primary'):'')+
    (d.piece||s.requestedHuman?btn('handoff',icon('shop')+'Simulate jeweler handoff','primary inline-handoff'):'')+'</div>'+
    '<p class="notice">No order or message is sent. A jeweler must confirm the design, quote and timing.</p></section>';
}
function modal(html,cls='') {
  dialog.className=cls;
  dialog.innerHTML=btn('close',icon('close')+'<span class="sr">Close</span>','close')+html;
  if (!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
  dialog.querySelector('.close').focus({preventScroll:true});
}
function closeModal() {
  if (dialog.open)dialog.close();
  dialog.innerHTML='';
}
function showPreview() {
  modal(board(state.data,true),'picture');
}
function compare() {
  if(!state.previous)return;
  modal('<div class="modal-pad"><div class="kicker">Concept renders</div><h2 id="modal-title" class="display">Compare designs</h2>'+
    '<div class="comparison">'+[state.previous,state.data].map((d,i)=>'<figure>'+imageTag(fileFor(d),conceptName(d))+'<figcaption><strong>'+(i?'Current':'Previous')+'</strong><p>'+escapeText(conceptName(d))+'</p><p>'+escapeText(label(concept(d).metal))+'</p></figcaption></figure>').join('')+'</div>'+
    '<p class="body-copy">These are visual references. Custom details, size and fit need a jeweler’s review.</p>'+
    '<div class="modal-actions">'+btn('close','Keep current','primary')+btn('revert','Use previous look','secondary')+'</div></div>','wide');
}
function editExample(k) {
  editingExample=k;
  const choices=options(k,example).map(v=>{
    const d={...example,[k]:v};
    return btn('setExample',imageTag(fileFor(d))+'<span>'+escapeText(label(v))+'</span>','tile',v);
  }).join('');
  modal('<div class="modal-pad"><div class="kicker">Example ring</div><h2 class="display" id="modal-title">Choose a '+label(k).toLowerCase()+'</h2><div class="choices tiles '+(options(k,example).length===4?'four':'')+'">'+choices+'</div>'+
    '<p class="body-copy">Use the example as a starting point when you’re ready.</p></div>','wide');
}
function info() {
  modal('<div class="modal-pad"><div class="kicker">Demo mode</div><h2 class="display" id="modal-title">Try both sides</h2>'+
    '<p>In <b>Customer</b>, tap a design or type an idea. Try “an oval ring in rose gold for under $2,000.” Change a detail, then review the brief.</p>'+
    '<p>Switch to <b>Jeweler</b> at any time to see the request, open questions and a suggested reply. You can also explore an example.</p>'+
    '<p class="body-copy">Lia uses scripted responses and original concept renders. All conversation data stays in this tab. Reloading clears it. No live AI, messaging, payments or orders are connected.</p>'+
    btn('close','Try the demo','primary')+'</div>');
}
function sampleMessages() {
  modal('<div class="modal-pad"><div class="kicker">Try a scenario</div><h2 id="modal-title" class="display">Pick a first message</h2>'+
    '<p class="body-copy">Choose a sample to send in this chat, then make it your own.</p><div class="starter-list">'+
    starters.map(([piece,name,text],i)=>btn('startSample',imageTag(fileFor(defaults[piece]))+'<span><strong>'+name+'</strong>'+escapeText(text)+'</span>','starter',String(i))).join('')+
    '</div></div>','wide');
}
function confirmReset() {
  modal('<div class="modal-pad"><div class="kicker">New consultation</div><h2 class="display" id="modal-title">Start over?</h2>'+
    '<p>This clears the conversation and its jeweler brief from this tab.</p><div class="modal-actions">'+btn('clear','Start fresh','primary')+btn('close','Keep designing','secondary')+'</div></div>');
}
function toast(text) {
  const notice=$('#toast');
  clearTimeout(toastTimer);
  notice.textContent=text;notice.hidden=false;
  toastTimer=setTimeout(()=>{notice.hidden=true;},2600);
}
function leadStatus(s) {return s.handed?'Ready for review':s.requestedHuman?'Human help requested':'Draft in progress';}
function sellerState() {return usingSample?sample:state;}
function nextSteps(s) {
  const d=s.data;
  const actions=outstanding(s);
  return uniq([...actions,
    'Review the stone options, grading reports, setting and fit with the buyer.',
    'Prepare an itemized quote'+(described(d.budget)?' against the buyer’s budget.':' after the budget is agreed.'),
    'Confirm the design and estimated timeline with the buyer before proceeding.'
  ]);
}
function suggestedReply(s) {
  const d=s.data;
  const piece=customPiece(d)?'custom piece':cleanPiece(d);
  const buyerLine=piece==='studs'?'your studs':'your '+piece;
  const priority=!described(d.fit)?({ring:'Do you know the ring size, including the sizing system?',pendant:'Would you like a chain included, and if so, what length?',studs:'Do you have a preferred earring back?',other:'Do you have a sketch or approximate measurements?'})[d.piece]:
    !described(d.budget)?'What total budget would you be comfortable with?':
    !described(d.timing)?'Is there a date you need it by?':
    !described(d.shape)?'Would you like me to compare two stone shapes for you?':
    d.piece==='studs'&&/\d/.test(d.scale||'')&&!/total|cttw|ctw|each|per ear|per stud|combined/i.test(d.scale)?'Is that target weight per ear or for the pair?':
    'Would you like to compare two options before we finalize the design?';
  return 'Hi Avery, thanks for sharing your ideas for '+buyerLine+'. I’ll check '+(s.questions.length?'your questions and ':'')+'what’s possible'+(described(d.budget)?' within your budget':'')+' before quoting a price or timeline. '+(priority||'What would you like to make?');
}
function textBrief(s) {
  const d=s.data;
  return ['DIAMOND STUDIO · SIMULATED QUOTE REQUEST',leadStatus(s),'Fictional buyer · Avery L. · avery@example.com','','LAB-GROWN DIAMOND CONCEPT',
    ...fields.map(k=>fieldLabel(k,d)+' — '+(described(d[k])?label(d[k]):'Open')),
    ...(s.notes.length?['','DESIGN NOTES',...s.notes.map(t=>'• '+t)]:[]),
    '','JEWELER CHECKLIST',...nextSteps(s).map((t,i)=>(s.checked.has(i)?'[x] ':'[ ] ')+t),
    '','DRAFT REPLY',suggestedReply(s),'','Demo only. No price, stone, availability or delivery date has been confirmed. Nothing has been sent.'].join('\n');
}
async function copyBrief() {
  const text=textBrief(sellerState());
  try {
    await navigator.clipboard.writeText(text);
    toast('Demo brief copied');
  } catch {
    modal('<div class="modal-pad"><h2 class="display" id="modal-title">Copy the brief</h2><p class="body-copy">Select and copy this text on your device.</p><textarea aria-label="Jeweler brief" readonly>'+escapeText(text)+'</textarea></div>');
    dialog.querySelector('textarea').select();
  }
}
function renderSeller() {
  const s=sellerState();
  const d=s.data;
  const all=nextSteps(s);
  const none=!d.piece&&!s.notes.length&&!s.turns.length;
  const lead='<div class="lead-head"><div class="initials">AL</div><div><h3>Avery L.</h3><div class="body-copy">avery@example.com · Fictional buyer</div></div></div>';
  const summary=none?'Start with a design':'Jeweler brief';
  const heading='<header class="seller-header"><div><div class="kicker">'+(usingSample?'Completed example':'Current consultation')+'</div><h2 class="display">'+summary+'</h2></div>'+
    '<div class="seller-controls">'+btn('example',usingSample?'Show current chat':'See a finished example','pill')+
    (!none?btn('copy',icon('copy')+'Copy brief','primary'):'')+'</div></header>';
  if(none) {
    $('#jeweler').innerHTML=heading+'<section class="sheet empty"><div>'+imageTag(fileFor(defaults.ring),'Example oval solitaire')+'</div><div><h3 class="display">See what a jeweler gets</h3><p class="body-copy">The buyer’s selections, budget and questions will appear here as they chat. You can explore a completed example without changing the conversation.</p>'+btn('customer','Back to the chat','primary')+'</div></section>';
    return;
  }
  const picture=d.piece&&!customPiece(d)?'<div class="seller-picture">'+imageTag(fileFor(d),conceptName(d))+'<span class="badge">'+icon('gem')+(hasCustomVisual(d)?'Closest example':'Concept only')+'</span></div>':'';
  const brief='<section class="sheet summary">'+picture+'<div class="section-pad">'+lead+'<div class="seller-title"><h3>Design details</h3><span class="state">'+leadStatus(s)+'</span></div>'+
    '<p class="body-copy">Lab-grown diamond · '+(hasCustomVisual(d)?'Custom details require a sketch':'Visual reference only')+'</p>'+fieldGrid(s)+customerNotes(s)+'</div></section>';
  const tasks='<section class="sheet todo section-pad"><div class="seller-title"><h3>Before quoting</h3><span id="remaining">'+(all.length-s.checked.size)+' open</span></div>'+
    '<p class="body-copy">Review these points with the buyer. Checks apply only to this demo.</p><ul class="check-list">'+all.map((t,i)=>'<li><label><input type="checkbox" data-check="'+i+'" '+(s.checked.has(i)?'checked':'')+'><span>'+escapeText(t)+'</span></label></li>').join('')+'</ul></section>';
  const draft='<section class="sheet section-pad draft"><div class="seller-title"><h3>Suggested reply</h3><span class="state">Unsent</span></div><p class="bubble">'+escapeText(suggestedReply(s))+'</p><p class="body-copy">A jeweler would review and send this personally.</p></section>';
  const banner='<div class="lead-stats sheet">'+[['Budget target',d.budget],['Requested timing',d.timing],['Design status',s.handed?'Buyer reviewed':'Not handed off']].map(([name,val])=>'<div><span>'+name+'</span><strong>'+escapeText(described(val)?label(val):'Open')+'</strong></div>').join('')+'</div>';
  $('#jeweler').innerHTML=heading+banner+brief+'<div class="seller-stack">'+tasks+draft+btn('customer',icon('speak')+'Back to the chat','secondary')+'<p class="notice">Simulated lead · No live customer data or outgoing messages</p></div>';
}
function selectView(v) {
  view=v;
  $('#buyer').hidden=v!=='customer';
  $('#jeweler').hidden=v!=='seller';
  for(const tab of document.querySelectorAll('nav button'))tab.setAttribute('aria-pressed',String(tab.dataset.act===view));
  if (v==='seller') {usingSample=false;renderSeller();}
  else draw();
  window.scrollTo(0,0);
}
function reset() {
  state=fresh();example={...defaults.ring};sample=sampleLead();usingSample=false;
  editingExample=false;
  input.value='';$('.send').disabled=true;
  selectView('customer');
}
function act(action,value) {
  if (dialog.open)closeModal();
  switch (action) {
    case 'pick':pick(state,value);break;
    case 'help':chooseHelp(state);break;
    case 'starters':return sampleMessages();
    case 'startSample':converse(state,starters[Number(value)][2]);break;
    case 'human':showBrief(state,'I’d like a jeweler to review this.',true);break;
    case 'useDesign':revise(state,{...example},'Let’s start with the '+conceptName(example)+' in '+label(example.metal).toLowerCase()+'.','I’ll use that design as a starting point. You can change it anytime.');break;
    case 'preview':return showPreview();
    case 'compare':return compare();
    case 'revert': {
      const back=state.previous;
      if(!back)return;
      const updates={};
      for(const key of ['piece','shape','setting','metal'])updates[key]=back[key];
      revise(state,updates,'I prefer the previous look.','I’ve restored the previous design. Any unanswered choices are still open.');break;
    }
    case 'edit':
      if(!state.data.piece && ['shape','metal','setting'].includes(value) && stage(state)!=='review')return editExample(value);
      startEdit(state,value);break;
    case 'setExample':example[editingExample]=value;editingExample=false;draw();return showPreview();
    case 'cancelEdit':state.edit=null;logTurn(state,'Let’s keep it as it was.','No changes made.');break;
    case 'continue':resume(state);break;
    case 'handoff':confirmHandoff(state);break;
    case 'review':if(stage(state)!=='review')showBrief(state);break;
    case 'reopen':state.handed=false;state.review=true;logTurn(state,'I’d like to change a detail.','Your brief is open for edits.');break;
    case 'remove':{
      const [key,index]=value.split('-');state[key].splice(Number(index),1);state.checked.clear();break;
    }
    case 'seller':case 'customer':return selectView(action);
    case 'example':usingSample=!usingSample;renderSeller();return;
    case 'copy':return copyBrief();
    case 'reset':return confirmReset();
    case 'clear':return reset();
    case 'about':return info();
    case 'close':return;
    default:return;
  }
  draw();
}
document.addEventListener('click',event=>{
  const button=event.target.closest('button[data-act]');
  if(!button||button.disabled)return;
  const keyboard=event.detail===0;
  const hadDialog=dialog.open;
  act(button.dataset.act,button.dataset.value);
  if (keyboard&&!dialog.open&&!button.isConnected) {
    const next=view==='seller'?$('#jeweler button'):thread.querySelector('.choices button,.review-card button');
    (next||input).focus({preventScroll:true});
  }
  if(hadDialog&&!dialog.open&&!keyboard&&view==='customer')requestAnimationFrame(scrollToReply);
});
$('#jeweler').addEventListener('change',event=>{
  if(!event.target.hasAttribute('data-check'))return;
  const s=sellerState(),i=Number(event.target.dataset.check);
  if(event.target.checked)s.checked.add(i);else s.checked.delete(i);
  $('#remaining').textContent=(nextSteps(s).length-s.checked.size)+' open';
});
dialog.addEventListener('click',event=>{
  if(event.target!==dialog)return;
  const r=dialog.getBoundingClientRect();
  if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeModal();
});
input.addEventListener('input',()=>{$('.send').disabled=!input.value.trim();});
$('#compose').addEventListener('submit',event=>{
  event.preventDefault();
  const text=input.value.trim();
  if(!text)return;
  input.value='';$('.send').disabled=true;
  converse(state,text);draw();
  if(!matchMedia('(pointer: coarse)').matches)input.focus({preventScroll:true});else input.blur();
});
draw();
