import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, TriangleAlert } from "lucide-react";

import { PublicFooter, PublicHeader } from "@/components/landing/PublicHeader";
import { isLegalSlug } from "@/domain/legal";
import { legalDraft, LEGAL_DRAFT_VERSION } from "@/domain/legal-draft.de";
import { useI18n } from "@/i18n";

export const Route = createFileRoute("/legal/$slug")({
  loader: ({ params }) => {
    if (!isLegalSlug(params.slug)) throw notFound();
    return { slug: params.slug };
  },
  head: () => ({
    meta: [
      { title: "Legal information — TWO STRANGERS" },
      { name: "description", content: "Legal information for TWO STRANGERS members and visitors. Templates pending professional review." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Legal information — TWO STRANGERS" },
      { property: "og:description", content: "Legal information for TWO STRANGERS members and visitors." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LegalPage,
});

function LegalPage() {
  const { slug } = Route.useLoaderData();
  const { t } = useI18n();
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <PublicHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-14 sm:px-8">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> {t("common.back")}
        </Link>
        <h1 className="mt-6 text-5xl">{t(`legal.${slug}`)}</h1>
        <div role="note" className="mt-8 flex gap-3 rounded-2xl border border-champagne/50 bg-accent p-4 text-sm">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-champagne" aria-hidden="true" />
          <p>{t("legal.banner")}</p>
        </div>
        <div lang="de" className="mt-8 space-y-7 leading-relaxed">
          <p className="rounded-xl border p-3 text-sm font-medium">DE · Prüfentwurf / draft for legal review / proiect pentru verificare juridică · {LEGAL_DRAFT_VERSION}. Nicht freigegeben.</p>
          {legalDraft[slug].map((section) => (
            <section key={section.heading} className="space-y-3">
              <h2 className="font-sans text-xl font-semibold">{section.heading}</h2>
              {section.paragraphs.map((paragraph, i) => <p key={i} className="break-words text-muted-foreground">{paragraph}</p>)}
            </section>
          ))}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
