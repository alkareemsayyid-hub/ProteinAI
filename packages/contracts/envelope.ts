import {assertShape,base64url,canonical,encoder,MAX_PLAINTEXT,MAX_FILE,unbase64url,type Envelope} from "./companion.ts";
const passwordBytes=(p:string)=>{const b=encoder.encode(p);if([...p].length<12||b.length>1024)throw Error("Gunakan frasa sandi minimal 12 karakter (maks. 1024 byte).");return b;};
async function key(password:string,salt:Uint8Array<ArrayBuffer>){
 const raw=await crypto.subtle.importKey("raw",passwordBytes(password),"PBKDF2",false,["deriveKey"]);
 return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:600000,hash:"SHA-256"},raw,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
const header=(kind:Envelope["kind"],salt:string,iv:string)=>({magic:"protein-ai",envelopeVersion:1,kind,kdf:"PBKDF2-HMAC-SHA256",iterations:600000,salt,cipher:"AES-256-GCM",iv} as const);
export async function encryptEnvelope(value:unknown,password:string,kind:Envelope["kind"]){
 const bytes=encoder.encode(canonical(value));if(bytes.length>MAX_PLAINTEXT)throw Error("Paket terlalu besar.");
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 const h=header(kind,base64url(salt),base64url(iv));
 const encrypted=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:encoder.encode(canonical(h)),tagLength:128},await key(password,salt),bytes);
 return canonical({...h,ciphertext:base64url(new Uint8Array(encrypted))});
}
export async function decryptEnvelope(text:string,password:string,kind:Envelope["kind"]):Promise<unknown>{
 if(text.length>MAX_FILE)throw Error("Paket terlalu besar.");
 let value:unknown;try{value=JSON.parse(text);}catch{throw Error("Format paket tidak valid.");}
 const v=assertShape<Envelope>("envelope",value);if(v.kind!==kind)throw Error("Jenis paket tidak cocok.");
 const salt=unbase64url(v.salt,16),iv=unbase64url(v.iv,12),ciphertext=unbase64url(v.ciphertext,MAX_PLAINTEXT+16);
 if(salt.length!==16||iv.length!==12||ciphertext.length<16)throw Error("Paket rusak.");
 try{const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv,additionalData:encoder.encode(canonical(header(kind,v.salt,v.iv))),tagLength:128},await key(password,salt),ciphertext);const decoded=new TextDecoder("utf-8",{fatal:true}).decode(plain),parsed=JSON.parse(decoded);if(canonical(parsed)!==decoded)throw Error("NONCANONICAL_PAYLOAD");return parsed;}
 catch{throw Error("Kata sandi salah atau paket rusak.");}
}
