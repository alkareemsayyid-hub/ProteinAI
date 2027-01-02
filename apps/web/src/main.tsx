import { createRoot } from "react-dom/client";
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { liveQuery } from "dexie";
import { Home, History, MessageCircle, Plus, Droplet, Box, ChevronRight, AudioLines, Utensils, NotebookPen, ScanLine, Camera, UserRound, ShieldCheck, Search, Trash2, Pencil, CalendarDays, WifiOff, CloudOff, ChevronLeft, Settings2, Download, ChevronDown, Send, Bell, Target } from "lucide-react";
import { weeklyInsights, weeklyDirection, type WeeklyMetric, scheduleParts, minutesAt, reminderDue, dayRange, CODES, MAIN_CODES, hydration, mealSummary, mealScenario, nutrientNames, progress, targetForDate, type AnalysisRecord, type DrinkRecord, type MealRecord, type MealInput, type ItemInput, type TargetInput, type Review } from "../../../packages/domain/src/journal.ts";
import { decimal, format, sub, cmp, ZERO, type Rational } from "../../../packages/domain/src/decimal.ts";
import { NUTRIENTS, type Nutrient, type Summary } from "../../../packages/domain/src/nutrition.ts";
import { jakartaDateTime } from "../../../packages/domain/src/time.ts";
import { db, purgeMedia, readAll, saveMeal, deleteMeal, saveAnalysis, updateAnalysis, convertAnalysis, saveDrink, deleteDrink, saveTarget, setReview, setSetting, type JournalData } from "./infra/db.ts";
import { PhotoCapture, AttachedPhotos } from "./features/capture.tsx";
const CompanionPage=lazy(async()=>({default:(await import("./features/companion.tsx")).CompanionPage}));
import { purgeJobs,resolveCandidate } from "./infra/companion.ts";
import {portionNote} from "../../../packages/domain/src/portions.ts";
import { StorageStatus } from "./features/storage.tsx";
const BackupPage=lazy(async()=>({default:(await import("./features/backup.tsx")).BackupPage}));
import { FoodForm, DrinkForm, TargetForm, PageTitle, newId, newMeal, errorText, targetNames } from "./features/forms.tsx";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-700.css";
import "./tokens.css";
import "./shell.css";
import "./motion.css";
import {OwnerProvider,useNames} from "./features/owner.tsx";
import {smallTalk} from "./features/identity.ts";
import {useCoachVoice} from "./features/voice.tsx";
import {transition,useOpening} from "./features/motion.ts";

