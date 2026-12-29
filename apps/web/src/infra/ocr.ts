import { createWorker, OEM } from "tesseract.js";
import { parseLabel } from "../../../../packages/domain/src/label.ts";
const base=()=>new URL(import.meta.env.BASE_URL+"ocr/",location.href);
export async function prepareOCR(){
 const root=base(),r=await fetch(new URL("manifest.json",root));if(!r.ok)throw new Error("Aset OCR belum tersedia.");
 const files:unknown=await r.json();
 if(!Array.isArray(files)||files.some(f=>typeof f!=="string"||!/^[\w.-]+$/.test(f)))throw new Error("Manifest OCR tidak valid.");
 for(const file of files){const response=await fetch(new URL(file,root));if(!response.ok)throw new Error("Unduhan OCR belum lengkap.");await response.arrayBuffer();}
}
export async function readLabel(blob:Blob,progress:(n:number)=>void,signal?:AbortSignal){
 const root=base();let cancelled=false;let worker:Awaited<ReturnType<typeof createWorker>>|undefined;
 const stop=()=>{cancelled=true;void worker?.terminate();};signal?.addEventListener("abort",stop,{once:true});
 let timeout:ReturnType<typeof setTimeout>|undefined;
 const task=(async()=>{
  worker=await createWorker(["ind","eng"],OEM.LSTM_ONLY,{workerPath:new URL("worker.min.js",root).href,corePath:root.href,langPath:root.href,workerBlobURL:false,cacheMethod:"none",logger:m=>{if(m.status==="recognizing text")progress(Math.round(m.progress*100));}});
  if(signal?.aborted||cancelled){await worker.terminate();throw new Error("OCR dibatalkan.");}
  const {data}=await worker.recognize(blob);return {text:data.text,proposal:parseLabel(data.text,data.confidence)};
 })();
 try{return await Promise.race([task,new Promise<never>((_,reject)=>{timeout=setTimeout(()=>{stop();reject(new Error("OCR terlalu lama; coba ulang atau gunakan input manual."));},120000);signal?.addEventListener("abort",()=>reject(new Error("OCR dibatalkan.")),{once:true});})]);}
 finally{clearTimeout(timeout);signal?.removeEventListener("abort",stop);if(worker)await worker.terminate();else void task.finally(()=>worker?.terminate()).catch(()=>{});}
}
