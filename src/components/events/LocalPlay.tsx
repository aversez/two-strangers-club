import { useEffect, useMemo, useState } from "react";
import { useI18n } from "@/i18n";
import { SCENARIO_LIBRARY, SITUATIONS, PACE, CATEGORY, prepareScenario, type Situation, type Pace } from "@/domain/scenario-library";
import { clock, createSession, remaining, transition, type Action, type Session } from "@/domain/local-play";

const choices = ["solo","first_date","couple","friends","party"] as const;
const copy = {
 en: { title:"Play together", intro:"Choose a story and play together on this device.", local:"Local session · no online players, recording or saved responses.", situation:"Situation", people:"Participants", pace:"Pace", rounds:"Rounds", story:"Scenario", estimate:"Estimated play time", review:"Review and continue", consent:"Participation is voluntary", agreement:"Pass the device to each participant. Everyone may skip, pause or stop. No private answers are collected. This is a local agreement, not verified account consent.", person:"Participant", agree:"I choose to participate", decline:"Decline / stop", ready:"Everyone is ready", start:"Start experience", pause:"Pause", resume:"Resume", next:"Next round", finish:"Finish", skip:"Skip round", stop:"Stop session", done:"Experience complete", stopped:"Session stopped", back:"Back to library", completed:"Completed rounds", skipped:"Skipped rounds", round:"Round", time:"Time remaining", expired:"Suggested time ended. Continue talking or move on when ready.", open:"Open local games", close:"Close local games" },
 de: { title:"Gemeinsam spielen", intro:"Wählt eine Geschichte und spielt gemeinsam auf diesem Gerät.", local:"Lokale Sitzung · keine Online-Spieler, Aufnahmen oder gespeicherten Antworten.", situation:"Situation", people:"Teilnehmende", pace:"Tempo", rounds:"Runden", story:"Szenario", estimate:"Geschätzte Spielzeit", review:"Prüfen und weiter", consent:"Teilnahme ist freiwillig", agreement:"Gebt das Gerät an jede Person weiter. Alle dürfen überspringen, pausieren oder aufhören. Private Antworten werden nicht erfasst. Dies ist eine lokale Zustimmung, keine verifizierte Kontozustimmung.", person:"Person", agree:"Ich möchte teilnehmen", decline:"Ablehnen / beenden", ready:"Alle sind bereit", start:"Erlebnis starten", pause:"Pause", resume:"Fortsetzen", next:"Nächste Runde", finish:"Abschließen", skip:"Runde überspringen", stop:"Sitzung beenden", done:"Erlebnis abgeschlossen", stopped:"Sitzung beendet", back:"Zurück zur Bibliothek", completed:"Abgeschlossene Runden", skipped:"Übersprungene Runden", round:"Runde", time:"Verbleibende Zeit", expired:"Empfohlene Zeit abgelaufen. Sprecht weiter oder geht zur nächsten Runde.", open:"Lokale Spiele öffnen", close:"Lokale Spiele schließen" },
 ro: { title:"Jucați împreună", intro:"Alegeți o poveste și jucați împreună pe acest dispozitiv.", local:"Sesiune locală · fără jucători online, înregistrări sau răspunsuri salvate.", situation:"Situație", people:"Participanți", pace:"Ritm", rounds:"Runde", story:"Scenariu", estimate:"Durată estimată", review:"Verifică și continuă", consent:"Participarea este voluntară", agreement:"Oferă dispozitivul fiecărui participant. Oricine poate sări o rundă, pune pauză sau opri jocul. Nu colectăm răspunsuri private. Acesta este un acord local, nu consimțământ verificat prin cont.", person:"Participant", agree:"Aleg să particip", decline:"Refuz / opresc", ready:"Toți sunt pregătiți", start:"Începe experiența", pause:"Pauză", resume:"Continuă", next:"Runda următoare", finish:"Încheie", skip:"Sari peste rundă", stop:"Oprește sesiunea", done:"Experiență finalizată", stopped:"Sesiune oprită", back:"Înapoi la bibliotecă", completed:"Runde finalizate", skipped:"Runde sărite", round:"Runda", time:"Timp rămas", expired:"Timpul recomandat s-a încheiat. Continuați conversația sau treceți mai departe când sunteți pregătiți.", open:"Deschide jocurile locale", close:"Închide jocurile locale" }
};
const range=(s:Situation):[number,number]=>s==="solo"?[1,1]:s==="first_date"||s==="couple"?[2,2]:[2,12];