type Route={name:"companion";ownerType?:"meal"|"analysis";ownerId?:string;kind?:"interpret_text"|"recognize_food"}|{name:"reviewVisual";ownerType:"meal"|"analysis";id:string;revision:number;items:ItemInput[]}|{name:"today"|"history"|"coach"|"add"|"profile"|"coachMemory"|"reminders"|"target"|"privacy"|"backup"}|{name:"day";date:string}|{name:"log"|"check"|"capture";date:string}|{name:"meal"|"analysis";id:string}|{name:"edit"|"editAnalysis"|"convert"|"editDrink";id:string;revision:number}|{name:"water"|"sugar";date:string};
const categoryNames={sarapan:"Sarapan",siang:"Makan siang",malam:"Makan malam",camilan:"Camilan",auto:"Otomatis"};
const numberFormats=new Map<number,Intl.NumberFormat>();
function num(n:Rational|null,places=1){
  if(n===null)return "—";
  let formatter=numberFormats.get(places);
  if(!formatter){formatter=new Intl.NumberFormat("id-ID",{maximumFractionDigits:places});numberFormats.set(places,formatter);}
  return formatter.format(Number(format(n,places)));
}
const asNum=(s:string|undefined)=>s===undefined?"—":num(decimal(s),1);
const metric=(s:Summary,places=1)=>(s.estimated&&s.value!==null?"≈ ":"")+num(s.value,places);
const status=(s:Summary)=>s.state==="empty"?"Belum ada catatan":s.state==="unknown"?"Belum diketahui":s.state==="partial"?"Subtotal · data belum lengkap":s.estimated?"Estimasi bersumber":"Terhitung";
const shortDateFormat=new Intl.DateTimeFormat("id-ID",{weekday:"short",day:"numeric",month:"short",timeZone:"Asia/Jakarta"});
const longDateFormat=new Intl.DateTimeFormat("id-ID",{weekday:"long",day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Jakarta"});
const dateText=(date:string,short=false)=>(short?shortDateFormat:longDateFormat).format(new Date(date+"T12:00:00+07:00"));
function shiftDate(date:string,delta:number){const d=new Date(date+"T12:00:00+07:00");d.setUTCDate(d.getUTCDate()+delta);return jakartaDateTime(d).localDate;}
function Logo(){return <div className="brand"><img src={import.meta.env.BASE_URL+"mark.svg"} className="brand-mark" alt=""/>Protein AI</div>;}
function Ring({percent}:{percent:number|null}){return <div className="ring" aria-label={percent===null?"Target atau jumlah belum diketahui":Math.round(percent)+" persen"}><div className="ring-ticks">{Array.from({length:60},(_,i)=><i key={i} className={percent!==null&&i<Math.round(percent*.6)?"filled":""} style={{transform:"rotate("+i*6+"deg)"}}/>)}</div><strong>{percent===null?"—":Math.round(percent)+"%"}</strong></div>;}
function Metric({s,target,color,label}:{s:Summary;target:string|undefined;color:string;label:string}){
  const p=s.state==="complete"?progress(s.value,target):null;
  return <div className="macro"><span>{label}</span><div className="macro-number"><strong>{metric(s)}</strong><small>{target!==undefined?" / "+asNum(target)+" g":" g"}</small></div><div className="bar"><i style={{width:(p??0)+"%",background:color}}/></div>{s.state==="partial"&&<small className="muted">Subtotal</small>}</div>;
}
function MealList({meals,onSelect}:{meals:MealRecord[];onSelect:(id:string)=>void}){
  return <section className="card meal-list">{meals.length===0?<div className="empty"><Utensils/><strong>Belum ada konsumsi tercatat</strong></div>:meals.slice().sort((a,b)=>b.time.localeCompare(a.time)||b.createdAt.localeCompare(a.createdAt)).map(m=>{
    const s=mealSummary([m],"energy");return <button className="meal-row" key={m.id} onClick={()=>onSelect(m.id)}><span className="meal-icon">{m.drink?<Droplet size={21}/>:<Utensils size={21}/>}</span><span className="meal-label"><strong>{m.name}</strong><small>{m.time.replace(":",".")} · {categoryNames[m.category]}{s.state==="partial"?" · subtotal":""}</small></span><span className="meal-kcal">{metric(s,0)} <small>kkal</small></span><ChevronRight size={15}/></button>;
  })}</section>;
}
function NutritionDetail({meal}:{meal:MealInput}){
  return <><section className="card detail-nutrition"><h2>Rincian nutrisi</h2>{MAIN_CODES.map(code=>{const s=mealSummary([meal],code);return <div className="detail-line" key={code}><span>{nutrientNames[code]}<small>{status(s)}</small></span><strong>{metric(s,code==="energy"?0:1)} {NUTRIENTS[code]}</strong></div>;})}<details><summary>Nutrien lainnya</summary>{CODES.filter(c=>!MAIN_CODES.includes(c as typeof MAIN_CODES[number])).map(code=>{const s=mealSummary([meal],code);return <div className="detail-line" key={code}><span>{nutrientNames[code]}</span><strong>{metric(s)} {NUTRIENTS[code]}</strong></div>;})}</details></section>
    {meal.items.some(i=>i.portionSource?.kind==="range")&&<section className="card detail-nutrition"><h2>Skenario porsi</h2><p className="muted">Rentang dari perkiraan yang lu masukkan; bahan lain ditahan pada angka tercatat. Ini bukan interval akurasi atau batas pasti kalori.</p>{!MAIN_CODES.some(code=>mealScenario(meal,code))&&<p>Belum ada nutrien yang bisa dihitung dari komponen berentang.</p>}{MAIN_CODES.map(code=>{const s=mealScenario(meal,code);if(!s)return null;return <div className="detail-line" key={code}><span>{nutrientNames[code]}<small>{s.missing.length?"Subtotal skenario · belum termasuk "+s.missing.join(", "):"Skenario bersyarat"}</small></span><strong>{num(s.low,code==="energy"?0:1)}–{num(s.high,code==="energy"?0:1)} {NUTRIENTS[code]}</strong></div>;})}<p className="muted">Perhitungan memakai perkiraan porsi yang lu pilih, bukan rata-rata rentang.</p></section>}
    <section className="card detail-nutrition"><h2>Komponen & sumber</h2>{meal.items.map(i=><div className="source-detail" key={i.id}><strong>{i.name}</strong><p>{i.amount||"Porsi belum diketahui"} {i.unit} · basis {i.basisAmount} {i.unit}</p>{i.portionSource&&<p className="muted">{portionNote(i.origin?.id,i.portionSource)}</p>}<p>{i.evidence==="label"?"Label gizi":i.evidence==="reference"?"Referensi / resep":"Estimasi bersumber"} · {i.source} · {i.condition}</p>{MAIN_CODES.map(code=>{const s=mealSummary([{...meal,items:[i]}],code);return <div className="detail-line compact" key={code}><span>{nutrientNames[code]}</span><strong>{metric(s,code==="energy"?0:1)} {NUTRIENTS[code]}</strong></div>;})}</div>)}{meal.note&&<p className="muted">{meal.note}</p>}</section></>;
}
const topics = {
  protein: ["Protein", /\bprotein\b/],
  energy: ["Kalori", /\b(kalori|energi|kkal)\b/],
  carbs: ["Karbohidrat", /\b(karbo|karbohidrat)\b/],
  fat: ["Lemak", /\blemak\b/],
  addedSugar: ["Gula tambahan", /\bgula tambahan\b/],
  fiber: ["Serat", /\bserat\b/],
  water: ["Air putih", /\b(air|minum|minuman|hidrasi)\b/]
} as const;
type Topic = keyof typeof topics;
type Turn = {question:string; answer:string; topic?:Topic;weekly?:WeeklyMetric};

const weeklyUnit=(code:WeeklyMetric)=>code==="energy"?"kkal":code==="water"?"ml":"g";
const weeklyLabel=(code:WeeklyMetric)=>code==="water"?"Air putih":nutrientNames[code];
type Weeks=ReturnType<typeof weeklyInsights>;
function weekText(w:Weeks[number],code:WeeklyMetric){
  return (w.mean?(w.estimated?"≈ ":"")+num(w.mean)+" "+weeklyUnit(code)+"/hari":"Belum ada rata-rata")+" · "+w.count+" dari 7 hari";
}
function trendText(weeks:Weeks){
  const direction=weeklyDirection(weeks);
  if(direction===null)return "Belum bisa membandingkan. Kedua periode perlu 7 hari lengkap tanpa estimasi.";
  if(num(weeks[0].mean)===num(weeks[1].mean)&&direction!==0)return "Selisihnya terlalu kecil untuk terlihat setelah pembulatan.";
  return "Rata-rata "+(direction>0?"naik":direction<0?"turun":"tetap")+" dibanding 7 hari sebelumnya.";
}
const weeklyMethod="Gw cuma menghitung hari yang lu tandai cukup lengkap dengan data lengkap untuk zat ini. Hari kosong nggak dianggap nol. Estimasi memakai porsi yang dipilih.";
function weeklyAnswer(data:JournalData,date:string,question:string,code:WeeklyMetric,why=false):Turn{
  const weeks=weeklyInsights(data,date,code);
  const first=weeks[0];
  const summary=weeklyLabel(code)+" · 7 hari terakhir ("+dateText(first.start,true)+" – "+dateText(date,true)+") · "+weekText(first,code)+". Sebelumnya · "+weekText(weeks[1],code)+". "+trendText(weeks);
  const hint=first.count<7?" Buka Riwayat → Ringkasan mingguan untuk cek hari yang belum masuk.":"";
  return {question,weekly:code,answer:why?weeklyMethod+" "+weekText(first,code):summary+hint+(preference(data,"coachDetail")==="yes"?" "+weeklyMethod:"")};
}

function WeeklyPanel({data,today,onRoute}:{data:JournalData;today:string;onRoute:(r:Route)=>void}){
  const [code,setCode]=useState<WeeklyMetric>("protein");
  const [index,setIndex]=useState(0);
  const weeks=weeklyInsights(data,today,code);
  const selected=weeks[index];
  return <section className="card form-card weekly-panel" aria-label="Ringkasan mingguan">
    <h2>Ringkasan mingguan</h2>
    <label className="field">Indikator tren<select value={code} onChange={e=>setCode(e.target.value as WeeklyMetric)}>
      {[...MAIN_CODES,"water" as const].map(k=><option key={k} value={k}>{weeklyLabel(k)}</option>)}
    </select></label>
    {code==="water"&&<p className="muted">Hanya air putih.</p>}
    <div aria-live="polite"><strong>{weekText(weeks[0],code)}</strong><p>{trendText(weeks)}</p></div>
    <details className="weekly-details"><summary>Rincian 4 minggu <ChevronDown size={17}/></summary>
    {weeks.map((w,i)=><button key={w.end} className="detail-line button-line" aria-pressed={index===i}
      style={{display:"block",width:"100%",textAlign:"left",padding:"10px",borderLeft:index===i?"3px solid currentColor":"3px solid transparent"}}
      onClick={()=>setIndex(i)}>
      <strong>{dateText(w.start,true)} – {dateText(w.end,true)}</strong>
      <div>{weekText(w,code)}</div>
      <div style={{display:"flex",gap:4,marginTop:6}} aria-hidden="true">{w.days.map(d=><span key={d.date}
        style={{height:5,flex:1,borderRadius:3,background:"currentColor",opacity:d.status==="included"?1:0.14}}/>)}</div>
    </button>)}
    <p className="muted">Setiap garis pekat menandai hari yang dihitung. {weeklyMethod}</p>
    <h3>Rincian · {dateText(selected.start,true)}</h3>
    {selected.days.map(d=><button className="detail-line button-line" key={d.date} onClick={()=>onRoute({name:"day",date:d.date})}>
      <span>{dateText(d.date,true)}</span><strong>{d.status==="included"?(d.approx?"≈ ":"")+num(d.value)+" "+weeklyUnit(code):d.status==="review"?"Perlu tinjauan":"Data kurang"}</strong>
    </button>)}
    </details>
  </section>;
}

function reply(data:JournalData,date:string,question:string,last?:Topic):Turn {
  const q = question.toLowerCase();
  const say = (answer:string,topic?:Topic)=>({question,answer,topic});
  if (/hapus|\bubah\b|catatkan|tambahkan|kirim|simpan|koreksi/.test(q))
    return say("Gw cuma bisa baca jurnal. Belum ada yang berubah atau dikirim. Pakai formulir atau buka detail catatan untuk mengedit.");
  if(/\b(mingguan|minggu ini|seminggu terakhir|7 hari terakhir|tujuh hari terakhir|tren)\b/.test(q)&&
     !/kemarin|besok|lalu|depan|bulan|tanggal|\d/.test(q.replace(/7 hari terakhir/,""))){
    const keys=(Object.keys(topics) as Topic[]).filter(k=>topics[k][1].test(q));
    if(/berat badan|berat gw|beratku/.test(q))return say("Gw belum punya data tren berat badan. Gw bisa cek tren asupan di jurnal.");
    if(/gula/.test(q)&&!keys.includes("addedSugar"))return say("Untuk tren gula, sebutkan gula tambahan.");
    if(keys.length!==1)return say("Pilih satu indikator, misalnya ‘Tren protein’ atau ‘Kalori mingguan’.");
    return weeklyAnswer(data,date,question,keys[0]);
  }
  if (/kemarin|besok|minggu|bulan|tanggal|tadi malam|\d/.test(q))
    return say("Gw bisa cek hari ini atau 7 hari terakhir. Untuk tanggal lain buka Riwayat. Input porsi lewat formulir supaya jelas.");
  if (/gula/.test(q) && !/gula tambahan/.test(q))
    return say("Maksud lu gula tambahan? Gw pisahin dari gula total. Coba tanya ‘Gula tambahan hari ini’.");
  const matches = (Object.keys(topics) as Topic[]).filter(k=>topics[k][1].test(q));
  const why = /^(kenapa|kok bisa|dari mana|sumbernya|gimana hitungnya)[?!. ]*$/.test(q);
  const topic = why ? last : matches[0];
  if (!topic || matches.length>1)
    return say("Tanya satu per satu ya. Gw bisa cek protein, kalori, karbo, lemak, gula tambahan atau air hari ini.");
  const target = targetForDate(data.targets,date);
  const goal = target?.values[topic==="water"?"waterMl":topic];
  const unit = topic==="water"?"ml":topic==="energy"?"kkal":"g";
  const suffix = goal===undefined?" Belum ada target.":" "+(topic==="addedSugar"?"Batas":"Target")+" lu "+asNum(goal)+" "+unit+".";
  if(topic==="water"){
    const basis=target?.hydrationBasis??"waterOnly";
    const w=hydration(data.drinks.filter(d=>d.date===date),basis);
    const label=basis==="waterOnly"?"Air putih":"Semua minuman";
    if(why)return say("Sesuai pengaturan, gw jumlahin volume untuk "+label.toLowerCase()+". Ada "+w.known+" catatan dengan volume dan "+w.missing+" tanpa volume.",topic);
    return say(label+(w.value===null?(w.missing?" belum diketahui.":" belum dicatat."):" tercatat "+num(w.value)+" ml."+(w.missing?" Baru subtotal, ada volume kosong.":""))+suffix,topic);
  }
  const meals=data.meals.filter(m=>m.date===date);
  const summary=mealSummary(meals,topic);
  if(why)return say("Gw pakai "+meals.length+" catatan konsumsi hari ini sesuai porsi yang dimakan. Cek gizi nggak ikut dihitung. Nilai kosong tetap nggak diketahui. Buka detail konsumsi buat cek sumber dan porsinya.",topic);
  const result=!meals.length?"belum ada catatan konsumsi":summary.value===null?"nilainya belum diketahui":
    (summary.state==="partial"?"baru subtotal ":"tercatat ")+metric(summary)+" "+unit+
    (summary.estimated?" (estimasi)":"")+(summary.state==="partial"?". Cek komponen yang belum lengkap":"");
  return say(topics[topic][0]+" hari ini, "+result+"."+suffix,topic);
}

function preference(data:JournalData,key:string){
  return data.settings.find(s=>s.key===key)?.value??"";
}

function CoachMemory({data}:{data:JournalData}){
  const name=preference(data,"displayName"), size=preference(data,"tumblerMl");
  const detailed=preference(data,"coachDetail")==="yes";
  const defaults=useNames("");
  const [status,setStatus]=useState("");
  const [busy,setBusy]=useState(false);
  async function change(key:string,value:string){
    setBusy(true);
    try{
      if(value) await setSetting(key,value);
      else await db.settings.delete(key);
      setStatus(value?"Preferensi tersimpan.":"Preferensi dilupakan. Jurnal tetap utuh.");
    }catch(e){setStatus(errorText(e));}finally{setBusy(false);}
  }
  return <section className="card form-card memory-settings">
    <p className="muted">Preferensi lokal · ikut cadangan. Melupakan preferensi tidak mengubah jurnal atau cadangan lama.</p>
    {defaults.name&&<p className="muted">{name?"Lu memilih satu panggilan. Lupakan pilihan ini untuk kembali ke sapaan pribadi.":"Sein memanggil lu "+defaults.name+", "+defaults.alias+", atau "+defaults.first+" sesuai obrolan. Simpan satu panggilan kalau lu mau selalu dipanggil begitu."}</p>}
    <p className="muted">Tumbler · {size?size+" ml":"belum diatur"} · {detailed?"Dengan penjelasan":"Ringkas"}</p>
    <fieldset disabled={busy}>
      {([["displayName","Nama panggilan",name],["tumblerMl","Kapasitas tumbler (ml)",size]] as const).map(([key,label,current])=>
        <form key={key+current} className="form-stack" onSubmit={e=>{
          e.preventDefault();
          const value=String(new FormData(e.currentTarget).get("value")??"").trim();
          if(value)void change(key,value);
        }}>
          <label className="field">{label}<input name="value" defaultValue={current} required maxLength={key==="displayName"?80:5} inputMode={key==="displayName"?"text":"numeric"}/></label>
          <button className="secondary">Simpan {key==="displayName"?"nama":"kapasitas"}</button>
          {current&&<button type="button" className="secondary" onClick={()=>change(key,"")}>Lupakan {key==="displayName"?"nama":"tumbler"}</button>}
        </form>)}
      <label className="check-line"><input type="checkbox" checked={detailed} onChange={e=>change("coachDetail",e.target.checked?"yes":"")}/> Selalu jelaskan cara hitung</label>
    </fieldset>
    <p role="status" className="muted">{status}</p>
  </section>;
}

function CoachChat({data,date}:{data:JournalData;date:string}){
  const [draft,setDraft]=useState("");
  const [turns,setTurns]=useState<(Turn & {sequence:number})[]>([]);
  const latest=useRef<HTMLElement|null>(null);
  const composer=useRef<HTMLDivElement|null>(null);
  const sequence=useRef(0);
  const panel=useRef<HTMLElement|null>(null);
  const form=useRef<HTMLFormElement|null>(null);
  // Chrome can resize the layout viewport for the IME; browsers that resize only
  // the visual viewport still need a non-overlay navigation while it is shortened.
  useEffect(()=>{
    const viewport=window.visualViewport;
    let frame=0;
    const resize=()=>{
      const compact=!!viewport&&viewport.scale===1&&window.innerHeight-viewport.height>100;
      panel.current?.toggleAttribute("data-keyboard-viewport",compact);
      cancelAnimationFrame(frame);
      if((compact||window.innerHeight<=500)&&form.current?.contains(document.activeElement)){
        frame=requestAnimationFrame(()=>{
          const element=form.current;
          if(!element)return;
          const rect=element.getBoundingClientRect(), top=viewport?.offsetTop??0,
            height=viewport?.height??window.innerHeight;
          if(rect.top<top||rect.bottom>top+height-8)element.scrollIntoView({block:"center",behavior:"instant"});
        });
      }
    };
    window.addEventListener("resize",resize);
    viewport?.addEventListener("resize",resize);
    resize();
    return()=>{cancelAnimationFrame(frame);window.removeEventListener("resize",resize);viewport?.removeEventListener("resize",resize);};
  },[]);

  const size=preference(data,"tumblerMl");
  const who=useNames(preference(data,"displayName"));
  const voice=useCoachVoice();
  const intro=useRef({});
  useEffect(()=>{
    if(!turns.length)return;
    // In sticky mode the composer may cover the last lines even when the article
    // is inside the viewport. Its height changes with chips, font size and locale.
    const frame=requestAnimationFrame(()=>{
      const last=latest.current,box=composer.current;
      if(!last||!box)return;
      const view=window.visualViewport;
      const top=view?.offsetTop??0;
      const edge=Math.min(box.getBoundingClientRect().top,top+(view?.height??innerHeight));
      const rect=last.getBoundingClientRect();
      const distance=Math.min(rect.bottom-edge+12,rect.top-top-8);
      if(distance>0)window.scrollBy({top:Math.ceil(distance),behavior:"instant"});
    });
    return ()=>cancelAnimationFrame(frame);
  },[turns,voice.warning]);
  const greeting=who.name?"Hai, "+who.name+"!":"Hai!";
  const welcome=data.meals.some(m=>m.date===date)?"Mau cek protein atau lihat tren minggu ini?":"Mau cek apa dari jurnal lu?";
  const [proposal,setProposal]=useState("");
  const [failure,setFailure]=useState("");
  const [busy,setBusy]=useState(false);
  async function confirmSize(){
    setBusy(true);
    try{
      await setSetting("tumblerMl",proposal);
      setProposal("");
      setTurns([]);
    }catch(e){setFailure(errorText(e));}finally{setBusy(false);}
  }
  function ask(text:string){
    if(!text.trim())return;
    if(busy)return;
    voice.stop();
    const question=text.trim();
    const match=/^mulai sekarang[,]?\s+tumbler(?:\s+(?:gw|gue|aku|saya))?\s+([1-9]\d{0,4})\s*ml[.!]?$/i.exec(question);
    setProposal(match?.[1]??"");
    setFailure("");
    let turn:Turn;
    const personal=smallTalk(question,who);
    if(personal)turn={question,answer:personal};
    else if(turns[0]?.weekly&&/^(kenapa|kok bisa|dari mana|sumbernya|gimana hitungnya)[?!. ]*$/i.test(question))
      turn=weeklyAnswer(data,date,question,turns[0].weekly,true);
    else if(match)turn={question,answer:"Simpan kapasitas ini untuk pilihan minuman berikutnya? Riwayat tetap sama."};
    else if(/tumbler/i.test(question))turn={question,answer:size?
      "Kapasitas tersimpan "+size+" ml. Ubah atau lupakan lewat Memori Coach Sein. Belum ada minuman yang dicatat.":
      "Berapa kapasitas tumbler lu dalam ml? Isi di Memori Coach Sein atau ketik ‘Mulai sekarang tumbler gw … ml’."};
    else if(/hari ini.*(setengah|separuh)/i.test(question))turn={question,answer:"Untuk sekali makan, buka detail konsumsi hari ini dan pilih Koreksi. Gw belum mengubah porsi atau kebiasaan lu."};
    else {
      turn=reply(data,date,question,turns[0]?.topic);
      if(turn.topic&&preference(data,"coachDetail")==="yes"){
        const explanation=reply(data,date,"kenapa",turn.topic).answer;
        if(turn.answer!==explanation)turn.answer+=" "+explanation;
      }
    }
    if(!personal && who.name){
      if(/^(kenapa|kok bisa|dari mana|sumbernya|gimana hitungnya)[?!. ]*$/i.test(question) && (turn.topic||turn.weekly))
        turn.answer="Gini, "+who.first+". "+turn.answer;
      else if(turn.weekly)turn.answer="Ini tren lu, "+who.alias+". "+turn.answer;
      else if(turn.topic && turns.length===0)turn.answer="Gw cek, "+who.name+". "+turn.answer;
    }
    setTurns([{...turn,sequence:++sequence.current},...turns.slice(0,9)]);
    setDraft("");
  }
  return <section ref={panel} className="chat-panel" aria-label="Percakapan Coach">
    <div className="chat-intro"><span className="coach-icon"><AudioLines size={22}/></span><div><strong>{greeting}</strong><p>{welcome}</p></div>{voice.control(intro.current,greeting+" "+welcome,"sapaan Coach Sein")}</div>
    <details className="chat-info"><summary>Tentang chat</summary><p className="muted">Sein Pro Ein · Jawaban otomatis dari jurnal lokal. Maksimal 10 tanya jawab terakhir; hilang saat keluar dari Coach atau kapasitas tumbler berubah. Chat tidak mengubah jurnal. Ketuk ikon speaker untuk mendengarkan suara Indonesia dari perangkat. Mikrofon tidak digunakan.</p></details>
    <div className="chat-turns" aria-live="polite">{turns.slice().reverse().map((t,i)=><article ref={i===turns.length-1?latest:null} key={t.sequence}><div className="chat-question">{t.question}</div><div className="chat-answer"><span className="coach-icon"><AudioLines size={16}/></span><p>{t.answer}</p>{voice.control(t,t.answer,"jawaban "+(i+1))}</div></article>)}</div>
    {proposal&&<div className="card form-stack">
      <button disabled={busy} className="primary" onClick={confirmSize}>Ingat tumbler {proposal} ml</button>
      <button disabled={busy} className="secondary" onClick={()=>setProposal("")}>Batal</button>
      {failure&&<p role="alert">{failure}</p>}
    </div>}
    <div ref={composer} className="chat-composer">
      {voice.warning&&<p className="voice-note" role="status">{voice.warning}</p>}
      <div className="chat-chips" aria-label="Pertanyaan cepat">
        {["Protein","Kalori","Air","Gula tambahan","Tren protein","Kenapa?"].map(s=><button key={s} className="chip" onClick={()=>ask(s)}>{s}</button>)}
      </div>
      <form ref={form} className="composer-form" onSubmit={e=>{e.preventDefault();ask(draft)}}>
        <input aria-label="Tanya Coach Sein" value={draft} maxLength={240} onChange={e=>setDraft(e.target.value)} placeholder="Tanya Coach Sein…"/>
        <button className="primary send-button" aria-label="Tanya" disabled={busy||!draft.trim()}><Send size={19}/></button>
      </form>
      {!!turns.length&&<button className="text-button clear-chat" disabled={busy} onClick={()=>{voice.stop();setProposal("");setTurns([]);setDraft("")}}>Bersihkan chat</button>}
    </div>
  </section>;
}

function ReminderSettings({data}:{data:JournalData}){
  const saved=preference(data,"reminder")||"off|19:00|22:00|06:00";
  const {kind,at,start,end}=scheduleParts(saved);
  const [message,setMessage]=useState("");
  return <form key={saved} className="card form-card" onChange={()=>setMessage("")} onSubmit={async e=>{
    e.preventDefault();
    const f=new FormData(e.currentTarget);
    const value=["kind","at","start","end"].map(k=>f.get(k)).join("|");
    try{
      await db.transaction("rw",db.settings,async()=>{
        await setSetting("reminder",value);
        if(saved!==value)await db.settings.delete("pause");
      });
      setMessage("Jadwal tersimpan.");
    }catch(err){setMessage(errorText(err));}
  }}>
    <p className="muted">Hanya di beranda saat aplikasi aktif. Berlaku 30 menit dari jadwal WIB. Jam tenang yang sama berarti tanpa jeda.</p>
    <label className="field">Jenis pengingat<select name="kind" defaultValue={kind}>
      <option value="off">Nonaktif</option><option value="review">Cek jurnal</option><option value="water">Cek target minum</option>
    </select></label>
    {kind==="water"&&<small>Perlu target minum. Pengingat berhenti setelah target tercapai.</small>}
    {([["at","Waktu pengingat",at],["start","Mulai jam tenang",start],["end","Akhir jam tenang",end]] as const).map(([k,label,v])=>
      <label key={k} className="field">{label}<input name={k} type="time" required defaultValue={v}/></label>)}
    <button className="secondary">Simpan pengingat</button><span role="status">{message}</span>
  </form>;
}

function Reminder({data,date,open}:{data:JournalData;date:string;open:(r:Route)=>void}){
  const [instant,setInstant]=useState(()=>new Date());
  useEffect(()=>{
    const tick=()=>setInstant(new Date());
    const id=setInterval(tick,15000);
    document.addEventListener("visibilitychange",tick);
    return ()=>{clearInterval(id);document.removeEventListener("visibilitychange",tick);};
  },[]);
  const {localDate,localTime}=jakartaDateTime(instant);
  const saved=preference(data,"reminder");
  if(!saved||document.hidden||date!==localDate)return null;
  const type=reminderDue(saved,date,localTime,preference(data,"pause"));
  if(!type)return null;
  const water=type==="water";
  if(water){
    const target=targetForDate(data.targets,date),goal=target?.values.waterMl;
    const w=hydration(data.drinks.filter(d=>d.date===date),target?.hydrationBasis??"waterOnly");
    if(!goal||cmp(w.value??ZERO,decimal(goal))>=0)return null;
  }else if(data.reviews.some(r=>r.date===date&&r.status==="complete"))return null;
  const pause=(until:number)=>setSetting("pause",date+"|"+until).catch(e=>alert(errorText(e)));
  return <section className="card form-card" aria-label="Pengingat Coach">
    <p role="status">{water?"Ada minuman yang belum lu catat?":data.meals.some(m=>m.date===date)?"Yuk, cek kelengkapan jurnal hari ini.":"Lu udah makan hari ini? Kalau sudah, cek catatan lu."}</p>
    <button className="primary" onClick={()=>open(water?{name:"water",date}:{name:"day",date})}>{water?"Catat minuman":"Tinjau hari ini"}</button>
    {minutesAt(localTime)<1425&&<button className="secondary" onClick={()=>pause(minutesAt(localTime)+15)}>Tunda 15 menit</button>}
    <button className="secondary" onClick={()=>pause(1440)}>Lewati hari ini</button>
  </section>;
}

function DailyReview({data,date,today}:{data:JournalData;date:string;today:boolean}){
  const meals=data.meals.filter(m=>m.date===date),target=targetForDate(data.targets,date);
  const water=hydration(data.drinks.filter(d=>d.date===date),target?.hydrationBasis??"waterOnly");
  const goal=target?.values.waterMl;
  return <details className="card disclosure daily-review">
    <summary><span>Evaluasi harian</span><small>{meals.length} konsumsi</small><ChevronDown size={18}/></summary>
    <div className="review-content">
    <p className="muted">{!meals.length?"Jurnal makan masih kosong. ":""}{!target?"Target belum diatur. ":""}— = belum dicatat atau belum diketahui.{target?" Target ditampilkan jika diatur.":""}</p>
    {MAIN_CODES.map(code=>{
      const s=mealSummary(meals,code),range=dayRange(meals,code),limit=target?.values[code];
      const unit=code==="energy"?" kkal":" g",sugar=code==="addedSugar";
      const pending=meals.filter(m=>mealSummary([m],code).state!=="complete").map(m=>m.name);
      let note="";
      if(limit!==undefined&&s.value&&s.state==="complete"){
        const t=decimal(limit),gap=sub(s.value,t);
        if(range)note=cmp(range.low,t)<=0&&cmp(range.high,t)>=0?
          (sugar?"Rentang menyentuh batas.":"Target mungkin sudah tercapai."):
          (cmp(range.low,t)>0?"Seluruh rentang di atas ":"Seluruh rentang di bawah ")+(sugar?"batas.":"target.");
        else note=cmp(gap,ZERO)===0?(sugar?"Tepat di batas.":"Sesuai target."):
          (cmp(gap,ZERO)>0?"+":"")+num(gap)+unit+" dari "+(sugar?"batas.":"target.");
      }
      return <div className="review-row" key={code}><span>{nutrientNames[code]}</span>
        <div><strong>{s.value?(s.state==="partial"?"Subtotal ":"")+(range?num(range.low)+"–"+num(range.high):metric(s))+unit:"—"}</strong>
        {limit!==undefined&&<small>{sugar?"Batas ":"Target "}{asNum(limit)}{unit}</small>}
        {note&&<small>{note}</small>}{pending.length>0&&<small>Belum lengkap · {pending.join(", ")}</small>}</div></div>;
    })}
    <div className="review-row"><span>{target?.hydrationBasis==="allDrinkVolume"?"Semua minuman":"Air putih"}</span><div>
    <strong>{water.value?(water.missing?"Subtotal ":"")+num(water.value)+" ml":"—"}</strong>
    {goal!==undefined&&<small>Target {asNum(goal)} ml</small>}
    {water.missing?<small>{water.missing} volume kosong</small>:water.value&&goal&&cmp(water.value,decimal(goal))>=0?<small>Target tercapai</small>:null}</div></div>
    {!today&&meals.length>0&&<p className="muted"><CoachText data={data} date={date}/></p>}
    <p className="muted">Cek gizi terpisah. Selisih target berlaku hari ini saja.</p>
    </div>
  </details>;
}

function CoachText({data,date}:{data:JournalData;date:string}){
  const meals=data.meals.filter(m=>m.date===date),p=mealSummary(meals,"protein"),target=targetForDate(data.targets,date)?.values.protein;
  const {name,alias}=useNames(preference(data,"displayName"));
  if(!meals.length)return <>{name?"Hai, "+name+"! ":""}Belum ada catatan makan hari ini. Mau mulai dari menu terakhir lu?</>;
  if(p.state==="unknown"||p.state==="partial")return <>Protein lu belum terhitung lengkap. Cek porsi atau sumber yang kosong dulu; gw nggak mau ngarang angka.</>;
  if(target===undefined)return <>Protein tercatat {metric(p)} g. Target belum ditetapkan, jadi gw belum bisa menilai kecukupannya.</>;
  const range=dayRange(meals,"protein");
  if(range&&cmp(range.low,decimal(target))<=0&&cmp(range.high,decimal(target))>=0)return <>Protein {num(range.low)}–{num(range.high)} g. Target mungkin sudah tercapai. Cek porsi sebelum memutuskan.</>;
  if(p.value&&cmp(p.value,decimal(target))>=0)return <>{alias?"Mantap, "+alias+"! ":""}Protein tercatat {metric(p)} g dari target {asNum(target)} g. {p.estimated?"Ini masih estimasi. ":""}Lanjutkan rutinitas yang konsisten.</>;
  return <>Protein tercatat {metric(p)} g dari target {asNum(target)} g. {p.estimated?"Angkanya masih perkiraan. ":""}Kalau mau makan lagi, pertimbangkan tempe atau telur sesuai selera lu.</>;
}
function Day({data,date,today,onRoute}:{data:JournalData;date:string;today:boolean;onRoute:(r:Route)=>void}){
  const meals=data.meals.filter(m=>m.date===date),drinks=data.drinks.filter(d=>d.date===date),target=targetForDate(data.targets,date),values=target?.values??{},energy=mealSummary(meals,"energy");
  const water=hydration(drinks,target?.hydrationBasis??"waterOnly"),sugar=mealSummary(meals,"addedSugar"),pct=energy.state==="complete"?progress(energy.value,values.energy):null;
  let energyNote=values.energy===undefined?"Target belum ditetapkan":energy.state==="empty"?"Belum ada catatan · target "+asNum(values.energy)+" kkal":energy.state!=="complete"?"Total belum lengkap · target "+asNum(values.energy)+" kkal":energy.value?(()=>{const gap=sub(decimal(values.energy!),energy.value!);return (cmp(gap,ZERO)<0?"Di atas target "+num(sub(ZERO,gap),0):"Sisa terhadap target "+num(gap,0))+" kkal"+(energy.estimated?" (estimasi)":"");})():"Belum diketahui";
  const range=dayRange(meals,"energy");
  if(range&&energy.state==="complete")energyNote="Rentang "+num(range.low)+"–"+num(range.high)+" kkal · lihat evaluasi";
  return <><div className="day-heading"><h1>{today?"Hari ini":"Detail hari"}</h1><span>{dateText(date,true)}</span></div>
    {today&&<Reminder data={data} date={date} open={onRoute}/>}
    <section className="card dashboard-card"><div className="energy-top"><div className="energy-copy"><span className="eyebrow">{energy.estimated?"Estimasi kalori":"Kalori tercatat"}</span><div className="energy-number">{metric(energy,0)} <small>kkal</small></div><p className="muted">{energyNote}</p>{energy.state==="partial"&&<span className="status">Subtotal</span>}</div><Ring percent={pct}/></div><div className="macro-grid"><Metric label="Protein" s={mealSummary(meals,"protein")} target={values.protein} color="var(--protein)"/><Metric label="Karbo" s={mealSummary(meals,"carbs")} target={values.carbs} color="var(--carbs)"/><Metric label="Lemak" s={mealSummary(meals,"fat")} target={values.fat} color="var(--fat)"/></div></section>
    <section className="card mini-grid"><button className="mini" onClick={()=>onRoute({name:"water",date})}><span><Droplet size={20} className="water-icon"/>{target?.hydrationBasis==="allDrinkVolume"?"Minuman":"Air putih"}</span><div><strong>{num(water.value,0)}</strong><small>{values.waterMl?" / "+asNum(values.waterMl)+" ml":" ml"}</small><Plus className="water-icon" size={22}/></div>{water.missing>0&&<small>Subtotal · volume belum diketahui</small>}</button><button className="mini" onClick={()=>onRoute({name:"sugar",date})}><span><Box size={19}/> Gula tambahan</span><div><strong>{metric(sugar)} g</strong><small>{sugar.state==="partial"?"subtotal":values.addedSugar!==undefined?"batas "+asNum(values.addedSugar)+" g":""}</small><ChevronRight size={18}/></div></button></section>
    {today&&<button className="coach-card" onClick={()=>onRoute({name:"coach"})}><span className="coach-icon"><AudioLines size={23}/></span><div><strong>Coach Sein</strong><p><CoachText data={data} date={date}/></p></div><ChevronRight size={20}/></button>}
    <DailyReview data={data} date={date} today={today}/>
    <div className="section-heading journal-heading"><h2>Jurnal makan</h2><button className="text-button" onClick={()=>onRoute(today?{name:"history"}:{name:"log",date})}>{today?"Lihat semua":"Tambah"}</button></div>
    <MealList meals={today?meals.slice().sort((a,b)=>b.time.localeCompare(a.time)).slice(0,4):meals} onSelect={id=>onRoute({name:"meal",id})}/>
    {!today&&<section className="card detail-nutrition"><h2>Minuman</h2>{drinks.length===0?<p className="muted">Belum ada minuman.</p>:drinks.map(d=><button className="detail-line button-line" key={d.id} onClick={()=>onRoute(d.mealId?{name:"meal",id:d.mealId}:{name:"editDrink",id:d.id,revision:d.revision})}><span>{d.name}<small>{d.time} · {d.kind==="water"?"Air putih":"Minuman lain"}</small></span><strong>{d.volumeMl===""?"—":asNum(d.volumeMl)} ml</strong><ChevronRight size={16}/></button>)}<button className="text-button" onClick={()=>onRoute({name:"water",date})}><Plus size={16}/> Catat minuman</button></section>}
    {!today&&<section className="card form-card"><label className="field"><span>Kelengkapan hari</span><select value={data.reviews.find(r=>r.date===date)?.status??"unreviewed"} onChange={e=>setReview(date,e.target.value as Review).catch(err=>alert(errorText(err)))}><option value="unreviewed">Belum ditinjau</option><option value="partial">Belum lengkap</option><option value="complete">Cukup lengkap</option></select></label><p className="muted">Kelengkapan hari berbeda dari kelengkapan tiap nutrien.</p></section>}
  </>;
}
function HistoryPage({data,onRoute,today}:{data:JournalData;onRoute:(r:Route)=>void;today:string}){
  const [query,setQuery]=useState(""),[date,setDate]=useState("");
  const byDate=new Map<string,MealRecord[]>();
  for(const meal of data.meals){
    const list=byDate.get(meal.date);
    if(list)list.push(meal);else byDate.set(meal.date,[meal]);
  }
  const reviews=new Map(data.reviews.map(r=>[r.date,r.status]));
  const allDates=Array.from(new Set([today,...byDate.keys(),...data.drinks.map(d=>d.date),...reviews.keys()])).sort().reverse();
  const needle=query.toLocaleLowerCase("id");
  const dates=(date?[date]:allDates).filter(d=>!needle||byDate.get(d)?.some(m=>m.name.toLocaleLowerCase("id").includes(needle)));
  return <><div className="day-heading"><h1>Riwayat</h1><CalendarDays size={23}/></div><section className="card history-filter"><label className="search-field"><Search size={18}/><input aria-label="Cari makanan" placeholder="Cari makanan" value={query} onChange={e=>setQuery(e.target.value)}/></label><label className="field"><span>Pilih tanggal</span><input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>{date&&<button className="text-button" onClick={()=>setDate("")}>Semua tanggal</button>}</section>
    {!date&&!query&&<WeeklyPanel data={data} today={today} onRoute={onRoute}/>}
    {dates.length===0&&<div className="card empty">Tidak ada hasil.</div>}
    {dates.map(d=>{const m=byDate.get(d)??[],s=mealSummary(m,"energy"),p=mealSummary(m,"protein");return <button key={d} className="card day-row" onClick={()=>onRoute({name:"day",date:d})}><div><strong>{dateText(d)}</strong><small>{m.length} konsumsi · {reviews.get(d)==="complete"?"Cukup lengkap":"Belum lengkap / ditinjau"}</small></div><div className="day-row-values"><strong>{metric(s,0)} kkal</strong><small>{metric(p)} g protein</small></div><ChevronRight size={20}/></button>})}
    {data.analyses.length>0&&<section className="card detail-nutrition"><h2>Cek gizi (bukan konsumsi)</h2>{data.analyses.slice().sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).map(a=><button className="detail-line button-line" key={a.id} onClick={()=>onRoute({name:"analysis",id:a.id})}><span>{a.draft.name}<small>{a.convertedMealId?"Sudah dicatat":"Analisis manual"}</small></span><ChevronRight size={18}/></button>)}</section>}
    </>;
}
function App(){
  const [data,setData]=useState<JournalData|null>(null),[loadError,setLoadError]=useState(""),[route,setRoute]=useState<Route>({name:"today"}),[stack,setStack]=useState<Route[]>([]),[toast,setToast]=useState(""),[online,setOnline]=useState(navigator.onLine),[today,setToday]=useState(jakartaDateTime(new Date()).localDate);
  useEffect(()=>{const sub=liveQuery(()=>readAll()).subscribe({next:setData,error:e=>setLoadError(errorText(e))});const tick=()=>{void purgeMedia().catch(()=>{});void purgeJobs().catch(()=>{});setOnline(navigator.onLine);setToday(jakartaDateTime(new Date()).localDate);};tick();window.addEventListener("online",tick);window.addEventListener("offline",tick);window.addEventListener("focus",tick);const timer=setInterval(tick,30000);return()=>{sub.unsubscribe();window.removeEventListener("online",tick);window.removeEventListener("offline",tick);window.removeEventListener("focus",tick);clearInterval(timer);}},[]);
  useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(""),4000);return()=>clearTimeout(t);},[toast]);
  useEffect(()=>{const theme=data?.settings.find(s=>s.key==="theme")?.value??"system";document.documentElement.dataset.theme=theme;},[data]);
  const owner=useNames("");
  useOpening(!!data,!!loadError);
  const [motion,setMotion]=useState("still");
  const nav=(r:Route)=>{setMotion(transition(route.name,r.name));setStack(s=>[...s,route]);setRoute(r);window.scrollTo(0,0);};
  const root=(r:Route)=>{setMotion(transition(route.name,r.name));setStack([]);setRoute(r);window.scrollTo(0,0);};
  const back=()=>{const previous=stack.at(-1)??{name:"today"};setMotion(transition(route.name,previous.name,true));setRoute(previous);setStack(s=>s.slice(0,-1));window.scrollTo(0,0);};
  const notify=(s:string)=>setToast(s);
  if(loadError)return <div className="shell"><Logo/><section className="card"><h1>Database tidak dapat dibuka</h1><p role="alert">{loadError}</p><button className="primary" onClick={()=>location.reload()}>Coba lagi</button></section></div>;
  if(!data)return <div className="shell"><Logo/><p role="status">Membuka jurnal lokal…</p></div>;
  const name=preference(data,"displayName"), shown=name.trim()||owner.name;
  const active=route.name==="day"||route.name==="history"?"history":route.name==="coach"?"coach":route.name==="profile"?"profile":"today";
  const meal=route.name==="meal"||route.name==="edit"?data.meals.find(m=>m.id===route.id):undefined;
  const analysis=route.name==="analysis"||route.name==="editAnalysis"||route.name==="convert"?data.analyses.find(a=>a.id===route.id):undefined;
  const drink=route.name==="editDrink"?data.drinks.find(d=>d.id===route.id):undefined;
  let body:ReactNode;
  switch(route.name){
    case "today":body=<Day data={data} date={today} today onRoute={nav}/>;break;
    case "day":body=<><PageTitle onBack={back}>Riwayat</PageTitle><div className="date-nav"><button aria-label="Hari sebelumnya" className="icon-button" onClick={()=>setRoute({name:"day",date:shiftDate(route.date,-1)})}><ChevronLeft/></button><strong>{dateText(route.date)}</strong><button aria-label="Hari berikutnya" className="icon-button" onClick={()=>setRoute({name:"day",date:shiftDate(route.date,1)})}><ChevronRight/></button></div><Day data={data} date={route.date} today={false} onRoute={nav}/></>;break;
    case "history":body=<HistoryPage data={data} today={today} onRoute={nav}/>;break;
    case "add":body=<><PageTitle onBack={back}>Tambah</PageTitle><section className="card action-list"><button onClick={()=>nav({name:"log",date:today})}><NotebookPen/><span><strong>Catat konsumsi</strong><small>Masuk jurnal harian</small></span><ChevronRight/></button><button onClick={()=>nav({name:"check",date:today})}><ScanLine/><span><strong>Cek gizi</strong><small>Hitung tanpa menambah konsumsi</small></span><ChevronRight/></button><button onClick={()=>nav({name:"water",date:today})}><Droplet/><span><strong>Catat air</strong><small>Volume yang diminum</small></span><ChevronRight/></button><button onClick={()=>nav({name:"capture",date:today})}><Camera/><span><strong>Foto makanan / label</strong><small>OCR label lokal · foto sementara</small></span><ChevronRight/></button></section></>;break;
    case "capture":body=<PhotoCapture date={route.date} onBack={back} onSave={async(input,op,mode,owner)=>{if(mode==="check"){const r=await saveAnalysis(input,op,db,owner);root({name:"analysis",id:r.resultId});notify("Cek gizi tersimpan, tidak masuk jurnal.");}else{const r=await saveMeal(input,op,undefined,db,owner);root({name:"meal",id:r.resultId});notify("Konsumsi tersimpan.");}}}/>;break;
    case "log":case "check":body=<FoodForm key={route.name+route.date} initial={newMeal(route.date)} mode={route.name} onBack={back} onSave={async(input,op)=>{if(route.name==="check"){const r=await saveAnalysis(input,op);nav({name:"analysis",id:r.resultId});notify("Cek gizi tersimpan, tidak masuk jurnal.");}else{const r=await saveMeal(input,op);root({name:"meal",id:r.resultId});notify("Konsumsi tersimpan.");}}}/>;break;
    case "edit":body=meal?<FoodForm key={meal.id} initial={{...meal,category:meal.categoryMode==="auto"?"auto":meal.category}} mode="edit" onBack={back} onSave={async(input,op)=>{await saveMeal(input,op,{id:meal.id,revision:route.revision});root({name:"meal",id:meal.id});notify("Koreksi tersimpan.");}}/>:null;break;
    case "reviewVisual": {
      const owner=route.ownerType==="meal"?data.meals.find(m=>m.id===route.id):data.analyses.find(a=>a.id===route.id);
      if(!owner||owner.revision!==route.revision||("convertedMealId" in owner&&owner.convertedMealId)){body=<><PageTitle onBack={back}>Review foto</PageTitle><p className="card error">Catatan berubah; buka analisis kembali.</p></>;break;}
      const initial:MealInput="draft" in owner?owner.draft:{...owner,category:owner.categoryMode==="auto"?"auto":owner.category};
      body=<><div className="notice neutral">Draft review foto · porsi kosong sampai lu isi. Perubahan hanya tersimpan setelah konfirmasi.</div><FoodForm key={"visual-"+route.id} initial={{...initial,items:route.items}} mode={route.ownerType==="meal"?"edit":"check"} onBack={back} onSave={async(input,op)=>{if(route.ownerType==="meal")await saveMeal(input,op,{id:route.id,revision:route.revision});else await updateAnalysis(route.id,route.revision,input,op);root({name:route.ownerType,id:route.id});notify(route.ownerType==="meal"?"Koreksi tersimpan.":"Cek gizi diperbarui, tidak masuk jurnal.");}}/></>;break;
    }
    case "meal":body=meal?<><PageTitle onBack={back}>Detail konsumsi</PageTitle><section className="card detail-head"><div><span className="status">Tercatat</span><h2>{meal.name}</h2><p>{dateText(meal.date)} · {meal.time} · {categoryNames[meal.category]}</p></div><button className="icon-button" aria-label="Koreksi konsumsi" onClick={()=>nav({name:"edit",id:meal.id,revision:meal.revision})}><Pencil size={20}/></button></section><NutritionDetail meal={meal}/><AttachedPhotos ownerType="meal" ownerId={meal.id}/><button className="secondary" onClick={()=>nav({name:"companion",ownerType:"meal",ownerId:meal.id})}><AudioLines size={18}/> Analisis teks via laptop</button><button className="secondary" onClick={()=>nav({name:"companion",ownerType:"meal",ownerId:meal.id,kind:"recognize_food"})}><Camera size={18}/> Analisis foto via laptop</button><div className="two-actions"><button className="secondary" onClick={()=>nav({name:"edit",id:meal.id,revision:meal.revision})}>Koreksi</button><button className="danger-outline" onClick={async()=>{if(!confirm("Hapus konsumsi ini dari jurnal secara permanen?"))return;try{await deleteMeal(meal.id,meal.revision,newId());root({name:"day",date:meal.date});notify("Konsumsi dihapus.");}catch(e){notify(errorText(e));}}}><Trash2 size={17}/> Hapus</button></div></>:null;break;
    case "analysis":body=analysis?<><PageTitle onBack={back}>Hasil cek gizi</PageTitle><div className="notice neutral">Analisis · tidak masuk jurnal</div><section className="card detail-head"><div><h2>{analysis.draft.name}</h2><p>Hasil dari informasi yang lu masukkan.</p></div></section><NutritionDetail meal={analysis.draft}/><AttachedPhotos ownerType="analysis" ownerId={analysis.id}/>{!analysis.convertedMealId&&<button className="secondary" onClick={()=>nav({name:"editAnalysis",id:analysis.id,revision:analysis.revision})}><Pencil size={18}/> Koreksi cek gizi</button>}{!analysis.convertedMealId&&<button className="secondary" onClick={()=>nav({name:"companion",ownerType:"analysis",ownerId:analysis.id})}><AudioLines size={18}/> Analisis teks via laptop</button>}{!analysis.convertedMealId&&<button className="secondary" onClick={()=>nav({name:"companion",ownerType:"analysis",ownerId:analysis.id,kind:"recognize_food"})}><Camera size={18}/> Analisis foto via laptop</button>}{analysis.convertedMealId?<button className="secondary" onClick={()=>nav({name:"meal",id:analysis.convertedMealId!})}>Lihat konsumsi yang tercatat</button>:<button className="primary" onClick={()=>nav({name:"convert",id:analysis.id,revision:analysis.revision})}>Catat yang dimakan</button>}</>:null;break;
    case "editAnalysis":body=analysis&&!analysis.convertedMealId&&analysis.revision===route.revision?<FoodForm key={"check-edit-"+analysis.id} initial={analysis.draft} mode="check" onBack={back} onSave={async(input,op)=>{await updateAnalysis(analysis.id,route.revision,input,op);root({name:"analysis",id:analysis.id});notify("Cek gizi diperbarui, tidak masuk jurnal.");}}/>:<><PageTitle onBack={back}>Koreksi cek gizi</PageTitle><p className="error">Cek gizi berubah atau sudah dicatat.</p></>;break;
    case "convert":body=analysis?<FoodForm key={analysis.id} initial={{...analysis.draft,date:today,time:jakartaDateTime(new Date()).localTime}} mode="convert" onBack={back} onSave={async(input,op)=>{const r=await convertAnalysis(analysis.id,route.revision,input,op);root({name:"meal",id:r.resultId});notify("Konsumsi tercatat.");}}/>:null;break;
    case "water":case "editDrink":body=route.name==="water"||drink?<><DrinkForm tumbler={route.name==="water"?preference(data,"tumblerMl"):undefined} key={route.name+(drink?.id??"")} initial={drink??{date:route.name==="water"?route.date:today,time:jakartaDateTime(new Date()).localTime,name:"Air putih",kind:"water",volumeMl:""}} onBack={back} onSave={async(input,op)=>{await saveDrink(input,op,drink&&route.name==="editDrink"?{id:drink.id,revision:route.revision}:undefined);root({name:"day",date:input.date});notify("Minuman tersimpan.");}}/>{drink&&<button className="danger-outline" onClick={async()=>{if(!confirm("Hapus catatan minuman ini?"))return;try{await deleteDrink(drink.id,drink.revision,newId());root({name:"day",date:drink.date});notify("Minuman dihapus.");}catch(e){notify(errorText(e));}}}>Hapus minuman</button>}</>:null;break;
    case "target":{const t=targetForDate(data.targets,today);const initial:TargetInput={effectiveDate:today,values:t?.values??{},hydrationBasis:t?.hydrationBasis??"waterOnly"};body=<TargetForm initial={initial} onBack={back} onSave={async(input,op)=>{await saveTarget(input,op);root({name:"profile"});notify("Target disimpan sejak "+input.effectiveDate+".");}}/>;break;}
    case "profile":body=<><PageTitle onBack={back}>Profil</PageTitle>
      <section className="card form-card profile-card"><div className="profile-title"><span className="avatar">{shown?shown[0].toUpperCase():<UserRound size={22}/>}</span><div><strong>{shown||"Profil lu"}</strong><small>Perangkat ini</small></div></div>
      <label className="field"><span>Nama panggilan (opsional)</span><input key={name} defaultValue={name} placeholder={owner.name||"Nama lu"} maxLength={80} onBlur={e=>setSetting("displayName",e.target.value).catch(err=>notify(errorText(err)))}/></label>
      <label className="field"><span>Tema</span><select value={preference(data,"theme")||"system"} onChange={e=>setSetting("theme",e.target.value).catch(err=>notify(errorText(err)))}><option value="system">Sesuai perangkat</option><option value="light">Terang</option><option value="dark">Gelap</option></select></label></section>
      <section className="card action-list profile-menu">
      <button aria-label="Atur target nutrisi" onClick={()=>nav({name:"target"})}><Target size={21}/><span><strong>Target nutrisi</strong><small>{targetForDate(data.targets,today)?"Target tersimpan":"Belum diatur"}</small></span><ChevronRight size={18}/></button>
      <button onClick={()=>nav({name:"coachMemory"})}><AudioLines size={21}/><span><strong>Memori Coach Sein</strong><small>{preference(data,"tumblerMl")?preference(data,"tumblerMl")+" ml · ":""}{preference(data,"coachDetail")?"Dengan penjelasan":"Ringkas"}</small></span><ChevronRight size={18}/></button>
      <button onClick={()=>nav({name:"reminders"})}><Bell size={21}/><span><strong>Pengingat harian</strong><small>{scheduleParts(preference(data,"reminder")||"off|19:00|22:00|06:00").kind==="off"?"Nonaktif":"Aktif"}</small></span><ChevronRight size={18}/></button>
      <button onClick={()=>nav({name:"privacy"})}><ShieldCheck size={21}/><span><strong>Data dan privasi</strong><small>Database lokal</small></span><ChevronRight size={18}/></button>
      </section></>;break;
    case "coachMemory":body=<><PageTitle onBack={back}>Memori Coach Sein</PageTitle><CoachMemory data={data}/></>;break;
    case "reminders":body=<><PageTitle onBack={back}>Pengingat</PageTitle><ReminderSettings data={data}/></>;break;
    case "privacy":body=<><PageTitle onBack={back}>Data dan privasi</PageTitle><section className="card detail-nutrition"><h2>Data di perangkat ini</h2><p className="muted">Jurnal disimpan di browser lewat IndexedDB. Sapaan pribadi dari profil privat disimpan di perangkat agar bisa dipakai offline. Jangan hapus data situs tanpa cadangan.</p><div className="detail-line"><span>Konsumsi</span><strong>{data.meals.length}</strong></div><div className="detail-line"><span>Minuman</span><strong>{data.drinks.length}</strong></div><button className="detail-line button-line" onClick={()=>nav({name:"backup"})}><span>Cadangan terenkripsi<small>Ekspor / pulihkan</small></span><ChevronRight size={18}/></button><p className="muted">Gunakan kunci layar perangkat. Penyimpanan browser tidak otomatis terenkripsi oleh aplikasi.</p></section><StorageStatus/><section className="card action-list"><button onClick={()=>nav({name:"companion"})}><AudioLines/><span><strong>AI Companion</strong><small>Paket kerja terenkripsi untuk laptop</small></span><ChevronRight/></button></section></>;break;
    case "companion":body=<CompanionPage data={data} initial={route.ownerId&&route.ownerType?{ownerId:route.ownerId,ownerType:route.ownerType,kind:route.kind}:undefined} onBack={back} onOwner={(type,id)=>nav({name:type,id})} onReview={(j,ids)=>{if(j.kind!=="recognize_food"||j.state!=="proposed"||Date.parse(j.expiresAt)<=Date.now()||!ids.length||ids.some(id=>!j.result?.proposal.candidates.some(c=>c.foodRefId===id))){notify("Usulan sudah tidak aktif.");return;}try{nav({name:"reviewVisual",ownerType:j.ownerType,id:j.ownerId,revision:j.baseRevision,items:ids.map(id=>resolveCandidate(id,j.catalogVersion))});}catch(e){notify(errorText(e));}}}/>;break;
    case "backup":body=<BackupPage onBack={back} onRestored={()=>{root({name:"today"});notify("Jurnal dipulihkan.");}}/>;break;
    case "coach":body=<><div className="day-heading"><h1>Coach Sein</h1><button className="icon-button" aria-label="Memori Coach Sein" onClick={()=>nav({name:"coachMemory"})}><Settings2 size={21}/></button></div>
      <div className="coach-links"><button className="text-button" onClick={()=>nav({name:"log",date:today})}><NotebookPen size={16}/> Catat konsumsi</button><button className="text-button" onClick={()=>nav({name:"companion"})}><AudioLines size={16}/> AI Companion</button></div>
      <CoachChat key={JSON.stringify([today,preference(data,"tumblerMl")])} data={data} date={today}/></>;break;
    case "sugar":{const s=mealSummary(data.meals.filter(m=>m.date===route.date),"addedSugar"),limit=targetForDate(data.targets,route.date)?.values.addedSugar;body=<><PageTitle onBack={back}>Gula tambahan</PageTitle><section className="card detail-nutrition"><div className="energy-number">{metric(s)} <small>g</small></div><p>{status(s)} · batas {asNum(limit)} g</p>{limit!==undefined&&s.value!==null&&cmp(s.value,decimal(limit))>0&&<p>{s.estimated?"Estimasi tercatat melebihi":"Jumlah tercatat melebihi"} batas yang lu tetapkan. Lanjutkan pola makan biasa tanpa kompensasi.</p>}<p className="muted">Gula total pada label tidak otomatis disamakan dengan gula tambahan. Nilai yang tidak tersedia tetap tidak diketahui.</p></section></>;break;}
  }
  const full=["today","history","coach","profile"].includes(route.name);
  return <div className="shell"><header><Logo/><div className="header-actions">{!online&&<span title="Offline" className="offline"><WifiOff size={17}/></span>}</div></header><main key={route.name} data-motion={motion} className={route.name==="today"?"dashboard":route.name==="coach"?"coach-page":""}><Suspense fallback={<p role="status">Membuka halaman…</p>}>{body??<><PageTitle onBack={back}>Catatan tidak ditemukan</PageTitle><section className="card">Data mungkin sudah dihapus.</section></>}</Suspense></main>
    {full&&<nav data-tab={active} aria-label="Navigasi utama"><button aria-current={active==="today"?"page":undefined} onClick={()=>root({name:"today"})}><Home/><span>Hari Ini</span></button><button aria-current={active==="history"?"page":undefined} onClick={()=>root({name:"history"})}><History/><span>Riwayat</span></button><button className="add-nav" aria-label="Tambah" onClick={()=>nav({name:"add"})}><Plus size={30}/></button><button aria-label="Coach Sein" aria-current={active==="coach"?"page":undefined} onClick={()=>root({name:"coach"})}><MessageCircle/><span>Coach</span></button><button aria-label="Buka profil" aria-current={active==="profile"?"page":undefined} onClick={()=>active!=="profile"&&nav({name:"profile"})}><UserRound/><span>Profil</span></button></nav>}
    {toast&&<div className="toast" role="status">{toast}</div>}</div>;
}
const root=document.getElementById("root");if(!root)throw new Error("MISSING_ROOT");createRoot(root).render(<OwnerProvider><App/></OwnerProvider>);
if(import.meta.env.PROD&&"serviceWorker" in navigator)window.addEventListener("load",()=>{navigator.serviceWorker.register(import.meta.env.BASE_URL+"sw.js").catch(console.error);});
