import { describe,expect,it } from "vitest";
import { SCENARIO_LIBRARY,prepareScenario,situationsFor,type GameLocale } from "./scenario-library";
describe("curated scenario library",()=>{
  it("has eight translated original scenarios with a beginning and finale",()=>{
    expect(SCENARIO_LIBRARY).toHaveLength(8);
    expect(new Set(SCENARIO_LIBRARY.map(x=>x.id)).size).toBe(8);
    for(const s of SCENARIO_LIBRARY) for(const locale of ["en","de","ro"] as GameLocale[]){
      expect(s.name[locale]).not.toBe("");
      expect(s.rounds).toHaveLength(5);
      expect(s.rounds.every(r=>r.text[locale].length>0 && r.text[locale].length<=100)).toBe(true);
    }
  });
  it("adapts time to people and pace with a predictable minimum",()=>{
    const sum=(rounds:ReturnType<typeof prepareScenario>)=>rounds.reduce((a,b)=>a+b.seconds,0);
    const two=prepareScenario("first-impression","chat",2,"balanced","ro");
    const eight=prepareScenario("first-impression","chat",8,"balanced","ro");
    expect(sum(eight)).toBeGreaterThan(sum(two));
    expect(sum(prepareScenario("first-impression","chat",2,"quick","ro"))).toBeLessThan(sum(two));
    expect(sum(prepareScenario("first-impression","chat",2,"relaxed","ro"))).toBeGreaterThan(sum(two));
    expect(two.every(r=>r.seconds>=30 && r.seconds%15===0)).toBe(true);
  });
  it("keeps the finale in shortened sessions and rejects mismatched situations",()=>{
    const all=prepareScenario("values-connection","first_date",2,"balanced","en");
    const shorter=prepareScenario("values-connection","first_date",2,"balanced","en",3);
    expect(shorter).toHaveLength(3);
    expect(shorter[2]).toEqual(all[4]);
    expect(()=>prepareScenario("values-connection","party",6,"balanced","en")).toThrow();
    expect(()=>prepareScenario("personal-compass","solo",2,"balanced","en")).toThrow();
    expect(()=>prepareScenario("first-impression","chat",33,"balanced","en")).toThrow();
    expect(situationsFor("solo")).toEqual(["solo"]);
  });
});