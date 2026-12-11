import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { UPCOMING_SECTIONS } from "@/domain/catalog";

export const Route = createFileRoute("/_authenticated/_app/soon/$section")({
  beforeLoad: ({ params }) => {
    const section = UPCOMING_SECTIONS.find(item => item === params.section);
    if (!section) throw notFound();
    throw redirect({ to: `/${section}`, replace: true });
  },
});
