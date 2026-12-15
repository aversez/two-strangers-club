import {describe,it,expect} from "vitest";
import {rankExperiences,GUIDE,GOALS} from "./experience-guide";
const items=[{id:"a",category:"romance",seconds:1200},{id:"b",category:"conversation",seconds:300},{id:"c",category:"mystery",seconds:250}];
describe("explainable experience guide",()=>{it("prioritizes feasible time without hiding choices",()=>{const r=rankExperiences(items,"romance",5);expect(r[0]?.id).toBe("b");expect(r).toHaveLength(3);expect(items[0]?.id).toBe("a");});it("uses selected intention and optional time",()=>expect(rankExperiences(items,"mystery",0)[0]?.id).toBe("c"));it("localizes every choice",()=>{for(const lang of ["en","de","ro"] as const)for(const goal of GOALS)expect(GUIDE[lang][goal]).toBeTruthy();});});
