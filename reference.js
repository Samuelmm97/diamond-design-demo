'use strict';
// Only the browser's new, reduced JPEG can leave this tab. Never transmit a file name,
// the original encoded bytes, a location tag or a URL for the service to retrieve.
const jewelryReference=(()=>{
  const invalid=()=>{throw Error('Please choose a still JPEG, PNG or WebP image of the jewelry.')};
  const dimensions=(buffer,type)=>{
    const a=new Uint8Array(buffer),v=new DataView(buffer);
    const text=(p,n)=>String.fromCharCode(...a.subarray(p,p+n));
    if(type==='image/png'&&v.getUint32(0)===0x89504e47&&v.getUint32(4)===0x0d0a1a0a&&text(12,4)==='IHDR'){
      for(let p=8;p+8<a.length;){
        const size=v.getUint32(p),tag=text(p+4,4);
        if(tag==='acTL')invalid();
        if(tag==='IDAT')return [v.getUint32(16),v.getUint32(20)];
        p+=12+size;
      }
    }
    if(type==='image/webp'&&text(0,4)==='RIFF'&&text(8,4)==='WEBP'){
      const code=text(12,4);
      if(code==='VP8X'&&!(a[20]&2))return [1+(v.getUint32(24,true)&0xffffff),1+(v.getUint32(27,true)&0xffffff)];
      if(code==='VP8 ')return [v.getUint16(26,true)&16383,v.getUint16(28,true)&16383];
      if(code==='VP8L'&&a[20]===47){
        const d=v.getUint32(21,true);
        return [(d&16383)+1,((d>>>14)&16383)+1];
      }
    }
    if(type==='image/jpeg'&&v.getUint16(0)===0xffd8){
      for(let p=2;p+9<a.length;){
        if(a[p++]!==255)invalid();
        while(a[p]===255)p++;
        const marker=a[p++],length=v.getUint16(p);
        if(length<2||marker===218||marker===217)invalid();
        if([192,193,194].includes(marker))return [v.getUint16(p+5),v.getUint16(p+3)];
        p+=length;
      }
    }
    invalid();
  };
  function jpegOnly(buf){
    const bytes=new Uint8Array(buf),v=new DataView(buf);
    if(v.getUint16(0)!==0xffd8)invalid();
    let out=[bytes.slice(0,2)],p=2;
    while(p+4<bytes.length){
      const marker=bytes[p+1],length=v.getUint16(p+2);
      if(bytes[p]!==255||length<2||p+length+2>bytes.length)invalid();
      if(marker===218){out.push(bytes.slice(p));return new Blob(out,{type:'image/jpeg'})}
      if(!(marker>=224&&marker<=239||marker===254))out.push(bytes.slice(p,p+length+2));
      p+=length+2;
    }
    invalid();
  }
  async function decode(file){
    if(window.createImageBitmap){
      try{return await createImageBitmap(file)}catch{}
    }
    const src=URL.createObjectURL(file);
    try{
      const im=new Image();im.src=src;await im.decode();return im;
    }finally{URL.revokeObjectURL(src)}
  }
  async function prepare(file){
    if(!file||file.size<40||!['image/jpeg','image/png','image/webp'].includes(file.type))invalid();
    if(file.size>8*1024*1024)throw Error('Please choose a photo under 8 MB.');
    const [w,h]=dimensions(await file.arrayBuffer(),file.type);
    if(!w||!h||w*h>20000000||Math.max(w,h)>6500)throw Error('Please crop the picture to just the jewelry first.');
    if(Math.min(w,h)<48||Math.max(w,h)/Math.min(w,h)>16)throw Error('Try a larger, closer view of the piece.');
    let im;
    try{im=await decode(file)}catch{invalid()}
    const canvas=document.createElement('canvas');
    try{
      if(!im.width||!im.height||im.width*im.height!==w*h)invalid();
      const scale=Math.min(1,640/Math.max(im.width,im.height));
      canvas.width=Math.round(im.width*scale);canvas.height=Math.round(im.height*scale);
      const ctx=canvas.getContext('2d',{alpha:false});
      ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.imageSmoothingQuality='high';ctx.drawImage(im,0,0,canvas.width,canvas.height);
      for(const q of [.86,.73,.57,.42]){
        const image=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',q));
        if(!image)invalid();
        const clean=jpegOnly(await image.arrayBuffer());
        if(clean.size>180000)continue;
        if(clean.size<525)invalid();
        const result=await new Promise((resolve,reject)=>{
          const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Couldn’t read that photo.'));reader.readAsDataURL(clean);
        });
        return result.split(',')[1];
      }
      throw Error('Please crop the picture to just the jewelry first.');
    }finally{im.close?.();canvas.width=canvas.height=0}
  }
  return Object.freeze({prepare});
})();
