import { GUIDE } from "@/domain/experience-guide";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Eye, Fingerprint, HeartHandshake, ShieldCheck, Users } from "lucide-react";

import eventsImage from "@/assets/events.jpg";
import heroImage from "@/assets/hero.jpg";
import journeysImage from "@/assets/journeys.jpg";
import { PublicFooter, PublicHeader } from "@/components/landing/PublicHeader";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { LEGAL_SLUGS } from "@/domain/legal";
import { useI18n } from "@/i18n";
import type { TranslationKey } from "@/i18n/en";

// The home route ships no og:image, so serve-time hosting can inject the project's social preview.
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "TWO STRANGERS — The best stories begin with two strangers" },
      { name: "description", content: "Private social and dating club for adults, singles and couples. Compatibility, consent, privacy and shared experiences." },
      { property: "og:title", content: "TWO STRANGERS — Private Social & Experiences Club" },
      { property: "og:description", content: "A private social and dating club for adults. Meaningful connections, mutual respect and shared experiences." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const PRINCIPLES = [
  { icon: Fingerprint, title: "landing.p1_title", text: "landing.p1_text" },
  { icon: Eye, title: "landing.p2_title", text: "landing.p2_text" },
  { icon: ShieldCheck, title: "landing.p3_title", text: "landing.p3_text" },
  { icon: HeartHandshake, title: "landing.p4_title", text: "landing.p4_text" },
] as const;
const STEPS = [
  ["landing.how1_title", "landing.how1_text"],
  ["landing.how2_title", "landing.how2_text"],
  ["landing.how3_title", "landing.how3_text"],
  ["landing.how4_title", "landing.how4_text"],
] as const;
const BENEFITS: TranslationKey[] = ["landing.benefit1", "landing.benefit2", "landing.benefit3", "landing.benefit4"];
const SAFETY: TranslationKey[] = ["landing.safety1", "landing.safety2", "landing.safety3", "landing.safety4"];
const FAQ = [
  ["landing.faq_q1", "landing.faq_a1"],
  ["landing.faq_q2", "landing.faq_a2"],
  ["landing.faq_q3", "landing.faq_a3"],
  ["landing.faq_q4", "landing.faq_a4"],
  ["landing.faq_q5", "landing.faq_a5"],
] as const;
const DEMO_FACES = ["/demo/a3.jpg", "/demo/a2.jpg", "/demo/b7.jpg", "/demo/a9.jpg", "/demo/b8.jpg", "/demo/a6.jpg"];

function Landing() {
  const { t,locale } = useI18n();
  const guide=GUIDE[locale];
  return (
    <div className="bg-background">
      <section className="relative isolate flex min-h-[92svh] flex-col text-[oklch(0.96_0.012_85)]">
        <img src={heroImage} alt="" fetchPriority="high" width={1792} height={1008} className="absolute inset-0 -z-20 size-full object-cover" />
        <div className="absolute inset-0 -z-10 bg-[oklch(0.14_0.006_60/0.62)]" />
        <PublicHeader overlay />
        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-end px-5 pb-16 pt-32 sm:px-8 sm:pb-24">
          <p className="eyebrow rise-in">{t("brand.slogan")}</p>
          <h1 className="rise-in mt-5 max-w-3xl text-5xl leading-[1.02] sm:text-7xl">{t("landing.hero_title")}</h1>
          <p className="rise-in mt-6 max-w-xl text-base text-[oklch(0.9_0.012_85)] sm:text-lg">{t("landing.hero_text")}</p>
          <div className="rise-in mt-9 flex flex-wrap gap-3">
            <Button asChild size="lg" className="h-12 rounded-full bg-champagne px-8 text-champagne-foreground hover:bg-champagne/90">
              <Link to="/auth" search={{ mode: "signup" }}>
                {t("nav.become_member")}
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-12 rounded-full border-white/40 bg-transparent px-8 text-inherit hover:bg-white/10 hover:text-inherit">
              <a href="#philosophy">{t("landing.cta_explore")}</a>
            </Button>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8" aria-label={guide.journey}>
        <p className="eyebrow">TWO STRANGERS ORIGINALS</p>
        <h2 className="mt-4 text-4xl">{guide.journey}</h2><p className="mt-4 max-w-2xl text-muted-foreground">{guide.intro}</p>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{guide.steps.map((step,i)=><li className="ts-panel" key={step}><span className="text-champagne font-display text-3xl">{i+1}</span><strong>{step}</strong></li>)}</ol>
        <p className="mt-6 text-sm text-muted-foreground">{guide.free}</p>
      </section>
      <section id="philosophy" className="mx-auto max-w-6xl scroll-mt-8 px-5 py-20 sm:px-8 sm:py-28">
        <div className="grid gap-12 lg:grid-cols-[5fr_6fr]">
          <div>
            <p className="eyebrow">{t("landing.philosophy_eyebrow")}</p>
            <h2 className="mt-4 text-4xl leading-tight sm:text-5xl">{t("landing.philosophy_title")}</h2>
            <p className="mt-6 text-muted-foreground">{t("landing.philosophy_text")}</p>
          </div>
          <ul className="grid gap-px overflow-hidden rounded-3xl border bg-border sm:grid-cols-2">
            {PRINCIPLES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="bg-card p-7">
                <Icon className="size-5 text-champagne" aria-hidden="true" />
                <h3 className="mt-4 text-2xl">{t(title)}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{t(text)}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="border-y bg-card">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-24">
          <p className="eyebrow">{t("landing.how_eyebrow")}</p>
          <h2 className="mt-4 max-w-xl text-4xl leading-tight sm:text-5xl">{t("landing.how_title")}</h2>
          <ol className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([title, text], index) => (
              <li key={title}>
                <span className="font-display text-5xl text-champagne">0{index + 1}</span>
                <h3 className="mt-3 text-2xl">{t(title)}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{t(text)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-2">
        <div>
          <p className="eyebrow">{t("landing.people_eyebrow")}</p>
          <h2 className="mt-4 text-4xl leading-tight sm:text-5xl">{t("landing.people_title")}</h2>
          <p className="mt-6 text-muted-foreground">{t("landing.people_text")}</p>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {DEMO_FACES.map((src, index) => (
            <img key={src} src={src} alt="" loading="lazy" width={480} height={480} className={`aspect-square w-full rounded-2xl object-cover ${index % 2 ? "translate-y-4" : ""}`} />
          ))}
          <p className="col-span-3 mt-6 text-xs text-muted-foreground">{t("common.demo_hint")}</p>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-5 pb-20 sm:px-8 sm:pb-28 md:grid-cols-2">
        {[
          { image: eventsImage, eyebrow: "landing.events_eyebrow", title: "landing.events_title", text: "landing.events_text" },
          { image: journeysImage, eyebrow: "landing.journeys_eyebrow", title: "landing.journeys_title", text: "landing.journeys_text" },
        ].map((block) => (
          <article key={block.title} className="relative isolate flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-3xl p-7 text-[oklch(0.96_0.012_85)] sm:p-9">
            <img src={block.image} alt="" loading="lazy" width={960} height={1200} className="absolute inset-0 -z-20 size-full object-cover" />
            <div className="absolute inset-0 -z-10 bg-linear-to-t from-[oklch(0.14_0.006_60/0.9)] via-[oklch(0.14_0.006_60/0.3)] to-transparent" />
            <p className="eyebrow">{t(block.eyebrow as TranslationKey)}</p>
            <h2 className="mt-3 text-3xl leading-tight sm:text-4xl">{t(block.title as TranslationKey)}</h2>
            <p className="mt-3 max-w-md text-sm text-[oklch(0.88_0.012_85)]">{t(block.text as TranslationKey)}</p>
          </article>
        ))}
      </section>

      <section className="border-y bg-card">
        <div className="mx-auto grid max-w-6xl gap-14 px-5 py-20 sm:px-8 sm:py-24 lg:grid-cols-2">
          <div>
            <p className="eyebrow">{t("landing.membership_eyebrow")}</p>
            <h2 className="mt-4 text-4xl leading-tight">{t("landing.membership_title")}</h2>
            <p className="mt-5 text-muted-foreground">{t("landing.membership_text")}</p>
            <ul className="mt-7 space-y-3">
              {BENEFITS.map((key) => (
                <li key={key} className="flex items-center gap-3 text-sm">
                  <Check className="size-4 shrink-0 text-champagne" aria-hidden="true" />
                  {t(key)}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="eyebrow">{t("landing.safety_eyebrow")}</p>
            <h2 className="mt-4 text-4xl leading-tight">{t("landing.safety_title")}</h2>
            <ul className="mt-7 space-y-3">
              {SAFETY.map((key) => (
                <li key={key} className="flex gap-3 text-sm">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-champagne" aria-hidden="true" />
                  {t(key)}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section id="trust" className="mx-auto max-w-6xl scroll-mt-8 px-5 py-20 sm:px-8 sm:py-24">
        <p className="eyebrow">{t("trust.nav")}</p>
        <h2 className="mt-4 max-w-3xl text-4xl leading-tight sm:text-5xl">{t("trust.title")}</h2>
        <p className="mt-5 max-w-3xl text-muted-foreground">{t("trust.intro")}</p>
        <h3 className="mt-10 text-2xl">{t("trust.values")}</h3>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {([["trust.v1_title","trust.v1_text",HeartHandshake],["trust.v2_title","trust.v2_text",Eye],["trust.v3_title","trust.v3_text",Users],["trust.v4_title","trust.v4_text",ShieldCheck]] as const).map(([title,text,Icon])=>
            <article key={title} className="rounded-3xl border bg-card p-6">
              <Icon className="size-5 text-champagne" aria-hidden="true"/>
              <h4 className="mt-3 text-xl">{t(title)}</h4><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t(text)}</p>
            </article>
          )}
        </div>
        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          <article className="rounded-3xl border bg-card p-6 sm:p-8">
            <Fingerprint className="size-6 text-champagne" aria-hidden="true"/>
            <h3 className="mt-4 text-2xl">{t("trust.checks")}</h3>
            <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm text-muted-foreground">{(["trust.check1","trust.check2","trust.check3"] as const).map(key=><li key={key}>{t(key)}</li>)}</ol>
          </article>
          <article className="rounded-3xl border bg-card p-6 sm:p-8">
            <ShieldCheck className="size-6 text-champagne" aria-hidden="true"/>
            <h3 className="mt-4 text-2xl">{t("trust.safe")}</h3>
            <ul className="mt-4 list-disc space-y-3 pl-5 text-sm text-muted-foreground">{(["trust.safe1","trust.safe2","trust.safe3"] as const).map(key=><li key={key}>{t(key)}</li>)}</ul>
          </article>
        </div>
        <article className="mt-6 rounded-3xl border border-champagne/50 bg-card p-6 sm:p-8">
          <h3 className="text-3xl">{t("trust.games")}</h3>
          <p className="mt-3 max-w-2xl text-muted-foreground">{t("trust.games_text")}</p>
        </article>
        <div className="mt-6 flex flex-wrap gap-4 text-sm">
          <Link to="/legal/$slug" params={{slug:"guidelines"}} className="underline underline-offset-4">{t("trust.legal")}</Link>
          <Link to="/legal/$slug" params={{slug:"privacy"}} className="underline underline-offset-4">{t("trust.privacy")}</Link>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">{t("trust.status")}</p>
      </section>

      <section className="mx-auto max-w-3xl px-5 py-20 sm:px-8 sm:py-24">
        <h2 className="text-center text-4xl sm:text-5xl">{t("landing.faq_title")}</h2>
        <Accordion type="single" collapsible className="mt-10">
          {FAQ.map(([question, answer]) => (
            <AccordionItem key={question} value={question}>
              <AccordionTrigger className="text-left text-base">{t(question)}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">{t(answer)}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>

      <section className="px-5 pb-20 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center rounded-[2rem] bg-primary px-6 py-16 text-center text-primary-foreground sm:py-20">
          <Users className="size-6 text-champagne" aria-hidden="true" />
          <h2 className="mt-5 text-4xl sm:text-6xl">{t("landing.apply_title")}</h2>
          <p className="mt-4 max-w-md text-sm opacity-80 sm:text-base">{t("landing.apply_text")}</p>
          <Button asChild size="lg" className="mt-8 h-12 rounded-full bg-champagne px-8 text-champagne-foreground hover:bg-champagne/90">
            <Link to="/auth" search={{ mode: "signup" }}>
              {t("nav.become_member")}
            </Link>
          </Button>
          <p className="mt-5 text-xs opacity-60">{t("auth.adult_notice")}</p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-14 sm:px-8">
        <h2 className="font-sans text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">{t("landing.legal_title")}</h2>
        <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {LEGAL_SLUGS.map((slug) => (
            <li key={slug}>
              <Link to="/legal/$slug" params={{ slug }} className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                {t(`legal.${slug}`)}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <PublicFooter />
    </div>
  );
}
