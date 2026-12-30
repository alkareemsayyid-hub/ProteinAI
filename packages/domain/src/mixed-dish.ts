import {catalogById,catalogItem} from "./catalog.ts";
import type {ItemInput} from "./journal.ts";

type Slot={key:string;name:string;candidateIds:readonly string[];hint?:string;hidden?:boolean;addedSugar?:boolean};
type Template={id:string;name:string;note:string;slots:readonly Slot[]};
const f=(...ids:string[])=>ids.map(id=>"fdc-"+id);
const oil:Slot={key:"oil",name:"Minyak ekstra di luar acuan",candidateIds:f("171015","171411"),hidden:true,hint:"Hanya minyak yang benar-benar termakan dan belum tercakup dalam acuan goreng/saus. Bukan seluruh minyak dari wajan."};
const sweetener:Slot={key:"sugar",name:"Gula pasir tambahan",candidateIds:f("169655"),hidden:true,addedSugar:true,hint:"Konfirmasi gula pasir yang ditambahkan terpisah, bukan gula alami atau gula yang sudah ada di saus/label."};
const sauce:Slot={key:"sauce",name:"Saus, kecap atau bumbu tambahan",candidateIds:[],hidden:true,hint:"Pakai label atau komposisi yang benar. Kecap asin bukan kecap manis; bila tidak diketahui, biarkan kosong."};
export const MIXED_DISHES:readonly Template[]=[
 {id:"ketoprak",name:"Ketoprak",note:"Periksa bahan satu per satu; lontong dan bumbu kacang belum punya acuan hidangan khusus dalam katalog.",slots:[
  {key:"ricecake",name:"Lontong / ketupat",candidateIds:[],hint:"Jangan langsung samakan dengan nasi putih matang; komposisi air dapat berbeda."},
  {key:"tofu",name:"Tahu",candidateIds:f("172451","172476")},
  {key:"noodle",name:"Bihun",candidateIds:f("168914","169742")},
  {key:"sprout",name:"Tauge",candidateIds:f("169137")},
  {key:"peanuts",name:"Bumbu kacang",candidateIds:[],hidden:true,hint:"Pilih label/resep bumbu, atau biarkan tidak diketahui. Kacang tanah murni bukan bumbu kacang utuh."},
  {key:"cracker",name:"Kerupuk / topping",candidateIds:[]},sauce,oil,sweetener]},
 {id:"garlic-chicken",name:"Nasi ayam bawang putih",note:"Periksa jenis potongan, kondisi masak, dan saus; belum ada acuan hidangan utuh yang tervalidasi.",slots:[
  {key:"rice",name:"Nasi",candidateIds:f("169757","169704")},
  {key:"chicken",name:"Ayam (bagian termakan)",candidateIds:f("171477","171478","171078","171476","172388","172389","173611")},
  {key:"garlic",name:"Bawang putih / bumbu",candidateIds:[],hidden:true},sauce,oil,sweetener]},
 {id:"warteg",name:"Nasi lauk warteg",note:"Pilih hanya lauk yang ada. Bagian tahu/ayam goreng dapat sudah mencakup minyak dalam acuan.",slots:[
  {key:"rice",name:"Nasi",candidateIds:f("169757","169704")},
  {key:"animal",name:"Lauk hewani",candidateIds:f("173424","173423","172185","171477","171478","171078","171476","172388","172389","173611","175177","171994","171971")},
  {key:"plant",name:"Tahu / tempe",candidateIds:f("172467","172451","172476","174272")},
  {key:"veg",name:"Sayur",candidateIds:f("168463","169976","170394","168409","170457")},sauce,oil,sweetener]},
 {id:"instant-noodle",name:"Mi instan dengan tambahan",note:"Gunakan label produk aktual, termasuk basis kering/disiapkan dan bumbu yang tercakup. Jangan mengganti mi instan dengan mi telur generik.",slots:[
  {key:"pack",name:"Mi instan dan bumbu sesuai label",candidateIds:[],hint:"Isi data label dan basisnya; bila bumbu tercakup, jangan hitung lagi."},
  {key:"egg",name:"Telur tambahan",candidateIds:f("173424","173423","172185")},
  {key:"veg",name:"Sayur tambahan",candidateIds:f("168463","169976","170394")},
  sauce,oil,sweetener]},
 {id:"ice-mix",name:"Es campur",note:"Bahan dan sirup setiap penjual berbeda. Es tersisa tidak otomatis berarti bahan lain tersisa dengan proporsi yang sama.",slots:[
  {key:"fruit",name:"Buah / isi (pisahkan setiap jenis)",candidateIds:f("167765","169926","169910","171705","173944","171688")},
  {key:"jelly",name:"Jeli / cincau / kolang-kaling",candidateIds:[]},
  {key:"milk",name:"Susu / santan",candidateIds:f("172217","170172"),hint:"Susu kental manis bukan susu sapi biasa. Gunakan label aktual bila ada."},
  {key:"syrup",name:"Sirup / susu manis tambahan",candidateIds:[],hidden:true,hint:"Gula dan energi bergantung label/resep. Jangan isi angka dari warna atau rasa manis."},sweetener]}
];
export type SlotDecision={key:string;status:"unknown"|"present"|"excluded";candidateId?:string};
// Explicitly confirmed pure granulated sugar ingredient, not a generic transfer
// from totalSugar from fruit, milk, syrup, or other packaged products.
export function addedGranulatedSugar(id:string):ItemInput{
 const food=catalogById("fdc-169655")!;
 if(!food||!("totalSugar" in food.values)||typeof food.values.totalSugar!=="string")throw Error("Acuan gula pasir tidak tersedia.");
 const item=catalogItem(food,id);
 return {...item,source:item.source+" · Pengguna mengonfirmasi gula pasir ditambahkan; gula total bahan ini menjadi gula tambahan resep.",values:{...item.values,addedSugar:food.values.totalSugar}};
}
export function buildMixedDraft(templateId:string,decisions:readonly SlotDecision[],makeId:()=>string):ItemInput[]{
 const template=MIXED_DISHES.find(t=>t.id===templateId);if(!template)throw Error("Menu tidak dikenal.");
 if(decisions.length!==template.slots.length||new Set(decisions.map(d=>d.key)).size!==decisions.length)throw Error("Periksa semua komponen menu.");
 const items:ItemInput[]=[];
 for(const slot of template.slots){
  const choice=decisions.find(d=>d.key===slot.key);if(!choice||!["unknown","present","excluded"].includes(choice.status))throw Error("Status komponen tidak valid.");
  if(choice.candidateId&&(choice.status!=="present"||!slot.candidateIds.includes(choice.candidateId)))throw Error("Referensi tidak sesuai komponen.");
  if(choice.status==="excluded")continue; // user explicitly says not present or covered elsewhere
  if(choice.status==="present"&&choice.candidateId){
   const food=catalogById(choice.candidateId);if(!food)throw Error("Referensi tidak tersedia.");
   items.push(slot.addedSugar&&food.id==="fdc-169655"?addedGranulatedSugar(makeId()):catalogItem(food,makeId()));
  }else{
   items.push({id:makeId(),name:slot.name,unit:"g",basisAmount:"100",amount:"",condition:choice.status==="unknown"?"Keberadaan / kondisi belum dikonfirmasi":"Komponen dikonfirmasi; kondisi perlu diisi",source:"Kerangka "+template.name+" · "+(choice.status==="unknown"?"Belum diketahui apakah terpisah atau tercakup; belum dihitung.":"Masukkan sumber dan porsi aktual."),evidence:"estimated",values:{}});
  }
 }
 if(!items.length)throw Error("Tidak ada komponen untuk dihitung. Pilih bahan yang ada atau belum diketahui.");
 return items;
}
