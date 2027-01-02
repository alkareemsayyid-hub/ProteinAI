import {useEffect} from "react";

const tabs = ["today","history","add","coach","profile"];
export function transition(from:string,to:string,back=false) {
  if (from === to) return "still";
  const a=tabs.indexOf(from), b=tabs.indexOf(to);
  if (to === "add") return "up";
  if (a>=0 && b>=0 && from!=="add") return a<b?"next":"previous";
  return back ? "previous" : "next";
}

// The splash is in the initial document, so parsing the application and opening
// IndexedDB happen in parallel with the reveal. Never hold a failure behind it.
export function useOpening(ready:boolean,failed:boolean) {
  useEffect(()=>{
    const splash=document.getElementById("opening");
    if(!splash || !(ready||failed))return;
    if(failed || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      splash.remove();
      return;
    }
    const reveal=splash.querySelector("i")?.getAnimations?.()[0];
    const elapsed=typeof reveal?.currentTime==="number" ? reveal.currentTime : performance.now();
    let removeTimer=0;
    function finish(){
      splash?.classList.add("done");
      removeTimer=window.setTimeout(()=>splash?.remove(),200);
    }
    const timer=window.setTimeout(finish,Math.max(0,1030-elapsed));
    const skip=()=>splash.remove();
    document.addEventListener("keydown",skip,{once:true});
    splash.addEventListener("pointerdown",skip,{once:true});
    return ()=>{
      clearTimeout(timer); clearTimeout(removeTimer);
      document.removeEventListener("keydown",skip);
      splash.removeEventListener("pointerdown",skip);
    };
  },[ready,failed]);
}
