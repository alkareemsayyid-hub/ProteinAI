import { validateBackup, type BackupData } from "./db.ts";
const MAX=64*1024*1024, ITERATIONS=600000;
const enc=new TextEncoder(),dec=new TextDecoder("utf-8",{fatal:true});
function b64(bytes:Uint8Array):string{let out="";for(let i=0;i<bytes.length;i+=0x8000)out+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(out).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");}
function unb64(s:unknown,limit:number):Uint8Array<ArrayBuffer>{
  if(typeof s!=="string"||s.length>Math.ceil(limit*4/3)+3||!/^[A-Za-z0-9_-]+$/.test(s))throw new Error("Cadangan tidak valid.");
  const a=atob(s.replaceAll("-","+").replaceAll("_","/"));const bytes=Uint8Array.from(a,c=>c.charCodeAt(0));if(bytes.length>limit)throw new Error("Cadangan terlalu besar.");return bytes;
}
type Header={magic:"protein-ai";envelopeVersion:1;kind:"backup";kdf:"PBKDF2-HMAC-SHA256";cipher:"AES-256-GCM";salt:string;iterations:number;iv:string};
function header(salt:string,iv:string):Header{return {magic:"protein-ai",envelopeVersion:1,kind:"backup",kdf:"PBKDF2-HMAC-SHA256",cipher:"AES-256-GCM",salt,iterations:ITERATIONS,iv};}
function aad(h:Header):Uint8Array<ArrayBuffer>{return enc.encode(JSON.stringify(Object.fromEntries(Object.entries(h).sort(([a],[b])=>a.localeCompare(b)))));}
async function key(password:string,salt:Uint8Array<ArrayBuffer>){
  if(typeof password!=="string"||password.length>1024)throw new Error("Kata sandi tidak valid.");
  const raw=await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:ITERATIONS,hash:"SHA-256"},raw,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
export async function encryptBackup(data:BackupData,password:string):Promise<string>{
  if(password.length<12)throw new Error("Gunakan kata sandi cadangan minimal 12 karakter.");
  const plain=enc.encode(JSON.stringify(validateBackup(data)));if(plain.length>MAX)throw new Error("Cadangan terlalu besar.");
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),h=header(b64(salt),b64(iv));
  const ciphertext=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:aad(h),tagLength:128},await key(password,salt),plain);
  return JSON.stringify({...h,data:b64(new Uint8Array(ciphertext))});
}
export async function decryptBackup(text:string,password:string):Promise<BackupData>{
  if(text.length>Math.ceil((MAX+16)*4/3)+2048)throw new Error("Cadangan terlalu besar.");
  let v;try{v=JSON.parse(text);}catch{throw new Error("Format cadangan tidak valid.");}
  if(!v||v.magic!=="protein-ai"||v.envelopeVersion!==1||v.kind!=="backup"||v.kdf!=="PBKDF2-HMAC-SHA256"||v.cipher!=="AES-256-GCM"||v.iterations!==ITERATIONS||Object.keys(v).length!==9)throw new Error("Versi atau jenis cadangan tidak didukung.");
  const salt=unb64(v.salt,16),iv=unb64(v.iv,12),ciphertext=unb64(v.data,MAX+16);
  if(salt.length!==16||iv.length!==12||ciphertext.length<16)throw new Error("Cadangan tidak valid.");
  let data;try{const raw=await crypto.subtle.decrypt({name:"AES-GCM",iv,additionalData:aad(header(v.salt,v.iv)),tagLength:128},await key(password,salt),ciphertext);data=JSON.parse(dec.decode(raw));}catch{throw new Error("Kata sandi salah atau cadangan rusak.");}
  return validateBackup(data);
}
export const maxBackupFileSize=Math.ceil((MAX+16)*4/3)+2048;
