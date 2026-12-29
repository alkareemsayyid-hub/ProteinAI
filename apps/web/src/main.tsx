import { createRoot } from "react-dom/client";
import { useState } from "react";
import { jakartaDateTime } from "../../../packages/domain/src/time.ts";
import "./tokens.css";
import "./shell.css";
type Tab="Hari Ini"|"Riwayat"|"Coach Sein"|"Profil";
const tabs:Tab[]=["Hari Ini","Riwayat","Coach Sein","Profil"];
function App(){
  const [tab,setTab]=useState<Tab>("Hari Ini");
  const {localDate}=jakartaDateTime(new Date());
  const day=new Intl.DateTimeFormat("id-ID",{dateStyle:"full",timeZone:"Asia/Jakarta"}).format(new Date());
  return <div className="shell">
    <header><div className="wordmark">Protein<span> AI</span></div><p className="date">{day}</p></header>
    <main>
      <div className="heading"><h1>{tab}</h1><span className="stage">Fondasi pengembangan</span></div>
      {tab==="Hari Ini"?<>
        <section className="card" aria-labelledby="summary"><p id="summary" className="eyebrow">Energi hari ini</p><strong className="total">— <small>kkal</small></strong><p>Belum ada catatan · target belum ditetapkan</p><div className="macros">{["Protein","Karbohidrat","Lemak"].map((n,i)=><div key={n}><span>{n}</span><strong>— g</strong><div className={"bar b"+i}/></div>)}</div></section>
        <section className="card"><h2>Gula tambahan</h2><strong>— g</strong><p>Belum ada catatan</p></section>
        <section className="card"><h2>Hidrasi</h2><strong>— ml</strong><p>Belum ada catatan</p></section>
        <section className="card"><h2>Jurnal hari ini</h2><p>Belum ada catatan untuk {localDate}. Pencatatan akan ditambahkan pada tahap berikutnya.</p></section>
      </>:<section className="card"><h2>{tab}</h2><p>Modul belum diimplementasikan pada fondasi ini.</p></section>}
    </main>
    <nav aria-label="Navigasi utama">{tabs.map(t=><button key={t} onClick={()=>setTab(t)} aria-current={tab===t?"page":undefined}>{t}</button>)}</nav>
  </div>;
}
const root=document.getElementById("root");
if(!root)throw new Error("MISSING_ROOT");
createRoot(root).render(<App/>);
