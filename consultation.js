'use strict';

const fields = ['piece', 'shape', 'setting', 'metal', 'scale', 'fit', 'budget', 'timing'];
const names = {
  piece: 'Piece', shape: 'Shape', setting: 'Setting', metal: 'Metal',
  scale: 'Stone size', fit: 'Fit', budget: 'Budget', timing: 'Timeline',
  review: 'Review', notes: 'Design notes',
  ring:'Ring', pendant:'Pendant', studs:'Studs', other:'Custom piece',
  oval:'Oval', round:'Round', emerald:'Emerald', pear:'Pear',
  solitaire:'Solitaire', pave:'Pavé', bezel:'Bezel', halo:'Halo',
  yellow:'Yellow gold', rose:'Rose gold', white:'White gold', platinum:'Platinum',
  open:'Ask the jeweler', 'No deadline':'No deadline'
};
const defaults = {
  ring: {piece:'ring', shape:'oval', setting:'solitaire', metal:'yellow'},
  pendant:{piece:'pendant', shape:'emerald', setting:'bezel', metal:'yellow'},
  studs:{piece:'studs', shape:'round', setting:'solitaire', metal:'white'}
};
const fitNames = {ring:'Ring size', pendant:'Chain length', studs:'Backs', other:'Measurements'};
const hints = {
  shape:'An oval looks long and soft. Round has a classic sparkle. Emerald has clean, mirror-like facets. Pear has a tapered tip.',
  setting:'A solitaire puts one stone in focus. A bezel wraps it in a metal rim. A halo adds a border of smaller diamonds.',
  metal:'Yellow gold feels warm, white gold looks cool and bright, and rose gold adds a soft blush.',
  scale:'Carat measures weight. Two stones with the same weight can look different in size, so the jeweler should also compare their face-up measurements.',
  budget:'Pick a comfortable total for the whole piece. It’s a target for the jeweler, never a quoted price.',
  timing:'Use the date you need it in hand. The jeweler will check design, sourcing and delivery time.'
};
const label = v => Object.hasOwn(names, v) ? names[v] : (v || 'Undecided');
const fieldLabel = (k,d) => k === 'fit' ? fitNames[d.piece] || 'Fit' : label(k);
const preset = d => defaults[d.piece] || defaults.ring;
function concept(d) {
  const ref = preset(d);
  const result = {};
  for (const key of Object.keys(ref)) {
    let value = d[key];
    if (value === 'platinum') value = 'white';
    result[key] = options(key, d).includes(value) ? value : ref[key];
  }
  return result;
}
function fileFor(d) {
  const {piece,shape,setting,metal} = concept(d);
  return './assets/'+[piece,shape,setting,metal].join('-')+'.webp';
}
function conceptName(d) {
  const ref=concept(d);
  return [label(ref.shape), label(ref.setting).toLowerCase(), label(ref.piece).toLowerCase()].join(' ');
}
function options(k,d) {
  switch (k) {
    case 'piece':return ['ring','pendant','studs'];
    case 'shape':return ['oval','round','emerald','pear'];
    case 'setting':return d.piece==='ring' ? ['solitaire','pave','halo','bezel'] : ['solitaire','bezel','halo'];
    case 'metal':return ['yellow','white','rose'];
    case 'scale':return d.piece==='studs' ? ['Subtle pair','Everyday sparkle','Bold pair'] : ['Understated','Balanced','Statement'];
    case 'fit':return ({
      ring:['US 5','US 6','US 6.5','US 7','US 8'],
      pendant:['16 inches','18 inches','20 inches','Pendant only'],
      studs:['Push backs','Screw backs','Flat backs']
    })[d.piece] || [];
    case 'budget':return ['Under $1,000','$1,000–$2,500','$2,500–$5,000','$5,000+'];
    case 'timing':return ['Within 2 weeks','In 4–6 weeks','In 2–3 months','No deadline'];
    default:return [];
  }
}
function question(k,d) {
  return ({
    piece:'What would you like to make?',
    shape:d.piece==='studs'?'Which shape do you like for the pair?':'Which diamond shape catches your eye?',
    setting:d.piece==='ring'?'How should we frame the center stone?':'Which setting feels right?',
    metal:'Which metal would you like to try?',
    scale:d.piece==='studs'?'How bold should the pair look? You can also type a target weight per ear.':'How much presence should the diamond have? You can also type a target carat weight.',
    fit:({ring:'What ring size should I note? Type a size or leave it for the jeweler.',pendant:'What chain length do you have in mind?',studs:'Do you have a preference for earring backs?'})[d.piece] || 'Are there any measurements the jeweler should know?',
    budget:'What total budget should the jeweler work with? You can type your own amount in USD.',
    timing:'When would you like to have it in hand?',
    review:'Here’s your design brief. Would you like to change anything before the jeweler reviews it?'
  })[k];
}
function guidance(k,d) {
  if (k==='piece') return 'For a proposal, try a ring. A pendant makes a lovely gift when you don’t know a ring size. Studs are an easy everyday choice.';
  if (k==='setting' && d.piece==='ring') return hints.setting+' Pavé adds small diamonds along the band.';
  if (k==='fit') return ({
    ring:'If it’s a surprise, leave the size open. The jeweler can plan a fitting before making the ring.',
    pendant:'A shorter chain sits nearer the collarbone. For a lower drop, try a longer chain. Fit varies by wearer.',
    studs:'Push backs slide on, screw backs twist into place, and flat backs sit close behind the ear.'
  })[d.piece] || 'The jeweler can help with measurements.';
  return hints[k];
}
function fresh() {
  return {data:{}, notes:[], questions:[], turns:[], checked:new Set(), edit:null, review:false, handed:false};
}
function stage(s) {
  if (s.edit) return s.edit;
  if (s.review || s.handed) return 'review';
  return fields.find(k=>!s.data[k]) || 'review';
}

