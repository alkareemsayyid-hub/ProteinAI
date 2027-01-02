export type Identity={name:string;alias:string;first:string;full:string};
export function parseIdentity(input:unknown):Identity|null {
  if(!input || typeof input!=="object")return null;
  const {name,alias,first,full}=input as Record<string,unknown>;
  if(![name,alias,first,full].every(v=>typeof v==="string" && v.trim() && v.length<=80))return null;
  return {name,alias,first,full} as Identity;
}

export function namesFor(profile:Identity|null,local:string){
  const custom=local.trim();
  const name=custom || profile?.name || "";
  return {name,alias:custom || profile?.alias || name,first:custom || profile?.first || name,full:profile?.full || name};
}

export function smallTalk(question:string,who:Identity):string|undefined {
  const q=question.toLocaleLowerCase("id").replace(/[?!.,]+/g," ").replace(/\s+/g," ").trim()
    .replace(/^(?:coach sein|coach|sein) /,"").replace(/ (?:coach sein|coach|sein)$/,"");
  const {name,alias,first,full}=who;
  if(/^(?:siapa (?:nama (?:lengkap )?)?(?:gw|gue|aku|saya)|nama (?:lengkap )?(?:gw|gue|aku|saya) siapa|lu (?:masih )?(?:ingat|inget|kenal) (?:nama )?(?:gw|gue)|gw siapa)$/.test(q))
    return full ? "Lu "+full+"."+(full!==name ? " Gw biasa manggil lu "+name+"." : "") :
      "Gw belum tahu nama lu. Atur nama panggilan di Memori Coach Sein, ya.";
  if(/^(?:hai|halo|hallo|hi|hei|hey|pagi|siang|sore|malam|selamat (?:pagi|siang|sore|malam))$/.test(q))
    return "Hei"+(alias?", "+alias:"")+"! Gw di sini. Mau cek asupan hari ini atau lihat tren minggu ini?";
  if(/^(?:siapa (?:lu|kamu)|lu siapa|nama lu siapa)$/.test(q))
    return "Gw Sein Pro Ein, Coach Sein buat lu"+(name?", "+name:"")+". Gw bantu baca jurnal lu dan jelasin hitungannya.";
  if(/^(?:kasih (?:gw |gue )?(?:motivasi|semangat)|semangatin (?:gw|gue|aku)|butuh semangat|motivasi)$/.test(q))
    return (alias ? alias+", satu" : "Satu")+" langkah kecil dulu. Pilih satu hal yang lu mau cek hari ini. Gw bantu, pelan-pelan aja.";
  if(/^(?:makasih|terima kasih|thanks)(?: ya)?$/.test(q))return "Sama-sama"+(first?", "+first:"")+". Kapan pun lu mau cek lagi, gw siap.";
}
