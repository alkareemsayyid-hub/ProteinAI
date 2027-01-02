export function localVoice<T extends {lang:string;localService:boolean;default:boolean}>(voices:T[]){
  const local=voices.filter(v=>v.localService===true && /^id(?:[-_]|$)/i.test(v.lang));
  return local.find(v=>v.default)??local[0];
}

export function spoken(text:string){
  return text.replace(/≈\s*/g,"sekitar ")
    .replace(/(\d)\s*–\s*(?=\d)/g,"$1 sampai ")
    .replace(/\bkkal\b/gi,"kilokalori").replace(/\bml\b/gi,"mililiter")
    .replace(/\bg\b/gi,"gram").replace(/\/hari\b/gi," per hari")
    .replace(/\bGw\b/g,"Gue").replace(/\bgw\b/g,"gue")
    .replace(/\s*[·→]\s*/g,", ");
}
