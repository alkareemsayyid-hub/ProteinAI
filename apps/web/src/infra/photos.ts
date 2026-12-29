// Only re-encoded JPEG leaves the decoder; original file/EXIF is never persisted.
export async function sanitizePhoto(file:File):Promise<Blob>{
 if(file.size===0||file.size>15*1024*1024)throw new Error("Foto harus lebih kecil dari 15 MB.");
 const b=new Uint8Array(await file.slice(0,12).arrayBuffer());
 const jpeg=b[0]===255&&b[1]===216&&b[2]===255;
 const png=b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71;
 const webp=String.fromCharCode(...b.slice(0,4))==="RIFF"&&String.fromCharCode(...b.slice(8,12))==="WEBP";
 if(!jpeg&&!png&&!webp)throw new Error("Gunakan foto JPEG, PNG atau WebP.");
 const img=await createImageBitmap(file,{imageOrientation:"from-image"});
 try{
   if(!img.width||!img.height||img.width*img.height>50_000_000)throw new Error("Dimensi foto terlalu besar.");
   const scale=Math.min(1,2000/Math.max(img.width,img.height)),canvas=document.createElement("canvas");
   canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
   const c=canvas.getContext("2d");if(!c)throw new Error("Pemrosesan gambar tidak tersedia.");
   c.fillStyle="#fff";c.fillRect(0,0,canvas.width,canvas.height);c.drawImage(img,0,0,canvas.width,canvas.height);
   for(const quality of [.92,.82,.68,.5]){
     const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/jpeg",quality));
     if(blob&&blob.type==="image/jpeg"&&blob.size<=2*1024*1024)return blob;
   }
   throw new Error("Foto terlalu besar setelah dikompresi.");
 }finally{img.close();}
}
