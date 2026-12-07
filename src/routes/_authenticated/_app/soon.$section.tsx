import { createFileRoute, Link, notFound } from "@tanstack/react-router";

import { UPCOMING } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { UPCOMING_SECTIONS, type UpcomingSection } from "@/domain/catalog";
import { useI18n } from "@/i18n";

export const Route = createFileRoute("/_authenticated/_app/soon/$section")({
  loader: ({ params }) => {
    if (!(UPCOMING_SECTIONS as readonly string[]).includes(params.section)) throw notFound();
    return { section: params.section as UpcomingSection };
  },
  head: () => ({ meta: [{ title: "Opening soon — TWO STRANGERS" }] }),
  component: SoonPage,
});

function SoonPage() {
  const { section } = Route.useLoaderData();
  const { t } = useI18n();
  const Icon = UPCOMING.find((item) => item.section === section)?.icon;
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center py-16 text-center">
      {Icon && (
        <span className="flex size-16 items-center justify-center rounded-full bg-accent text-champagne">
          <Icon className="size-7" aria-hidden="true" />
        </span>
      )}
      <p className="eyebrow mt-8">{t("soon.label")}</p>
      <h1 className="mt-3 text-5xl">{t(`soon.${section}.title`)}</h1>
      <p className="mt-4 text-muted-foreground">{t(`soon.${section}.text`)}</p>
      <Button asChild variant="outline" className="mt-9 rounded-full px-6">
        <Link to="/home">{t("soon.back")}</Link>
      </Button>
    </div>
  );
}
