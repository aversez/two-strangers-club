import type { Mode } from "./brief";

export type GameLocale = "en" | "de" | "ro";
export type Situation = "chat" | "first_date" | "couple" | "friends" | "party" | "solo";
export type Pace = "quick" | "balanced" | "relaxed";
type Local = Record<GameLocale, string>;
type Prompt = { text: Local; fixed: number; perPerson: number };
const l = (en: string, de: string, ro: string): Local => ({en,de,ro});
const r = (fixed: number, perPerson: number, en: string, de: string, ro: string): Prompt => ({fixed,perPerson,text:l(en,de,ro)});
type Scenario = { id: string; category: "conversation"|"romance"|"mystery"|"challenge"|"improv"|"travel"; name: Local; description: Local; situations: Situation[]; rounds: Prompt[] };

export const SCENARIO_LIBRARY: readonly Scenario[] = [
  { id:"first-impression", category:"conversation", name:l("First impressions","Erster Eindruck","Prima impresie"), description:l("A relaxed introduction without personal pressure.","Ein entspannter Einstieg ohne persönlichen Druck.","O introducere relaxată, fără presiune personală."), situations:["chat","first_date","friends","party"], rounds:[
    r(20,30,"Introduce yourself using three interests.","Stelle dich mit drei Interessen vor.","Prezintă-te prin trei interese."),
    r(20,45,"Share one small thing that made your week better.","Erzähle, was deine Woche schöner gemacht hat.","Povestește un lucru mic care ți-a făcut săptămâna mai frumoasă."),
    r(30,45,"Describe your ideal free afternoon.","Beschreibe deinen idealen freien Nachmittag.","Descrie o după-amiază liberă ideală."),
    r(30,45,"Find one activity you all would enjoy.","Findet eine Aktivität, die euch allen gefällt.","Găsiți o activitate care v-ar plăcea tuturor."),
    r(20,30,"Choose a question you would enjoy answering next time.","Wähle eine Frage, die du beim nächsten Mal gern beantwortest.","Alege o întrebare la care ai răspunde cu plăcere data viitoare."),
  ]},
  { id:"values-connection", category:"romance", name:l("Beyond the first impression","Mehr als der erste Eindruck","Dincolo de prima impresie"), description:l("Discover romantic compatibility and values at your own pace.","Entdeckt romantische Kompatibilität in eurem Tempo.","Descoperiți compatibilitatea romantică și valorile în ritmul vostru."), situations:["chat","first_date","couple"], rounds:[
    r(20,45,"Name three qualities you appreciate in a partner.","Nenne drei Eigenschaften, die du an einem Partner schätzt.","Numește trei calități pe care le apreciezi la un partener."),
    r(30,60,"What makes you feel respected in a relationship?","Was gibt dir in einer Beziehung das Gefühl von Respekt?","Ce te face să te simți respectat într-o relație?"),
    r(30,60,"Describe a date you would genuinely enjoy.","Beschreibe ein Date, das dir wirklich gefallen würde.","Descrie o întâlnire care ți-ar face cu adevărat plăcere."),
    r(30,60,"Share one boundary you are comfortable discussing, or skip.","Nenne eine Grenze, über die du sprechen möchtest, oder überspringe.","Spune o limită despre care vrei să discuți sau sari peste rundă."),
    r(20,45,"Each share an optional idea for a future meeting.","Teilt freiwillig eine Idee für ein weiteres Treffen.","Propuneți, dacă doriți, o idee pentru o întâlnire viitoare."),
  ]},
  { id:"together-better", category:"romance", name:l("Together, better","Gemeinsam stärker","Mai bine împreună"), description:l("A conversation for couples about appreciation and shared plans.","Ein Gespräch für Paare über Wertschätzung und gemeinsame Pläne.","O conversație pentru cupluri despre apreciere și planuri comune."), situations:["couple","chat"], rounds:[
    r(20,60,"Share a moment together that made you smile.","Erzähle von einem gemeinsamen Moment, der dich zum Lächeln brachte.","Povestește un moment împreună care te-a făcut să zâmbești."),
    r(20,60,"Name something you appreciate about the other person.","Nenne etwas, das du an deinem Gegenüber schätzt.","Numește ceva ce apreciezi la cealaltă persoană."),
    r(30,60,"What would make your shared routine more enjoyable?","Was würde euren gemeinsamen Alltag schöner machen?","Ce ar face rutina voastră mai plăcută?"),
    r(30,75,"Plan a small shared adventure with no commitment.","Plant unverbindlich ein kleines gemeinsames Abenteuer.","Planificați o mică aventură împreună, fără obligații."),
    r(20,45,"Choose one kind gesture you could offer this week.","Wähle eine freundliche Geste, die du diese Woche anbieten könntest.","Alege un gest frumos pe care l-ai putea oferi săptămâna aceasta."),
  ]},
  { id:"mystery-table", category:"mystery", name:l("The mystery table","Der Rätseltisch","Masa misterelor"), description:l("Cooperative deduction and imagination.","Gemeinsam rätseln und kreativ denken.","Deducție și imaginație în echipă."), situations:["chat","friends","party","first_date","couple","solo"], rounds:[
    r(60,0,"Solve the clue: I have cities but no houses, rivers but no water. What am I?","Löst das Rätsel: Städte ohne Häuser, Flüsse ohne Wasser. Was bin ich?","Rezolvați ghicitoarea: am orașe fără case, râuri fără apă. Ce sunt?"),
    r(30,30,"Invent a clue for an imaginary hidden object.","Erfindet einen Hinweis auf einen imaginären versteckten Gegenstand.","Inventați un indiciu pentru un obiect imaginar ascuns."),
    r(60,20,"Create a mystery involving a missing invitation.","Erfindet einen Krimi um eine verschwundene Einladung.","Inventați un mister despre o invitație dispărută."),
    r(45,30,"Suggest a plausible solution to the mystery.","Schlagt eine plausible Lösung für den Fall vor.","Propuneți o soluție plauzibilă pentru mister."),
    r(30,20,"Compare your ideas and reveal your favorite ending.","Vergleicht eure Ideen und wählt euer Lieblingsende.","Comparați ideile și alegeți finalul preferat."),
  ]},
  { id:"creative-studio", category:"improv", name:l("Creative studio","Kreativstudio","Atelierul creativ"), description:l("Build something imaginative together.","Erschafft gemeinsam etwas Fantasievolles.","Construiți împreună ceva imaginar."), situations:["chat","friends","party","couple","solo"], rounds:[
    r(30,25,"Choose an imaginary destination and give it a name.","Wählt ein imaginäres Reiseziel und gebt ihm einen Namen.","Alegeți o destinație imaginară și dați-i un nume."),
    r(30,30,"Invent a character who lives there.","Erfindet eine Figur, die dort lebt.","Inventați un personaj care locuiește acolo."),
    r(30,30,"Add a surprising but friendly event to the story.","Fügt der Geschichte ein überraschendes, freundliches Ereignis hinzu.","Adăugați poveștii un eveniment surprinzător, dar prietenos."),
    r(30,30,"Each contribute one sentence to the ending.","Steuert jeweils einen Satz zum Ende bei.","Contribuiți fiecare cu o propoziție la final."),
    r(30,20,"Give your story a title and vote for a favorite moment.","Gebt der Geschichte einen Titel und wählt euren Lieblingsmoment.","Dați poveștii un titlu și alegeți momentul preferat."),
  ]},
  { id:"weekend-planner", category:"travel", name:l("The perfect weekend","Das perfekte Wochenende","Weekendul ideal"), description:l("Explore shared interests through a fictional travel plan.","Entdeckt gemeinsame Interessen mit einer fiktiven Reiseplanung.","Descoperiți interese comune printr-un plan imaginar de călătorie."), situations:["chat","first_date","couple","friends","party","solo"], rounds:[
    r(20,30,"Choose city, nature or seaside for a fictional weekend.","Wählt Stadt, Natur oder Meer für ein fiktives Wochenende.","Alegeți orașul, natura sau marea pentru un weekend imaginar."),
    r(30,45,"Suggest one activity that suits different abilities.","Schlagt eine Aktivität für unterschiedliche Fähigkeiten vor.","Propuneți o activitate potrivită pentru abilități diferite."),
    r(30,45,"Design a meal plan that respects everyone's preferences.","Plant eine Mahlzeit, die die Vorlieben aller berücksichtigt.","Propuneți o masă care respectă preferințele tuturor."),
    r(60,30,"Agree on a flexible imaginary budget and free time.","Einigt euch auf ein fiktives Budget und freie Zeit.","Alegeți un buget imaginar flexibil și timp liber."),
    r(30,30,"Present the weekend plan; no actual booking required.","Präsentiert den Plan, ohne tatsächlich zu buchen.","Prezentați planul de weekend, fără a rezerva nimic."),
  ]},
  { id:"team-sprint", category:"challenge", name:l("The team challenge","Die Team-Challenge","Provocarea de echipă"), description:l("Friendly tasks with no penalties or physical risk.","Freundliche Aufgaben ohne Strafen oder körperliches Risiko.","Sarcini prietenoase, fără penalizări sau risc fizic."), situations:["friends","party","chat","couple"], rounds:[
    r(60,15,"Find five interests that at least two people share.","Findet fünf Interessen, die mindestens zwei Personen teilen.","Găsiți cinci interese comune pentru cel puțin două persoane."),
    r(60,20,"Invent a slogan for your team.","Erfindet einen Slogan für euer Team.","Inventați un slogan pentru echipa voastră."),
    r(60,20,"List creative uses for an ordinary paper cup.","Findet kreative Verwendungen für einen Papierbecher.","Găsiți întrebuințări creative pentru un pahar de hârtie."),
    r(60,20,"Build a fictional event concept together.","Entwickelt gemeinsam eine fiktive Veranstaltung.","Construiți împreună conceptul unui eveniment imaginar."),
    r(30,20,"Celebrate one contribution from each willing player.","Würdigt einen Beitrag jedes freiwillig teilnehmenden Spielers.","Apreciați o contribuție a fiecărui participant care dorește."),
  ]},
  { id:"personal-compass", category:"conversation", name:l("Personal compass","Persönlicher Kompass","Busola personală"), description:l("A quiet reflection session, without collecting sensitive data.","Eine ruhige Reflexion ohne Erhebung sensibler Daten.","O sesiune de reflecție, fără colectarea datelor sensibile."), situations:["solo"], rounds:[
    r(60,0,"Write down three hobbies you would like to explore.","Notiere drei Hobbys, die du gern entdecken würdest.","Notează trei hobby-uri pe care ai vrea să le explorezi."),
    r(120,0,"Imagine a free day that reflects your interests.","Stelle dir einen freien Tag nach deinen Interessen vor.","Imaginează-ți o zi liberă care reflectă interesele tale."),
    r(90,0,"Choose one realistic small goal for the next week.","Wähle ein realistisches kleines Ziel für die nächste Woche.","Alege un obiectiv mic și realist pentru săptămâna viitoare."),
    r(60,0,"Identify one way to make that goal easier.","Finde einen Weg, dieses Ziel leichter zu erreichen.","Găsește o metodă prin care obiectivul devine mai ușor."),
    r(60,0,"Decide what you want to keep private; sharing is optional.","Entscheide, was privat bleibt; Teilen ist freiwillig.","Decide ce rămâne privat; distribuirea este opțională."),
  ]},
];
export const SITUATIONS: Record<Situation, Local> = {
  chat:l("Chat / online","Chat / online","Chat / online"), first_date:l("First date","Erstes Date","Prima întâlnire"), couple:l("Couple","Paar","Cuplu"),
  friends:l("Friends / group","Freunde / Gruppe","Prieteni / grup"), party:l("Club / party","Club / Party","Club / petrecere"), solo:l("Solo","Solo","Individual"),
};
export const PACE: Record<Pace,Local> = {quick:l("Quick","Kompakt","Rapid"),balanced:l("Balanced","Ausgewogen","Echilibrat"),relaxed:l("Relaxed","Entspannt","Relaxat")};
export const CATEGORY: Record<Scenario["category"],Local> = {conversation:l("Conversation","Gespräch","Conversație"),romance:l("Romantic connection","Romantische Verbindung","Conexiune romantică"),mystery:l("Mystery","Rätsel","Mister"),challenge:l("Team challenge","Teamaufgabe","Provocare de echipă"),improv:l("Creativity","Kreativität","Creativitate"),travel:l("Travel","Reisen","Călătorii")};
export function situationsFor(mode: Mode): Situation[] {
  return mode==="solo"?["solo"]:mode==="duo"?["first_date","couple","chat"]:mode==="group"?["friends","chat"]:["party","friends","chat"];
}
export type PreparedRound = {title:string;seconds:number};
export function prepareScenario(id:string, situation:Situation, people:number, pace:Pace, locale:GameLocale, count=5): PreparedRound[] {
  const scenario=SCENARIO_LIBRARY.find(x=>x.id===id);
  if(!scenario || !scenario.situations.includes(situation) || !Number.isInteger(people) || people<1 || people>32 || (situation==="solo" ? people!==1 : people<2) || (["first_date","couple"].includes(situation)&&people!==2) || !Number.isInteger(count) || count<3 || count>scenario.rounds.length) throw Error("INVALID");
  const multiplier={quick:0.8,balanced:1,relaxed:1.35}[pace];
  if(!multiplier) throw Error("INVALID");
  const selected=[...scenario.rounds.slice(0,count-1),scenario.rounds[scenario.rounds.length-1]!];
  return selected.map(x=>({title:x.text[locale], seconds:Math.max(30,Math.ceil((x.fixed+x.perPerson*people)*multiplier/15)*15)}));
}
