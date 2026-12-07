import { usePhotoUrl } from "@/hooks/use-club";
import { cn } from "@/lib/utils";

function initials(name: string): string {
  const parts = name.split(/[\s&]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "·";
}

/** Square photo or an elegant monogram when the member has no visible photo. Fills its container. */
export function MemberPhoto({ name, path, className, eager = false }: { name: string; path: string | null; className?: string; eager?: boolean }) {
  const url = usePhotoUrl(path);
  if (url) {
    return <img src={url} alt={name} width={480} height={480} loading={eager ? "eager" : "lazy"} className={cn("size-full object-cover", className)} />;
  }
  return (
    <div aria-label={name} role="img" className={cn("flex size-full items-center justify-center bg-accent font-display text-[2.2em] text-champagne", className)}>
      {initials(name)}
    </div>
  );
}

export function MemberAvatar({ name, path, className }: { name: string; path: string | null; className?: string }) {
  return (
    <div className={cn("size-12 shrink-0 overflow-hidden rounded-full border bg-accent text-[0.5rem]", className)}>
      <MemberPhoto name={name} path={path} />
    </div>
  );
}
