import { describe, expect, it } from "vitest";
import { gameView, newChatGame, transition } from "./chat-game";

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
