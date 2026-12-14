export type Round={title:string;seconds:number};
export type SessionPlan={title:string;rounds:readonly Round[];totalSeconds:number;config:{people:number}};
export type Session={plan:SessionPlan;phase:"consent"|"ready"|"playing"|"paused"|"complete"|"stopped";accepted:number;index:number;completed:number;skipped:number;remainingMs:number;deadline:number|null};
export type Action={type:"accept"|"decline"|"start"|"pause"|"resume"|"next"|"skip"|"stop";now:number};
export function createSession(plan:SessionPlan):Session {
 if(!Number.isInteger(plan.config.people)||plan.config.people<1||plan.config.people>12||plan.rounds.length<3||plan.rounds.length>5||plan.rounds.some(r=>!r.title.trim()||!Number.isFinite(r.seconds)||r.seconds<30||r.seconds>3600))throw Error("INVALID_PLAN");
 return {plan,phase:"consent",accepted:0,index:0,completed:0,skipped:0,remainingMs:plan.rounds[0]!.seconds*1000,deadline:null};}
export function remaining(s:Session,now:number):number {return Math.max(0,s.deadline===null?s.remainingMs:Math.min(s.remainingMs,s.deadline-now));}
export function transition(s:Session,a:Action):Session {
 if(!Number.isFinite(a.now)||s.phase==="complete"||s.phase==="stopped")return s;
 if(a.type==="stop"||(a.type==="decline"&&s.phase==="consent"))return {...s,phase:"stopped",deadline:null,remainingMs:0};
 if(s.phase==="consent"&&a.type==="accept"){const accepted=s.accepted+1;return {...s,accepted,phase:accepted===s.plan.config.people?"ready":"consent"};}
 if((s.phase==="ready"&&a.type==="start")||(s.phase==="paused"&&a.type==="resume"))return {...s,phase:"playing",deadline:a.now+s.remainingMs};
 if(s.phase==="playing"&&a.type==="pause")return {...s,phase:"paused",remainingMs:remaining(s,a.now),deadline:null};
 if((s.phase==="playing"||s.phase==="paused")&&(a.type==="next"||a.type==="skip")){
  const completed=s.completed+(a.type==="next"?1:0),skipped=s.skipped+(a.type==="skip"?1:0),index=s.index+1;
  if(index>=s.plan.rounds.length)return {...s,phase:"complete",completed,skipped,deadline:null,remainingMs:0};
  const remainingMs=s.plan.rounds[index]!.seconds*1000;
  return {...s,phase:"playing",index,completed,skipped,remainingMs,deadline:a.now+remainingMs};
 }
 return s;
}
export function clock(ms:number){const sec=Math.max(0,Math.ceil(ms/1000));return `${Math.floor(sec/60)}:${String(sec%60).padStart(2,"0")}`;}
