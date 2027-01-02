import {useCallback,useEffect,useRef,useState} from "react";
import {Volume2,Square} from "lucide-react";
import {localVoice,spoken} from "./speech.ts";

export function useCoachVoice(){
  const current=useRef<SpeechSynthesisUtterance|null>(null);
  const [playing,setPlaying]=useState<object|null>(null);
  const [warning,setWarning]=useState("");
  const stop=useCallback(()=>{
    const didSpeak=!!current.current;
    current.current=null;
    if(didSpeak)window.speechSynthesis.cancel();
    setPlaying(null);
    setWarning("");
  },[]);
  useEffect(()=>{
    const synth=window.speechSynthesis;
    const refresh=()=>{if(localVoice(synth.getVoices()))setWarning("");};
    // Enumerate voices as chat opens. Playback requires a separate user gesture.
    synth?.getVoices();
    synth?.addEventListener?.("voiceschanged",refresh);
    const hide=()=>{if(document.hidden)stop();};
    document.addEventListener("visibilitychange",hide);
    window.addEventListener("pagehide",stop);
    return ()=>{
      synth?.removeEventListener?.("voiceschanged",refresh);
      document.removeEventListener("visibilitychange",hide);
      window.removeEventListener("pagehide",stop);
      stop();
    };
  },[stop]);
  function toggle(id:object,text:string){
    stop();
    if(playing===id)return;
    const synth=window.speechSynthesis;
    if(!synth || !window.SpeechSynthesisUtterance){
      setWarning("Browser ini belum mendukung pembacaan suara. Lu tetap bisa baca jawabannya di chat.");
      return;
    }
    const voice=localVoice(synth.getVoices());
    if(!voice){
      setWarning("Suara Indonesia lokal belum terdeteksi. Cek paket suara Bahasa Indonesia di pengaturan perangkat, lalu coba lagi.");
      return;
    }
    const utterance=new SpeechSynthesisUtterance(spoken(text));
    utterance.voice=voice;
    utterance.lang=voice.lang;
    utterance.rate=1;
    utterance.pitch=.96;
    current.current=utterance;
    setPlaying(id);
    const finish=(failed:boolean)=>{
      if(current.current!==utterance)return;
      current.current=null;
      setPlaying(null);
      if(failed)setWarning("Suara belum bisa diputar. Coba lagi atau baca teksnya di sini.");
    };
    utterance.onend=()=>finish(false);
    utterance.onerror=()=>finish(true);
    try{synth.speak(utterance);}catch{finish(true);}
  }
  function control(id:object,text:string,what:string){
    const active=playing===id;
    const label=active?"Hentikan suara":"Dengarkan "+what;
    return <button type="button" className="listen" aria-label={label} title={label}
      data-playing={active} onClick={()=>toggle(id,text)}>
      {active?<Square size={15} fill="currentColor"/>:<Volume2 size={19}/>}
    </button>;
  }
  return {control,stop,warning};
}
