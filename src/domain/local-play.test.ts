import { describe, expect, it } from "vitest";
import { createSession, remaining, transition, type Action, type Session } from "./local-play";
const plan={title:"Test",config:{people:2},totalSeconds:180,rounds:[{title:"One",seconds:60},{title:"Two",seconds:60},{title:"Three",seconds:60}]};
const act=(s:Session,type:Action["type"],now=1000)=>transition(s,{type,now});
const ready=()=>act(act(createSession(plan),"accept"),"accept");
describe("local play",()=>{
 it("requires all local participants before start",()=>{const s=createSession(plan);expect(act(s,"start")).toBe(s);const next=act(s,"accept");expect(next.phase).toBe("consent");expect(act(next,"start")).toBe(next);expect(act(ready(),"start").phase).toBe("playing");});
 it("decline ends the session",()=>{const s=act(createSession(plan),"decline");expect(s.phase).toBe("stopped");expect(act(s,"accept")).toBe(s);});
 it("uses a deadline, preserves time on pause, never auto advances",()=>{let s=act(ready(),"start");expect(remaining(s,11000)).toBe(50000);s=act(s,"pause",11000);expect(remaining(s,900000)).toBe(50000);s=act(s,"resume",900000);expect(remaining(s,999999)).toBe(0);expect(s.index).toBe(0);});
 it("counts completed and skipped rounds independently",()=>{let s=act(ready(),"start");s=act(s,"skip");s=act(s,"next");s=act(s,"next");expect(s.phase).toBe("complete");expect(s.completed).toBe(2);expect(s.skipped).toBe(1);expect(act(s,"start")).toBe(s);});
 it("stop is terminal, even while paused",()=>{const s=act(act(act(ready(),"start"),"pause"),"stop");expect(s.phase).toBe("stopped");expect(act(s,"resume")).toBe(s);});
 it("rejects malformed or oversized local plans",()=>{expect(()=>createSession({...plan,rounds:[]})).toThrow();expect(()=>createSession({...plan,config:{people:13}})).toThrow();});
});
