import { describe, expect, it } from "vitest";
import { gameView, newChatGame, transition, roundRemaining } from "./chat-game";

const a = "10000000-0000-4000-8000-000000000001";
const b = "10000000-0000-4000-8000-000000000002";
const c = "10000000-0000-4000-8000-000000000003";
const id = "20000000-0000-4000-8000-000000000001";
const conversation = "30000000-0000-4000-8000-000000000001";
const target = {id,conversation};
const create = () => newChatGame(id,a,[a,b,c],["Favorite holiday?","Favorite movie?"],0);
const started = () => transition(transition(create(),b,{...target,type:"accept"},1),c,{...target,type:"accept"},2);

describe("shared chat games", () => {
  it("requires every participant to join before the first round", () => {
    const game = transition(create(),b,{...target,type:"accept"},1);
    expect(game.status).toBe("invited");
    expect(() => transition(game,a,{...target,type:"answer",round:0,text:"Berlin",skipped:false},2)).toThrow();
    expect(started().status).toBe("playing");
  });
  it("keeps answers private until the last participant answers or skips", () => {
    const first = transition(started(),a,{...target,type:"answer",round:0,text:"Berlin",skipped:false},3);
    expect(gameView(first,b).rounds[0]?.[0]?.text).toBe("");
    expect(gameView(first,a).rounds[0]?.[0]?.text).toBe("Berlin");
    expect(() => transition(first,a,{...target,type:"answer",round:0,text:"Paris",skipped:false},4)).toThrow();
    const second = transition(first,b,{...target,type:"answer",round:0,text:"Rome",skipped:false},4);
    expect(second.index).toBe(0);
    const third = transition(second,c,{...target,type:"answer",round:0,text:"",skipped:true},5);
    expect(third.index).toBe(1);
    expect(gameView(third,b).rounds[0]?.[0]?.text).toBe("Berlin");
    expect(gameView(third,b).rounds[0]?.[2]?.skipped).toBe(true);
    expect(() => transition(third,c,{...target,type:"answer",round:0,text:"old",skipped:false},6)).toThrow();
  });
  it("lets a participant pause or stop for everyone, without forcing a response", () => {
    const paused = transition(started(),b,{...target,type:"pause"},3);
    expect(paused.status).toBe("paused");
    expect(() => transition(paused,a,{...target,type:"answer",round:0,text:"Berlin",skipped:false},4)).toThrow();
    const stopped = transition(paused,c,{...target,type:"stop"},4);
    expect(stopped.status).toBe("stopped");
    expect(() => transition(stopped,a,{...target,type:"resume"},5)).toThrow();
  });
  it("rejects outsiders and expired invitations", () => {
    expect(() => transition(create(),id,{...target,type:"accept"},1)).toThrow();
    expect(() => transition(create(),b,{...target,type:"accept"},86400000)).toThrow();
  });
});

it("requires unanimous resume approval after a pause and preserves advisory durations",()=>{
  const game=newChatGame(id,a,[a,b,c],["Question one","Question two"],0,[90,120]);
  expect(game.suggestedSeconds).toEqual([90,120]);
  expect(()=>newChatGame(id,a,[a,b,c],["Question one"],0,[90,120])).toThrow();
  const paused=transition(started(),b,{...target,type:"pause"},3);
  const first=transition(paused,a,{...target,type:"resume"},4);
  expect(first.status).toBe("paused");
  const second=transition(first,b,{...target,type:"resume"},5);
  expect(second.status).toBe("paused");
  expect(transition(second,c,{...target,type:"resume"},6).status).toBe("playing");
});

it("synchronizes advisory round deadlines, freezes on pause and advances only on unanimous answers",()=>{
 let g=newChatGame(id,a,[a,b,c],["One","Two"],0,[90,120]);
 g=transition(g,b,{...target,type:"accept"},1000);
 g=transition(g,c,{...target,type:"accept"},2000);
 expect(g.deadline).toBe(92000);
 expect(roundRemaining(g,12000)).toBe(80000);
 g=transition(g,a,{...target,type:"pause"},12000);
 expect(roundRemaining(g,200000)).toBe(80000);
 for(const p of [a,b,c])g=transition(g,p,{...target,type:"resume"},210000);
 expect(g.deadline).toBe(290000);
 expect(roundRemaining(g,300000)).toBe(0);
 expect(g.index).toBe(0);
 for(const p of [a,b,c])g=transition(g,p,{...target,type:"answer",round:0,text:"",skipped:true},300000);
 expect(g.index).toBe(1);expect(g.deadline).toBe(420000);
});

it("allows withdrawal of resume consent without resetting the paused timer",()=>{
 let g=transition(started(),a,{...target,type:"pause"},3);
 g=transition(g,a,{...target,type:"resume"},4);
 g=transition(g,a,{...target,type:"pause"},5);
 expect(g.resumeReady).toEqual([]);
 g=transition(g,b,{...target,type:"resume"},6);
 g=transition(g,c,{...target,type:"resume"},7);
 expect(g.status).toBe("paused");
 expect(transition(g,a,{...target,type:"resume"},8).status).toBe("playing");
});
it("never returns a game view to an outsider",()=>{
 expect(()=>gameView(started(),id)).toThrow("FORBIDDEN");
});
