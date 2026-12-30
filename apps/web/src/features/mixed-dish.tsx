import {useRef,useState,type ReactNode} from "react";
import {MIXED_DISHES,buildMixedDraft,type SlotDecision} from "../../../../packages/domain/src/mixed-dish.ts";
import {catalogById} from "../../../../packages/domain/src/catalog.ts";
import {batchPortion,rangePortion,weighedPortion,type PortionSource} from "../../../../packages/domain/src/portions.ts";
import type {ItemInput} from "../../../../packages/domain/src/journal.ts";

const err=(e:unknown)=>e instanceof Error?e.message:"Periksa masukan.";
function Field({label,children}:{label:string;children:ReactNode}){return <label className="field"><span>{label}</span>{children}</label>;}
export function MixedDishHelper({hasExisting,apply,noteLength}:{hasExisting:boolean;apply:(name:string,items:ItemInput[],assumption:string)=>void;noteLength:number}){
 const panel=useRef<HTMLDetailsElement>(null);
 const [id,setId]=useState(""),[decisions,setDecisions]=useState<SlotDecision[]>([]),[replace,setReplace]=useState(false),[error,setError]=useState("");
 const template=MIXED_DISHES.find(x=>x.id===id);
 const choose=(next:string)=>{setId(next);setDecisions(MIXED_DISHES.find(x=>x.id===next)?.slots.map(x=>({key:x.key,status:"unknown"}))??[]);setReplace(false);setError("");};
 const update=(key:string,patch:Partial<SlotDecision>)=>setDecisions(old=>old.map(x=>x.key===key?{...x,...patch}:x));
 return <details ref={panel} className="card form-card mix-helper"><summary>Pilih kerangka menu campuran</summary>
 <p className="muted">Saran daftar bahan, bukan hasil analisis foto atau resep standar. Lu bisa mengubah semua bahan serta porsi. Komponen yang belum jelas tetap belum diketahui.</p>
 <Field label="Menu campuran"><select value={id} onChange={e=>choose(e.target.value)}><option value="">Pilih menu</option>{MIXED_DISHES.map(t=><option value={t.id} key={t.id}>{t.name}</option>)}</select></Field>
 {template&&<><p>{template.note}</p><div className="mix-slots">{template.slots.map(slot=>{
  const decision=decisions.find(x=>x.key===slot.key)!;
  return <div className="mix-slot" key={slot.key}><Field label={slot.name}><select value={decision.status} onChange={e=>update(slot.key,{status:e.target.value as SlotDecision["status"],candidateId:undefined})}><option value="unknown">Belum diketahui</option><option value="present">Ada, dihitung terpisah</option><option value="excluded">Tidak ada / sudah tercakup</option></select></Field>
  {slot.hint&&<p className="muted">{slot.hint}</p>}
  {decision.status==="present"&&slot.candidateIds.length>0&&<Field label={"Referensi "+slot.name}><select value={decision.candidateId??""} onChange={e=>update(slot.key,{candidateId:e.target.value||undefined})}><option value="">Input sumber sendiri / belum cocok</option>{slot.candidateIds.map(id=>{const f=catalogById(id)!;return <option value={id} key={id}>{f.name} — {f.condition}</option>;})}</select></Field>}
  {decision.status==="present"&&decision.candidateId&&<p className="muted">{catalogById(decision.candidateId)?.condition}</p>}
  {decision.status==="present"&&!slot.candidateIds.length&&<p className="muted">Isi sumber/label/resep manual; tidak ada padanan otomatis.</p>}</div>;
 })}</div>{hasExisting&&<label className="check-line"><input type="checkbox" checked={replace} onChange={e=>setReplace(e.target.checked)}/> Ganti daftar komponen draft saat ini (belum menyimpan).</label>}
 <button className="secondary" type="button" disabled={hasExisting&&!replace} onClick={()=>{try{const omitted=template.slots.filter(s=>decisions.find(d=>d.key===s.key)?.status==="excluded").map(s=>s.name);const note="Kerangka saat menyusun draft: "+template.name+(omitted.length?" · Tidak ada / sudah tercakup menurut lu: "+omitted.join(", "):".");if(noteLength+(noteLength?1:0)+note.length>1000)throw Error("Catatan sudah panjang; ringkas catatan sebelum memakai kerangka.");apply(template.name,buildMixedDraft(template.id,decisions,()=>crypto.randomUUID()),note);choose("");if(panel.current)panel.current.open=false;}catch(e){setError(err(e));}}}>Gunakan draft menu</button></>}
 {error&&<p role="alert" className="error">{error}</p>}
 </details>;
}
export function WeighedHelper({apply}:{apply:(amount:string,source:PortionSource)=>void}){
 const [served,setServed]=useState(""),[inedible,setInedible]=useState(""),[leftover,setLeftover]=useState(""),[error,setError]=useState("");
 return <details><summary>Hitung berat termakan dari timbangan / sisa</summary><p className="muted">Satu komponen, kondisi sama dengan acuan, tanpa wadah. Bagian tak termakan (tulang, kulit, cangkang) dihitung sekali; sisa berikutnya hanya bagian yang dapat dimakan. Isi 0 jika memang tidak ada. Jangan kurangi sisa/tulang dari berat yang sudah bersih.</p>
 <Field label="Berat awal termasuk bagian tak termakan (g)"><input inputMode="decimal" value={served} onChange={e=>setServed(e.target.value)} placeholder="Belum tahu"/></Field>
 <div className="field-grid"><Field label="Bagian tak termakan (g)"><input inputMode="decimal" value={inedible} onChange={e=>setInedible(e.target.value)} placeholder="0 jika tidak ada"/></Field><Field label="Berat sisa yang masih bisa dimakan — gram"><input inputMode="decimal" value={leftover} onChange={e=>setLeftover(e.target.value)} placeholder="0 jika tidak ada"/></Field></div>
 <button type="button" className="secondary" disabled={!served||!inedible||!leftover} onClick={()=>{try{const p=weighedPortion(served,inedible,leftover);apply(p.amount,p.source);setError("");}catch(e){setError(err(e));}}}>Gunakan berat termakan</button>{error&&<p className="error" role="alert">{error}</p>}</details>;
}
export function RangeHelper({apply}:{apply:(amount:string,source:PortionSource)=>void}){
 const [low,setLow]=useState(""),[chosen,setChosen]=useState(""),[high,setHigh]=useState(""),[reason,setReason]=useState(""),[error,setError]=useState("");
 return <details><summary>Catat rentang perkiraan porsi</summary><p className="muted">Jika ada dasar untuk perkiraan, isi tiga jumlah. Pilihan tengah adalah jumlah yang lu pilih untuk jurnal (bukan otomatis rata-rata). Rentang hanya skenario porsi, bukan jaminan akurasi.</p>
 <div className="field-grid"><Field label="Skenario porsi rendah (g)"><input inputMode="decimal" value={low} onChange={e=>setLow(e.target.value)}/></Field><Field label="Skenario porsi tinggi (g)"><input inputMode="decimal" value={high} onChange={e=>setHigh(e.target.value)}/></Field></div>
 <Field label="Perkiraan yang dipakai (g)"><input inputMode="decimal" value={chosen} onChange={e=>setChosen(e.target.value)}/></Field>
 <Field label="Dasar rentang porsi"><textarea rows={2} maxLength={180} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Contoh: ukuran pembanding yang telah ditimbang"/></Field>
 <button type="button" className="secondary" disabled={!low||!chosen||!high||!reason.trim()} onClick={()=>{try{const p=rangePortion(low,chosen,high,reason);apply(p.amount,p.source);setError("");}catch(e){setError(err(e));}}}>Gunakan rentang porsi</button>{error&&<p className="error" role="alert">{error}</p>}</details>;
}
export function BatchHelper({items,apply}:{items:ItemInput[];apply:(patches:Map<string,{amount:string;portionSource:PortionSource}>)=>void}){
 const [yieldGrams,setYield]=useState(""),[eaten,setEaten]=useState(""),[weights,setWeights]=useState<Record<string,string>>({}),[confirmed,setConfirmed]=useState(false),[error,setError]=useState("");
 const eligible=items.filter(i=>i.unit==="g"&&i.name.trim());
 if(!eligible.length)return null;
 return <details className="card form-card mix-helper"><summary>Hitung bagian resep matang yang dimakan</summary><p className="muted">Untuk resep terukur yang benar-benar merata. Masukkan berat bahan seluruh resep menurut kondisi dan basis sumbernya, hasil matang yang dapat dimakan, serta jumlah matang yang lu makan. Tidak perlu membagi topping/lauk terpisah; hitung secara sendiri. Perubahan nutrisi saat masak belum diperhitungkan.</p>
 <div className="field-grid"><Field label="Berat hasil matang resep (g)"><input inputMode="decimal" value={yieldGrams} onChange={e=>setYield(e.target.value)}/></Field><Field label="Berat porsi matang termakan (g)"><input inputMode="decimal" value={eaten} onChange={e=>setEaten(e.target.value)}/></Field></div>
 {eligible.map((i,n)=><Field key={i.id} label={"Berat bahan seluruh resep "+(n+1)+" — "+i.name+" (g)"}><input inputMode="decimal" value={weights[i.id]??""} onChange={e=>setWeights(w=>({...w,[i.id]:e.target.value}))} placeholder="Kosong jika dihitung terpisah / belum tahu"/></Field>)}
 <label className="check-line"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Bahan yang diisi benar-benar terdistribusi merata; angka adalah berat satu adonan/masakan, bukan berat porsi.</label>
 <button type="button" className="secondary" disabled={!confirmed||!yieldGrams||!eaten||!eligible.some(i=>!!weights[i.id])} onClick={()=>{try{const patches=new Map<string,{amount:string;portionSource:PortionSource}>();for(const i of eligible){if(!weights[i.id])continue;const p=batchPortion(weights[i.id],yieldGrams,eaten);patches.set(i.id,{amount:p.amount,portionSource:p.source});}apply(patches);setError("");setConfirmed(false);setWeights({});}catch(e){setError(err(e));}}}>Terapkan pembagian resep ke bahan yang diisi</button>{error&&<p role="alert" className="error">{error}</p>}
 </details>;
}
