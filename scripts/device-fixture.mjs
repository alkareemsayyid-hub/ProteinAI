// Creates synthetic data in an ephemeral in-memory DB. Never opens a browser profile.
import "fake-indexeddb/auto";
import {writeFileSync} from "node:fs";
import {randomUUID} from "node:crypto";
import {ProteinDB,saveMeal,exportJournal,restoreJournal,readAll} from "../apps/web/src/infra/db.ts";
import {encryptBackup,decryptBackup} from "../apps/web/src/infra/backup.ts";
import {jakartaDateTime} from "../packages/domain/src/time.ts";
const db=new ProteinDB("qa-"+randomUUID());
const date=jakartaDateTime(new Date()).localDate;
try{
  await saveMeal({name:"QA sintetis",date,time:"09:00",category:"auto",note:"",drink:null,
    items:[{id:"item",name:"QA",unit:"serving",basisAmount:"1",amount:"1",source:"QA",condition:"QA",evidence:"label",values:{energy:"100",protein:"8"}}]},"qa",undefined,db);
  const data=await exportJournal(db);
  const seed=data.meals[0];
  data.meals=Array.from({length:1000},(_,i)=>({...seed,id:randomUUID(),
    date:new Date(Date.parse(date)-Math.ceil(i/4)*86400000).toISOString().slice(0,10)}));
  const pass=randomUUID();
  const file=await encryptBackup(data,pass);
  await restoreJournal(await decryptBackup(file,pass),db);
  if((await readAll(db)).meals.length!==1000)throw Error("Fixture restore failed");
  const path="qa-"+randomUUID()+".proteinbackup";
  writeFileSync(path,file,{flag:"wx"});
  console.log("Synthetic fixture",path,"WIB",date,"test-only password",pass);
}finally{await db.delete();}
