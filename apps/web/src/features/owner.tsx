import {createContext,useContext,useEffect,useState,type ReactNode} from "react";
import {namesFor,parseIdentity,type Identity} from "./identity.ts";

const localKey="protein-coach-personal-v1";
const ownerContext=createContext<Identity|null>(null);
function cached():Identity|null{
  try{return parseIdentity(JSON.parse(localStorage.getItem(localKey)??"null"));}catch{return null;}
}
export function useNames(custom:string){
  return namesFor(useContext(ownerContext),custom);
}
export function OwnerProvider({children}:{children:ReactNode}){
  const [profile,setProfile]=useState(cached);
  useEffect(()=>{
    let controller:AbortController|undefined;
    function update(value:Identity|null){
      setProfile(value);
      try{
        if(value)localStorage.setItem(localKey,JSON.stringify(value));
        else localStorage.removeItem(localKey);
      }catch{ /* Ephemeral browsing without device storage. */ }
    }
    async function refresh(){
      if(!navigator.onLine)return;
      controller?.abort();
      const current=new AbortController();
      controller=current;
      try{
        const result=await fetch(import.meta.env.BASE_URL+"coach-profile.json",{
          credentials:"same-origin",cache:"no-store",redirect:"error",signal:current.signal
        });
        if([401,403,404].includes(result.status)){if(!current.signal.aborted)update(null);return;}
        if(!result.ok || !result.headers.get("content-type")?.includes("application/json"))return;
        const local=parseIdentity(await result.json());
        if(!current.signal.aborted)update(local);
      }catch{ /* A network outage must not hold up the journal. */ }
    }
    void refresh();
    window.addEventListener("online",refresh);
    return ()=>{controller?.abort();window.removeEventListener("online",refresh);};
  },[]);
  return <ownerContext.Provider value={profile}>{children}</ownerContext.Provider>;
}
