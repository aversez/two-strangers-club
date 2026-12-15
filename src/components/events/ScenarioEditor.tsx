import { useState } from "react";
import { Gamepad2, Clock3 } from "lucide-react";
import { useI18n } from "@/i18n";
import { Button } from "@/components/ui/button";
import { displayTime, type Mode } from "@/domain/brief";
import { CATEGORY, PACE, SCENARIO_LIBRARY, SITUATIONS, prepareScenario, situationsFor, type Pace, type Situation, type PreparedRound } from "@/domain/scenario-library";

export function ScenarioEditor({ mode, people, count, apply, chat = false }: {
  mode: Mode; people: number; count: number; apply: (rounds: PreparedRound[]) => void; chat?: boolean;
}) {
  const { t, locale } = useI18n();
  const options = chat ? ["chat"] as Situation[] : situationsFor(mode);
  const [selectedSituation, setSituation] = useState<Situation>(options[0]!);
  const situation = options.includes(selectedSituation) ? selectedSituation : options[0]!;
  const [category, setCategory] = useState("all");
  const [selectedId, setId] = useState("");
  const [pace, setPace] = useState<Pace>("balanced");
  const [number, setNumber] = useState(Math.max(3, Math.min(5,count)));
  const available = SCENARIO_LIBRARY.filter(x => x.situations.includes(situation) && (category === "all" || x.category === category) && !(x.category === "romance" && people !== 2));
  const selected = available.find(x => x.id === selectedId) ?? available[0];
  const validPeople = Number.isInteger(people) && people >= 1 && people <= 32 && (situation === "solo" ? people === 1 : people >= 2) && (!(situation === "first_date" || situation === "couple") || people === 2);
  const rounds = selected && validPeople ? prepareScenario(selected.id,situation,people,pace,locale,number) : [];
  const total = rounds.reduce((a,b)=>a+b.seconds,0);
  return (
    <details className="rounded-2xl border bg-card p-3">
      <summary className="cursor-pointer font-semibold"><Gamepad2 className="mr-2 inline size-5" />{t("library.title")}</summary>
      <div className="mt-3 space-y-3">
        <p className="text-sm text-muted-foreground">{t("library.description")}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">{t("library.situation")}
            <select className="mt-1 min-h-11 w-full rounded-xl border bg-background p-2" value={situation} onChange={e=>{setSituation(e.target.value as Situation);setCategory("all");setId("");}}>
              {options.map(x=><option key={x} value={x}>{SITUATIONS[x][locale]}</option>)}
            </select>
          </label>
          <label className="block text-sm">{t("library.category")}
            <select className="mt-1 min-h-11 w-full rounded-xl border bg-background p-2" value={category} onChange={e=>{setCategory(e.target.value);setId("");}}>
              <option value="all">{t("library.all")}</option>
              {Object.entries(CATEGORY).filter(([key])=>SCENARIO_LIBRARY.some(x=>x.category===key&&x.situations.includes(situation)&&!(key==="romance"&&people!==2))).map(([key,label])=><option key={key} value={key}>{label[locale]}</option>)}
            </select>
          </label>
          <label className="block text-sm">{t("library.pace")}
            <select className="mt-1 min-h-11 w-full rounded-xl border bg-background p-2" value={pace} onChange={e=>setPace(e.target.value as Pace)}>
              {Object.entries(PACE).map(([key,label])=><option key={key} value={key}>{label[locale]}</option>)}
            </select>
          </label>
          <label className="block text-sm">{t("library.roundCount")}
            <select className="mt-1 min-h-11 w-full rounded-xl border bg-background p-2" value={number} onChange={e=>setNumber(Number(e.target.value))}>
              {[3,4,5].map(x=><option key={x} value={x}>{x}</option>)}
            </select>
          </label>
        </div>
        <div className="grid gap-2">
          {available.map(x=><button type="button" key={x.id} aria-pressed={selected?.id===x.id} onClick={()=>setId(x.id)} className={"rounded-xl border p-3 text-left "+(selected?.id===x.id?"border-champagne bg-accent":"bg-background")}><span className="block font-semibold">{x.name[locale]}</span><span className="block text-xs text-muted-foreground">{x.description[locale]}</span></button>)}
        </div>
        {!selected && <p role="status">{t("library.empty")}</p>}
        {!!rounds.length && <div className="space-y-2 rounded-xl border p-3">
          <div className="flex items-center justify-between gap-2"><strong>{selected?.name[locale]}</strong><span className="flex items-center gap-1 text-sm tabular-nums"><Clock3 className="size-4"/>{displayTime(total*1000)}</span></div>
          <p className="text-xs text-muted-foreground">{t("library.estimate",{n:people})}</p>
          <ol className="space-y-2">{rounds.map((r,i)=><li className="flex items-start gap-2 border-t pt-2 text-sm" key={i}><span className="text-muted-foreground">{i+1}.</span><span className="flex-1">{r.title}</span><span className="shrink-0 tabular-nums">{displayTime(r.seconds*1000)}</span></li>)}</ol>
          <p className="text-xs">{t("library.consent")}</p>
          <Button type="button" className="w-full" onClick={()=>apply(rounds)}>{t("library.use")}</Button>
        </div>}
      </div>
    </details>
  );
}