export function LocalPlayEntry(){
 const {locale}=useI18n();const c=copy[locale];const [open,setOpen]=useState(false);
 return <section className="ts-panel mb-6" aria-label={c.title}>
  <p className="eyebrow">TWO STRANGERS ORIGINALS</p><h2 className="font-display text-3xl">{c.title}</h2><p className="text-sm text-muted-foreground">{c.intro}</p>
  <button type="button" className="ts-action ts-primary" aria-expanded={open} aria-controls="ts-local-play" onClick={()=>setOpen(v=>!v)}>{open?c.close:c.open}</button>
  {open&&<div id="ts-local-play"><LocalPlay/></div>}
 </section>;
}
function LocalPlay(){
 const {locale}=useI18n();const c=copy[locale];
 const [situation,setSituation]=useState<Situation>("first_date"),[people,setPeople]=useState(2),[pace,setPace]=useState<Pace>("balanced"),[count,setCount]=useState(5),[id,setId]=useState("first-impression"),[session,setSession]=useState<Session|null>(null),[now,setNow]=useState(Date.now);
 const [min,max]=range(situation);
 const options=SCENARIO_LIBRARY.filter(x=>x.situations.includes(situation)&&!(x.category==="romance"&&people!==2));
 const selected=options.find(x=>x.id===id)??options[0]!;
 const plan=useMemo(()=>{const rounds=prepareScenario(selected.id,situation,people,pace,locale,count);return {title:selected.name[locale],rounds,totalSeconds:rounds.reduce((n,r)=>n+r.seconds,0),config:{people}};},[selected,situation,people,pace,locale,count]);
 function act(type:Action["type"]){const time=Date.now();setNow(time);setSession(s=>s?transition(s,{type,now:time}):null);}
 useEffect(()=>{const handler=()=>{if(document.hidden)setSession(s=>s?transition(s,{type:"pause",now:Date.now()}):null);};document.addEventListener("visibilitychange",handler);return()=>document.removeEventListener("visibilitychange",handler);},[]);
 useEffect(()=>{if(session?.phase!=="playing")return;const timer=window.setInterval(()=>setNow(Date.now()),250);return()=>window.clearInterval(timer);},[session?.phase]);
 const action=(label:string,click:()=>void,primary=false)=><button type="button" className={"ts-action "+(primary?"ts-primary":"")} onClick={click}>{label}</button>;
 return <div className="ts-play-stack">
 <p className="text-xs text-muted-foreground">{c.local}</p>
 {!session?<><div className="ts-form-grid">
 <label>{c.situation}<select value={situation} onChange={e=>{const s=e.target.value as Situation;setSituation(s);setPeople(range(s)[0]);}}>{choices.map(s=><option key={s} value={s}>{SITUATIONS[s][locale]}</option>)}</select></label>
 <label>{c.people}<select value={people} onChange={e=>setPeople(Number(e.target.value))}>{Array.from({length:max-min+1},(_,i)=>min+i).map(n=><option key={n}>{n}</option>)}</select></label>
 <label>{c.pace}<select value={pace} onChange={e=>setPace(e.target.value as Pace)}>{Object.entries(PACE).map(([v,n])=><option key={v} value={v}>{n[locale]}</option>)}</select></label>
 <label>{c.rounds}<select value={count} onChange={e=>setCount(Number(e.target.value))}>{[3,4,5].map(n=><option key={n}>{n}</option>)}</select></label>
 </div><fieldset className="ts-play-stack"><legend className="font-semibold">{c.story}</legend>{options.map(x=><label key={x.id} className="ts-choice"><input type="radio" name="ts-local-scenario" checked={selected.id===x.id} onChange={()=>setId(x.id)}/><span><strong>{x.name[locale]}</strong><span className="block text-sm text-muted-foreground">{CATEGORY[x.category][locale]} · {x.description[locale]}</span></span></label>)}</fieldset>
 <div className="ts-panel"><h3 className="font-display text-2xl">{plan.title}</h3><p className="text-champagne">{c.estimate}: {clock(plan.totalSeconds*1000)}</p><ol className="space-y-2">{plan.rounds.map((r,i)=><li key={i} className="border-t pt-2">{i+1}. {r.title} · {clock(r.seconds*1000)}</li>)}</ol>{action(c.review,()=>setSession(createSession(plan)),true)}</div>
 </>:session.phase==="consent"?<div className="ts-panel"><h3>{c.consent}</h3><p>{c.agreement}</p><progress max={session.plan.config.people} value={session.accepted} aria-label={c.consent}/><p>{c.person} {session.accepted+1} / {session.plan.config.people}</p>{action(c.agree,()=>act("accept"),true)}{action(c.decline,()=>act("decline"))}</div>
 :session.phase==="ready"?<div className="ts-panel"><h3>{c.ready}</h3>{action(c.start,()=>act("start"),true)}{action(c.stop,()=>act("stop"))}</div>
 :session.phase==="complete"||session.phase==="stopped"?<div className="ts-panel"><h3>{session.phase==="complete"?c.done:c.stopped}</h3><p>{c.completed}: {session.completed}</p><p>{c.skipped}: {session.skipped}</p>{action(c.back,()=>setSession(null),true)}</div>
 :<div className="ts-panel"><p className="eyebrow">{c.round} {session.index+1} / {session.plan.rounds.length}</p><h3 className="font-display text-3xl">{session.plan.rounds[session.index]!.title}</h3><p className="text-sm text-muted-foreground">{c.time}</p><output className="ts-clock" aria-live="off">{clock(remaining(session,now))}</output><progress max={session.plan.rounds[session.index]!.seconds*1000} value={remaining(session,now)} aria-label={c.time}/>{remaining(session,now)===0&&<p>{c.expired}</p>}{action(session.index+1===session.plan.rounds.length?c.finish:c.next,()=>act("next"),true)}{action(session.phase==="paused"?c.resume:c.pause,()=>act(session.phase==="paused"?"resume":"pause"))}{action(c.skip,()=>act("skip"))}{action(c.stop,()=>act("stop"))}</div>}
 </div>;
}