// A small, local vocabulary lets a buyer provide several details in one turn.
// A visual reference never fills a field unless the buyer actually selects it.
const terms = {
  piece:{
    ring:/\b(?:rings?|engagement|proposal|proposing|wedding band|promise band)\b/i,
    pendant:/\b(?:pendants?|necklaces?|chain necklace|neck piece)\b/i,
    studs:/\b(?:studs?|stud earrings?|earrings?|ear rings?)\b/i,
    other:/\b(?:bracelets?|bangles?|anklets?|brooch(?:es)?|grillz?|cufflinks?|chokers?|hoops?|watches?|charms?|custom piece)\b/i
  },
  shape:{oval:/\bovals?\b/i,round:/\brounds?\b|\bcircular\b/i,emerald:/\bemerald(?:s)?\b/i,pear:/\bpears?\b|\btear[ -]?drops?\b/i},
  setting:{
    solitaire:/\b(?:solitaire|solitare|single stone|plain band|classic prongs?|prongs?)\b/i,
    pave:/\b(?:pav[eé]|diamond band|diamonds (?:on|along) the band)(?![a-z])/i,
    bezel:/\b(?:bezel|metal rim|wraparound)\b/i,
    halo:/\b(?:halo|border of (?:small|tiny) (?:diamonds|stones))\b/i
  },
  metal:{yellow:/\b(?:yellow(?:[ -]+gold)?|yellowgold|yg)\b/i,rose:/\b(?:rose(?:[ -]+gold)?|pink gold|rosegold|rg)\b/i, white:/\b(?:white(?:[ -]+gold)?|whitegold|wg)\b/i,platinum:/\bplatinum\b/i}
};
const unsupportedCut=/\b(cushion|asscher|princess|heart|marquise|marquis|radiant|baguette|trillion|kite|octagon)\b/i;
const customFeatures=/\b(thin|thick|low[ -]?(?:set|profile)|vintage|hidden|engrave\w*|inscription|milgrain|east[ -]west|flush|high[ -]?(?:set|profile)|stack\w*|wide|narrow|petite|taper\w*|delicate|pinky|antique|twisted|band width|matte|brushed|cathedral|double|detailed|claw|knife edge|dome\w*|matching|six prongs|four prongs|basket|filigree|art deco|plaited|floral|dainty|thinner|thicker|sleek|minimal\w*|practical|everyday|snag\w*|surprise|birthday|anniversary|gift|wedding|propos\w*|natural diamond\w*|sapphire\w*|ruby|rubies|allerg\w*|nickel|sensitive|certifi\w*|side stones?|three[ -]stone|rose cut|heirloom|nature|asymmetr\w*|inspi\w*|personaliz\w*|custom motif|[0-9]+(?:\.[0-9]+)?\s*mm|[0-9]+[ ]*k(?:arat)?[ ]+(?:white|yellow|rose|gold))\b/i;
const privateDetails=/(?:\b[\w.+-]+@[\w.-]+\.[a-z]+\b|@[\w-]{3,}|(?:\d[ -]?){12,}|(?:\+?\d{1,2}[-. ]?)?\(?\d{3}\)?[-. ]\d{3}[-. ]\d{4}\b|\b\d{9,}\b|\b(?:sk-|ghp_|github_pat_)[\w-]{7,}|\b(?:my (?:number|address|email|phone) is|api key|password)\b)/i;
const questionPattern=/^\s*(?:what|who|why|is (?:an?|the|this)|how|do (?:you|i)|does|will|when|where|which|help|are|could you explain|can you explain|tell me|explain|compare|would (?:an?|you)|can (?:i|we) afford)\b|\?$/i;
const requestChange=/\b(?:switch|change|swap|replace|show me|[il]et['’]?s|make (?:it|that)|can (?:i|we) (?:see|try|have|get|do|go with)|instead|update|use|try|keep|prefer|want|go with|choose|make the)\b/i;
const uncertain=/^(?:(?:i(?:['’]m| am)? )?(?:don['’]?t know|do not know|not sure|unsure|undecided|no (?:idea|preference)|skip|any|either|ask (?:a |the )?jeweler|leave (?:it )?open|tbd|flexible|you (?:choose|pick|decide)|not yet|not certain|idk|i have no idea))[.! ]*$/i;
const askHuman=/\b(?:human|actual person|someone real|speak (?:with|to)|talk (?:with|to)|real jewel(?:l)?er|hand ?off|connect me|transfer me|send (?:this|it|my brief) to (?:the |a )?jewel(?:l)?er|jewel(?:l)?er (?:please|now)|need a jewel(?:l)?er|request (?:a )?quote)\b/i;
const quoteQuestion=/\b(?:how much|how expensive|price|cost|pricing|quote|afford|discount|shipping|ship it|can (?:it|this) (?:arrive|be ready)|deliver(?:ed|y)?|guarantee|in stock|available|availability|pay(?:ment)?|order now|purchase|buy (?:it|this)|deposit|refund|return policy|warranty)\b/i;
const currency=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2,minimumFractionDigits:0});
const upperFirst=s=>s[0].toUpperCase()+s.slice(1).toLowerCase();
const uniq=list=>Array.from(new Set(list.filter(Boolean)));
const described=(v)=>Boolean(v)&&v!=='open';
const cleanPiece=(d)=>described(d.piece)?label(d.piece).toLowerCase():'piece';
const customPiece=(d)=>d.piece==='other';
function parseBudget(text,field) {
  const source=text.toLowerCase().replace(parseTime(text).toLowerCase(),' ')
    .replace(/\b(?:9|10|14|18|22|24)\s*k(?:t|arat)?\b(?=\s+(?:yellow|white|rose|gold|platinum))/g,'')
    .replace(/\b(?:9|10|14|18|22|24)k\b(?!\s*(?:usd|dollars?|budget|\$))/g, v=>field==='budget'?v:'')
    .replace(/(\d+),(\d{3})\b/g,'$1$2');
  const hasBudget=/\$|\bbudget\b|\bspend\b|\busd\b|\bdollars?\b|\bbucks\b|\bcap\b|\bmax\b|\bprice range\b/.test(source);
  const amount=/((?:at most|maximum(?: of)?|about|around|roughly|under|up to|less than|below|over|above|at least|no more than|no higher than|between|budget(?: is| of)?|max)\s*)?(?:usd\s*|\$\s*)?(\d+(?:\.\d+)?)\s*(k|grand|thousand)?\b(?:\s*(?:to|through|and|[-–—])\s*\$?\s*(\d+(?:\.\d+)?)\s*(k|grand|thousand)?\b)?/gi;
  for (const m of source.matchAll(amount)) {
    const [raw,qual,n,mult,n2,mult2]=m;
    const after=source.slice(m.index+raw.length);
    const before=source.slice(0,m.index);
    if (/^\s*(?:ct\b|carat|mm\b|inch|cm\b|weeks?\b|days?\b|months?\b|years?\b|["”]|karat)/.test(after)) continue;
    const explicit=raw.includes('$')||raw.includes('usd')||/^\s*(?:dollars?|bucks|usd)\b/.test(after);
    const a=Number(n)*(mult||(!mult&&mult2&&Number(n)<100)?1000:1);
    const b=n2?Number(n2)*(mult2?1000:1):0;
    if (!explicit&&(!mult&&!mult2&&field!=='budget'&&!hasBudget&&!qual&&a<1000)) continue;
    if (!explicit&&(a<50||/\b(?:size|by|us|on|before|after)\s*$/i.test(before)&&!qual&&!mult)) continue;
    if (!explicit&&/^\d{4}-\d\d-\d\d/.test(raw+after)) continue;
    if (!explicit&&/^\s*\/\d/.test(after)) continue;
    if (!a||a>1000000||b>1000000) continue;
    if (b&&b>=a) return currency.format(a)+'–'+currency.format(b);
    const prefix=qual?.trim()||'';
    if (/under|below|less than/.test(prefix))return 'Under '+currency.format(a);
    if (/max|at most|up to|no more|no higher/.test(prefix)||/^\s*(?:max(?:imum)?|cap|tops|or less)\b/.test(after))return 'Up to '+currency.format(a);
    if (/above|over|at least/.test(prefix)||/^\s*\+/.test(after))return currency.format(a)+'+';
    return (/around|about|roughly/.test(prefix)?'Around ':'')+currency.format(a);
  }
  return '';
}
function parseTime(s) {
  if (/\b(?:no (?:deadline|rush|hurry|set date)|open timeline|whenever|no hard date|any time|not (?:in )?a (?:rush|hurry))\b/i.test(s)) return 'No deadline';
  const when=s.match(/\b(?:(?:by|for|before|on|in|within|about|around|next|this|early|mid|late|end of)\s+)?(?:\d{4}-\d\d-\d\d|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|(?:\d{1,2}(?:st|nd|rd|th)?\s+)?(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?(?:\s+\d{1,2}(?:st|nd|rd|th)?)?(?:,?\s+\d{4})?|(?:\d{1,3}(?:\s*(?:-|–|to)\s*\d{1,3})?|one|two|three|four|five|six|seven|eight|a|a few|a couple of)\s+(?:(?:business|calendar)\s+)?(?:days?|wks?|weeks?|months?|years?)|christmas|valentine['’]?s(?: day)?|new year['’]?s(?: eve)?|mother['’]?s day|thanksgiving|asap|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|summer|winter|spring|fall|autumn)\b/i)||
    s.match(/\b(?:next|this|within a|in a)\s+(?:weekend|week|month|year)\b/i);
  if (!when) return '';
  if (/^may$/i.test(when[0])&&/\bmay i\b/i.test(s))return '';
  return when[0][0].toUpperCase()+when[0].slice(1);
}
function parseFit(text,piece,field) {
  if (piece==='ring') {
    const m=text.match(/\b(?:ring size|size|us|uk|eu)\s*(?:(?:should be|is|of|about|around)\s+)?(?:(?:us|uk|eu)\s*)?(\d{1,2}(?:\.\d+)?(?:\s+(?:1\/2|1\/4|3\/4))?|[a-z](?:\s?1\/2)?)\b(?!\s*(?:ct|carat|k\b|mm|inches|weeks?))/i)
      || (field==='fit' && text.match(/^\s*(\d{1,2}(?:\.\d+)?(?:\s+(?:1\/2|1\/4|3\/4))?)\s*$/));
    if (m) {
      const system=/\buk\b/i.test(m[0])?'UK':/\beu\b/i.test(m[0])?'EU':/\bus\b/i.test(m[0])?'US':'';
      if (!system&&/[a-z]/i.test(m[1])) return '';
      return (system?system+' ':'Size ')+m[1].toUpperCase();
    }
  }
  if (piece==='pendant') {
    if (/\b(?:no chain|without (?:a )?chain|pendant only|own chain)\b/i.test(text))return 'Pendant only';
    const m=text.match(/\b(\d{1,3}(?:\.\d+)?)\s*[- ]?(inches\b|in\b|inch\b|cm\b|["”])/i);
    if (m) return m[1]+(m[2].toLowerCase()==='cm'?' cm':' inches');
    if (field==='fit'&&/^\d{2}$/.test(text))return text+' (confirm unit)';
  }
  if (piece==='studs') {
    if (/\b(?:screw|threaded|twist)[ -]?(?:backs?)?\b/i.test(text)) return 'Screw backs';
    if (/\b(?:push|friction|butterfly)[ -]?(?:backs?)?\b/i.test(text)) return 'Push backs';
    if (/\bflat[ -]?backs?\b/i.test(text))return 'Flat backs';
  }
  return '';
}
function parseScale(text,piece) {
  const m=text.match(/\b(?:(?:about|around|roughly|under|over|at least|up to)\s+)?(?:\d+(?:\.\d+)?(?:\s*(?:[-–]|to)\s*\d+(?:\.\d+)?)?|half (?:a )?|one|two|three|four|five)[\s-]*(?:ctw|cttw|cts?|carats?)\b(?:\s*(?:each|per ear|per stud|total(?: weight)?|combined))?/i);
  if (m) return m[0];
  const low=text.toLowerCase();
  const option=options('scale',{piece}).find(x=>low.includes(x.toLowerCase()));
  if(option)return option;
  if (/\b(?:subtle|small|understated|petite|dainty)\b/i.test(text)&&!/\bband|chain\b/i.test(text))return piece==='studs'?'Subtle pair':'Understated';
  if (/\b(?:bold|large|statement|big)\b/i.test(text))return piece==='studs'?'Bold pair':'Statement';
  return '';
}
function parseDesign(text,d,field) {
  const found={};
  const ambiguous=[];
  let source=text.replace(/\b(?:instead of|rather than|in place of)\s+(?:the |a |an )?(?:yellow gold|rose gold|white gold|[a-zé-]+)/ig,'')
    .replace(/\b(?:not|no|without|avoid|don't want|don’t want)\s+(?:a |the |an )?(?:yellow gold|rose gold|white gold|[a-zé]+)\b/ig,' ')
    .replace(/\bfrom\s+\w+(?:\s+gold)?\s+to\b/ig,'to')
    .replace(/\bring size\b/ig,d.piece?'size':'ring size').replace(/\bhidden[ -]halo\b/ig,'');
  for (const [k,values] of Object.entries(terms)) {
    const matches=Object.keys(values).filter(v=>values[v].test(source));
    if (matches.length===1) found[k]=matches[0];
    if (matches.length>1) {
      if (/\b(?:actually|switch to|change to|rather have|but|instead|to a|now want)\b/i.test(source)) {
        found[k]=matches.sort((a,b)=>source.search(values[a])-source.search(values[b])).at(-1);
      } else if (k==='setting'&&matches.includes('solitaire')&&matches.includes('pave')) {
        found.setting='pave';
      } else ambiguous.push(k);
    }
  }
  if(!found.metal && field==='metal'&&/^gold[.!]?$/i.test(text))found.metal='yellow';
  const custom=source.match(unsupportedCut);
  if (custom && !found.shape) found.shape=upperFirst(custom[1]);
  if (/\b(?:silver|titanium|palladium|sterling silver|two[ -]tone)\b/i.test(source)&&!found.metal)
    found.metal=upperFirst(source.match(/\b(?:sterling silver|silver|titanium|palladium|two[ -]tone)\b/i)[0]);
  const current=found.piece || d.piece;
  if (current!=='ring'&&current&&found.setting==='pave') found.setting='Custom pavé';
  const budget=parseBudget(text,field);
  const timing=parseTime(text);
  const fit=parseFit(text,current,field);
  const scale=parseScale(text,current);
  if (budget) found.budget=budget;
  if (timing && !(fit && /^\d\/\d$/.test(timing))) found.timing=timing;
  if (fit) found.fit=fit;
  if (scale) found.scale=scale;
  if (customPiece({...d,...found})&&field==='fit'&&!fit&&/\d+\s*(?:cm|in|mm|inches)\b/i.test(text))found.fit=text;
  if (field==='timing'&&!timing&&!Object.keys(found).length&&/\b(?:soon|date|time|week|month|year|season|event|birthday|anniversary|wedding|holiday)\b/i.test(text))found.timing=text;
  return {found,ambiguous};
}

function describeSelection(k,v,d) {
  if (v==='open')return 'I’ll flag that for the jeweler to help with.';
  if (k==='piece')return ({
    ring:'Let’s start with the center stone. You can change any detail as we go.',
    pendant:'Let’s find a stone that works well on a chain. We’ll choose a length later.',
    studs:'We’ll design a matching pair. I’ll also ask about the backs so they’re comfortable.',
    other:'I’ll keep the custom request in the brief. The jeweler will need to sketch this piece.'
  })[v];
  if (k==='shape')return ({
    oval:'An oval has a soft, elongated outline. You’ll see it in the preview as we go.',
    round:'Round gives you a symmetrical outline with lots of small flashes of light.',
    emerald:'An emerald cut has crisp corners and broad, mirror-like flashes.',
    pear:'A pear pairs a rounded end with a tapered tip. I’ll flag the tip for protection.'
  })[v] || 'I’ve recorded that shape. It needs a custom sketch from the jeweler.';
  if (k==='setting')return ({
    solitaire:'A solitaire keeps the focus on the diamond.',
    pave:'Pavé puts little diamonds along the band, so the sparkle continues past the center.',
    bezel:'A bezel puts a smooth metal rim around the diamond, with fewer exposed edges.',
    halo:'A halo adds a ring of smaller stones around the center for a fuller outline.'
  })[v] || 'I’ll note that custom setting for a feasibility check.';
  if (k==='metal')return ({
    yellow:'Yellow gold gives the diamond a warm contrast.',
    white:'White gold keeps the look cool and bright.',
    rose:'Rose gold adds a soft pink contrast.',
    platinum:'I’ve noted platinum. The white-gold render is only a color reference.'
  })[v] || 'The jeweler will need to check that metal. The image is an example.';
  if (k==='scale')return 'I’ve noted that as a target. The concept isn’t drawn to scale.';
  if (k==='fit')return d.piece==='ring'?'I’ll include that size for the jeweler to verify.':'Got it. I’ll include that in the brief.';
  if (k==='budget')return 'I’ll use that as your target for the whole piece. The jeweler will work out a quote.';
  if (k==='timing')return v==='No deadline'?'I’ll leave the timing flexible.':'I’ll flag that timing for the jeweler to check.';
  return '';
}
function adviceFor(text,k,d) {
  if (quoteQuestion.test(text)) return 'A jeweler needs to check the stone, metal, labor and timing before quoting. I can include this question in your brief.';
  if (/\b(?:lab[- ]grown|natural|real diamond|synthetic|moissanite|lab diamond)\b/i.test(text))return 'This demo focuses on lab-grown diamonds. A jeweler would confirm the individual stone, its origin and any grading report before you decide.';
  if (/\b(?:certif\w*|grading|color grade|clarity|quality|cut grade|VVS\w*|IGI|GIA)\b/i.test(text))return 'Ask the jeweler to compare grading reports and close-up views of actual stones. This concept doesn’t specify a grade or guarantee quality.';
  if (/\b(?:pav[eé]|halo|solitaire|bezel|setting|prongs?|snag|low profile)(?![a-z])/i.test(text))return guidance('setting',d);
  if (/\b(?:shape|emerald|oval|pear|round|sparkle|brilliant|cuts?)\b/i.test(text))return guidance('shape',d);
  if (/\b(?:metal|platinum|silver|gold|tones?)\b/i.test(text))return guidance('metal',d);
  if (/\b(?:carat|ct|weight|bigger|smaller|large|small)\b/i.test(text))return guidance('scale',d);
  if (/\b(?:ring size|chain|earring back|sizing|fit)\b/i.test(text))return guidance('fit',d);
  if (/\b(?:budget|pay|spend)\b/i.test(text))return guidance('budget',d);
  if (/\b(?:time|days?|months?|weeks?|rush|deadline)\b/i.test(text))return guidance('timing',d);
  if (/\b(?:suggest|help|choose|decide|recommend|difference|best|options|what now)\b/i.test(text))return guidance(k,d)||'You can change any detail in the brief, or ask for a jeweler to review your questions.';
  return '';
}
function logTurn(s,text,reply,preview=false) {
  const current=stage(s);
  const ask=s.handed?'':question(current,s.data);
  const entry={text,reply,ask,preview,offerHuman:s.questions.includes(text)||customPiece(s.data)||hasCustomVisual(s.data)};
  s.turns.push(entry);
  if(s.turns.length>70)s.turns.splice(0,s.turns.length-70);
  return entry;
}
function track(s,area,text) {
  if (text&&!s[area].includes(text)) {
    s[area].push(text);
    s.checked.clear();
    s.handed=false;
  }
}
function designPhrase(d) {
  const look=['shape','setting','piece'].filter(k=>described(d[k])).map(k=>label(d[k]).toLowerCase()).join(' ') || 'piece';
  const prefix=d.piece==='studs'?'a pair of ':/^[aeiou]/i.test(look)?'an ':'a ';
  return prefix+look+(described(d.metal)?' in '+label(d.metal).toLowerCase():'');
}
function captureDetails(s,text,found) {
  // Keep the current field values authoritative when the buyer later changes a choice.
  if (found.piece==='other')return track(s,'notes',text);
  const extras=[];
  const requests=[
    [/\blow[ -]?(?:profile|set)\b/i,'Low-profile setting requested.'],
    [/\bhigh[ -]?(?:profile|set)\b/i,'High-profile setting requested.'],
    [/\b(?:slim|thin|narrow|petite|dainty|delicate)\s+(?:\w+\s+)?band\b/i,'Slim band requested.'],
    [/\b(?:thick|wide|chunky)\s+(?:\w+\s+)?band\b/i,'Wider band requested.'],
    [/\b(?:flush|stack\w*)\b/i,'Check spacing for stacking and a flush fit.'],
    [/\bhidden[ -]halo\b/i,'Hidden halo requested. Confirm the side view.'],
    [/\b(?:four|4)[ -]prongs?\b/i,'Four prongs requested.'],
    [/\b(?:six|6)[ -]prongs?\b/i,'Six prongs requested.'],
    [/\beast[ -]west\b/i,'East–west stone orientation requested.'],
    [/\b(?:everyday|daily) (?:wear|use|pair)\b/i,'Intended for everyday wear.'],
    [/\b(?:vintage|antique)\b/i,'Vintage-inspired details.'],
    [/\b(?:minimal\w*|understated)\b/i,'Keep the design minimal.'],
    [/\bsurprise\b/i,'This is a surprise.'],
    [/\bbirthday\b/i,'Birthday gift.'],
    [/\banniversary\b/i,'Anniversary gift.'],
    [/\bpropos\w*\b/i,'For a proposal.'],
    [/\b(?:sensitive|allerg\w*|nickel)\b/i,'Ask about metal sensitivities before sourcing.']
  ];
  for(const [pattern,note] of requests)if(pattern.test(text))extras.push(note);
  const purity=text.match(/\b(9|10|14|18|22|24)\s*k(?:arat|t)?(?=\s+(?:yellow|white|rose|gold))/i);
  if(purity) {
    s.notes=s.notes.filter(t=>!/^Gold purity requested/.test(t));
    extras.push('Gold purity requested — '+purity[1]+'k. Verify alloy availability.');
  }
  const thickness=text.match(/\b\d+(?:\.\d+)?\s*mm(?:[ -]+(?:wide|thick))?(?:[ -]+band)?\b/i);
  if(thickness)extras.push('Measurement requested — '+thickness[0]+'. Confirm placement.');
  if (/engrave\w*|inscription|motif|initials?|heirloom|milgrain|sapphire|natural diamond|without|avoid|no halo/i.test(text))return track(s,'notes',text);
  if (extras.length)for(const extra of extras)track(s,'notes',extra);
  else track(s,'notes',text);
}
function reflect(d,changed) {
  const parts=[];
  if(changed.some(k=>['piece','shape','setting','metal'].includes(k))&&d.piece)
    parts.push('Let’s work with '+designPhrase(d)+'.');
  else if(changed.some(k=>['shape','setting','metal'].includes(k)))
    parts.push('I’ve noted '+['shape','setting','metal'].filter(k=>changed.includes(k)).map(k=>label(d[k]).toLowerCase()).join(' and ')+'.');
  const measurements=['scale','fit'].filter(k=>changed.includes(k)).map(k=>d[k]);
  if(measurements.length)parts.push('I’ve noted '+measurements.join(' and ')+'.');
  if(changed.includes('budget')||changed.includes('timing')) {
    const constraints=[];
    if(changed.includes('budget'))constraints.push('a target of '+d.budget.replace(/^(Under|Up|Around)/,m=>m.toLowerCase()));
    if(changed.includes('timing')&&d.timing!=='No deadline')constraints.push('your timing ('+d.timing+')');
    if(constraints.length)parts.push('I’ll flag '+constraints.join(' and ')+' for the jeweler to check.');
    else parts.push('We’ll keep the timing flexible.');
  }
  return parts.join(' ');
}
function revise(s,updates,text,reply='') {
  const d=s.data;
  const before={...d};
  const changed=Object.keys(updates).filter(k=>updates[k]!==d[k]);
  const pieceSwitch=d.piece&&updates.piece&&d.piece!==updates.piece;
  if (pieceSwitch) {
    delete d.fit;
    if(!options('setting',{piece:updates.piece}).includes(d.setting))delete d.setting;
    if([before.piece,updates.piece].includes('studs'))delete d.scale;
    if ([before.piece,updates.piece].includes('other')) {
      for (const k of ['shape','setting','metal','scale'])if (d[k]==='open') delete d[k];
    }
  }
  Object.assign(d,updates);
  if (d.piece==='other') {
    for(const k of ['shape','setting','metal','scale'])d[k] ||= 'open';
  }
  if (!s.edit||updates[s.edit]||pieceSwitch) s.edit=null;
  if (pieceSwitch) s.review=false;
  s.handed=false;
  s.checked.clear();
  const changedDesign=changed.some(k=>['piece','shape','setting','metal'].includes(k));
  if (changedDesign) s.previous=before.piece&&fileFor(before)!==fileFor(d)?before:null;
  if (!reply) {
    const [k]=changed;
    if (!changed.length) reply=s.notes.includes(text)||customFeatures.test(text)?'I’ve added that detail to the jeweler’s design notes.':'That’s already in your brief. I’ll keep it as is.';
    else if (pieceSwitch) reply='I’ve switched the piece and kept compatible details. Let’s check the fit for this design.';
    else if (changed.length===1&&described(before[k])&&described(d[k])&&changedDesign) {
      const kept=['shape','setting','metal'].filter(other=>other!==k&&described(d[other])).map(f=>label(d[f]).toLowerCase());
      reply='I’ve changed the '+label(k).toLowerCase()+' to '+label(d[k]).toLowerCase()+'.'+(kept.length?' Everything else stays the same.':'');
    } else if (changed.length===1) reply=describeSelection(k,d[k],d);
    else {
      reply=reflect(d,changed);
    }
  }
  if (customPiece(d))reply='I’ve noted this as a custom request. It needs a sketch and feasibility review from a jeweler.';
  if (changedDesign&&hasCustomVisual(d)&&!customPiece(d)&&!reply.includes('reference')&&!reply.includes('sketch'))
    reply+=' The preview is a reference. Your custom detail will need a jeweler’s sketch.';
  return logTurn(s,text,reply,Boolean(changedDesign&&d.piece&&!customPiece(d)&&
    (d.metal||s.previous||hasCustomVisual(d))));
}
function hasCustomVisual(d) {
  const ref=concept(d);
  return ['piece','shape','setting','metal'].some(k=>described(d[k])&&ref[k]!==d[k]);
}
function pick(s,v) {
  const k=stage(s);
  if (!fields.includes(k)||(!options(k,s.data).includes(v)&&(v!=='open'||k==='piece')))return;
  const phrase= v==='open'?'I’m not sure yet.':({
    ring:'I’d like a ring.',pendant:'Let’s make a pendant.',studs:'I’m thinking about diamond studs.',
    oval:'I like the oval.',round:'Round, please.',emerald:'I like the emerald cut.',pear:'Let’s try a pear.',
    solitaire:'Keep it simple with a solitaire.',bezel:'I like the bezel.',pave:'Let’s add pavé.',halo:'I’d like a halo.'
  })[v]||label(v);
  return revise(s,{[k]:v},phrase);
}
function chooseHelp(s) {
  const k=stage(s);
  return logTurn(s,'Help me choose.',guidance(k,s.data));
}
function showBrief(s,text='Let’s review my design.',human=false) {
  s.review=true;s.edit=null;
  if (human) s.requestedHuman=true;
  return logTurn(s,text,human?'Of course. I’ve marked this for a person to review. You can leave details open for the jeweler.':'I’ll keep anything undecided on the jeweler’s question list.');
}
function startEdit(s,k) {
  if (!fields.includes(k))return;
  s.edit=k;
  return logTurn(s,'Can we revisit the '+fieldLabel(k,s.data).toLowerCase()+'?',s.data[k]?'You have “'+label(s.data[k])+'” in the brief.':'Let’s choose that now.');
}
function resume(s) {
  s.edit=null;s.review=false;s.handed=false;
  return logTurn(s,'Let’s continue.',stage(s)==='review'?'Every step has an answer. You can still edit the brief.':'We can pick up where you left off.');
}
function confirmHandoff(s) {
  if ((!s.data.piece&&!s.requestedHuman)||s.handed) return;
  s.edit=null;s.handed=true;s.review=true;
  return logTurn(s,'Ready for the jeweler to review.','Your demo brief is ready in the Jeweler view. No message was sent. A real jeweler would confirm the design, price and timing.');
}
function converse(s,raw) {
  const text=raw.trim().replace(/\s+/g,' ').slice(0,320);
  if (!text)return;
  const k=stage(s);
  const d=s.data;
  if (privateDetails.test(text))return logTurn(s,'[Private details omitted]','Please use fictional design details only. I don’t need contact information or payment details.');
  if (askHuman.test(text)||/\b(?:ask|talk to|speak to|chat with|contact|need|see) (?:a |an |the )?jewel(?:l)?er\b/i.test(text))return showBrief(s,text,true);
  if (/^(?:show |open |see |check )?(?:my |the )?(?:review|brief|summary|design brief|recap)|\breview (?:my |the )?(?:design|brief|choices)\b/i.test(text)) return showBrief(s,text);
  if (/^(?:go back|back|previous|last step)[.!]?$/i.test(text)) {
    const prior=fields.slice(0,k==='review'?fields.length:Math.max(0,fields.indexOf(k))).reverse().find(key=>d[key]);
    if (prior)return startEdit(s,prior);
  }
  if (/^(?:continue|next|go on|resume)[.!]?$/i.test(text))return resume(s);
  if (uncertain.test(text)) {
    if (k==='piece')return logTurn(s,text,guidance(k,d));
    if (k==='review')return logTurn(s,text,'You can edit a detail, or leave the open questions for a jeweler.');
    return revise(s,{[k]:'open'},text);
  }
  if (/^(?:yes|ok|okay|sure|great|perfect|looks good|thanks|thank you|sounds good|cool|hi|hello|hey)[.! ]*$/i.test(text))
    return logTurn(s,text,k==='review'?'Use the handoff button when you’re ready. Nothing will be sent.':'I’m here to help. You can pick an option or describe your idea.');
  if (/^(?:(?:can we |let’s |please )?(?:change|switch|edit|revisit|update) (?:my |the )?)(shape|stone|setting|metal|size|ring size|budget|timeline|timing|piece|chain length|backs)\??$/i.test(text)) {
    const target=text.toLowerCase().replace(/\?$/,'').split(' ').at(-1);
    return startEdit(s,({stone:'shape',size:'fit',backs:'fit',length:'fit',timeline:'timing'})[target]||target);
  }
  const {found,ambiguous}=parseDesign(text,d,k);
  const isQuestion=questionPattern.test(text);
  const isQuote=quoteQuestion.test(text)&&!(!isQuestion&&Object.keys(found).length&&/\b(?:budget|delivery|shipping)\b/i.test(text));
  const asksToChange=requestChange.test(text)||/\bcan you (?:make|design|do|show|create|add)\b/i.test(text);
  if(isQuote||isQuestion&&!asksToChange) {
    const info=adviceFor(text,k,d);
    if(isQuote||!info||/\b(?:grading|report|certif\w*|allerg\w*|quality|natural|policy)\b/i.test(text)) {
      track(s,'questions',text);
      if (isQuote&&found.piece&&!d.piece&&!ambiguous.length)return revise(s,found,text,info);
      if (isQuote&&found.budget) return revise(s,{budget:found.budget},text,info);
    }
    return logTurn(s,text,info || 'That’s a question for the jeweler. I’ll keep it in the brief so it doesn’t get lost.');
  }
  if (ambiguous.length) {
    const field=ambiguous[0];
    s.edit=field;
    return logTurn(s,text,'I see a few possibilities. '+(guidance(field,d)||'Let’s narrow it down.'));
  }
  if (found.piece==='other'||customFeatures.test(text)||/\b(?:without|avoid|no (?:halo|pav[eé]|gold|diamonds?)|do not want|don’t want|don't want)\b/i.test(text))
    captureDetails(s,text,found);
  if (Object.keys(found).length) return revise(s,found,text);
  if (/^(?:help|help me|help me choose|what do you suggest|recommend something|which one|i need help)[.!?]*$/i.test(text))
    return logTurn(s,text,guidance(k,d)||'Try editing one of the details in your brief.');
  if (k==='notes'||k==='review'||customFeatures.test(text)||/\b(?:please|want|like|need|add|note|color|custom|design|band|stone|gold|style|gift|for my|for her|for him|for them|love|details?|dream)\b/i.test(text)) {
    track(s,'notes',text);
    s.handed=false;s.checked.clear();s.edit=null;
    return logTurn(s,text,'I’ve saved that as a design note for the jeweler. It won’t change the image automatically.');
  }
  return logTurn(s,text,'I couldn’t match that to a design detail. Try a choice below, or say something like “an oval ring in rose gold.”');
}
function sampleLead() {
  const s=fresh();
  s.data={...defaults.ring,scale:'Around 1.5 ct',fit:'open',budget:'Up to $2,500',timing:'In 6 weeks'};
  s.notes=['A low profile for everyday wear. Keep the band slim enough to stack.'];
  s.questions=['Can a wedding band sit flush against the setting?'];
  s.handed=true;s.review=true;
  return s;
}
function outstanding(s) {
  const d=s.data;
  const tasks=[];
  if (s.requestedHuman)tasks.push('The buyer requested a person. Review their questions before replying.');
  if (!d.piece)tasks.push('Ask what piece the buyer wants to make.');
  if (customPiece(d)||hasCustomVisual(d))tasks.push('Sketch the requested custom details and check that the design can be made.');
  const open=['shape','setting','metal','scale'].filter(k=>!described(d[k])).map(k=>fieldLabel(k,d).toLowerCase());
  if (open.length) tasks.push('Help the buyer choose '+open.join(', ')+'.');
  if (!described(d.fit)) tasks.push(({ring:'Confirm ring size and sizing system before production.',studs:'Confirm the preferred backs and post fit.',pendant:'Confirm whether to include a chain and what length.',other:'Ask for reference measurements.'})[d.piece]||'Ask about sizing and fit.');
  else if (d.piece==='ring'&&!/^(US|EU|UK)\s/.test(d.fit)) tasks.push('Verify which sizing system the buyer meant by “'+d.fit+'”.');
  else if (d.piece==='pendant'&&d.fit.includes('confirm unit'))tasks.push('Confirm the chain length unit.');
  if (d.piece==='studs'&&/\d/.test(d.scale||'')&&!/total|cttw|ctw|each|per ear|per stud|combined/i.test(d.scale))tasks.push('Check whether the target weight is for each ear or the pair.');
  if (d.shape==='pear')tasks.push('Confirm tip protection and the direction of the pear.');
  if (d.setting==='pave')tasks.push('Confirm band width and how far the pavé should extend.');
  if (d.setting==='halo')tasks.push('Check halo width and the overall face-up dimensions.');
  if (!described(d.budget)) tasks.push('Establish a comfortable total budget before sourcing.');
  if (!described(d.timing)) tasks.push('Confirm whether there’s a date the buyer needs it by.');
  else if (d.timing!=='No deadline')tasks.push('Check the requested date against sourcing, bench time and delivery.');
  if (s.notes.length)tasks.push('Check the buyer’s design notes for details outside the concept render.');
  return uniq([...s.questions,...tasks]);
}
