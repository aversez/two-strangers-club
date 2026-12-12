import { useState } from "react";
import { Sparkles } from "lucide-react";
import { useI18n } from "@/i18n";
import { Button } from "@/components/ui/button";
import { GAME_STYLES } from "@/domain/catalog";
import type { Mode } from "@/domain/brief";
import {
  browserRounds,
  scenarioInput,
  type ScenarioInput,
} from "@/domain/scenario";

export function ScenarioEditor({
  mode,
  people,
  count,
  apply,
}: {
  mode: Mode;
  people: number;
  count: number;
  apply: (titles: string[]) => void;
}) {
  const { t, locale, opt } = useI18n();
  const [style, choose] = useState<ScenarioInput["style"]>("conversation");
  const [provider, select] = useState<ScenarioInput["provider"] | "browser">(
    "club",
  );
  const [details, edit] = useState("");
  const [consent, agree] = useState(false);
  const [pasted, paste] = useState("");
  const [copied, mark] = useState("");
  const prompt =
    t("sc.prompt", {
      count,
      mode: opt("game", mode),
      style: opt("style", style),
      people,
    }) +
    " " +
    details.trim();
  const valid = scenarioInput.safeParse({
    mode,
    people,
    count,
    style,
    locale,
    details,
    provider: "venice",
    consent: true,
  }).success;
  const [busy, wait] = useState(false);
  const [error, warn] = useState("");
  const [draft, set] = useState<{ rounds: string[]; context: string } | null>(
    null,
  );
  const context = JSON.stringify({
    mode,
    people,
    count,
    style,
    locale,
    provider,
    details,
  });
  async function generate() {
    const input = scenarioInput.safeParse({
      mode,
      people,
      count,
      style,
      locale,
      provider,
      details,
      consent,
    });
    if (!input.success) {
      warn(t("sc.invalid"));
      return;
    }
    wait(true);
    warn("");
    set(null);
    try {
      const { generateScenario } = await import("@/lib/scenario.functions");
      const result = await generateScenario({ data: input.data });
      if (result.ok) set({ rounds: result.rounds, context });
      else
        warn(
          result.code === "VENICE_MISSING"
            ? t("sc.off")
            : result.code === "AI_CONSENT_REQUIRED"
              ? t("sc.permission")
              : result.code === "AI_LIMIT_REACHED"
                ? t("error.AI_LIMIT_REACHED")
                : result.code === "AI_DISABLED"
                  ? t("error.AI_DISABLED")
                  : t("sc.failed"),
        );
    } catch {
      warn(t("sc.failed"));
    } finally {
      wait(false);
    }
  }
  return (
    <details className="rounded-2xl border bg-card p-3">
      <summary className="cursor-pointer font-semibold">
        <Sparkles className="mr-2 inline size-5" />
        {t("sc.title")}
      </summary>
      <fieldset disabled={busy} className="mt-3 min-w-0 space-y-3">
        <label className="block">
          {t("sc.type")}
          <select
            value={style}
            className="mt-1 w-full rounded-xl border bg-background p-2"
            onChange={(e) => choose(e.target.value as typeof style)}
          >
            {GAME_STYLES.map((v) => (
              <option key={v} value={v}>
                {opt("style", v)}
              </option>
            ))}
          </select>
        </label>
        <textarea
          rows={3}
          className="w-full rounded-xl border bg-background p-2 text-base"
          aria-label={t("sc.details")}
          placeholder={t("sc.details")}
          value={details}
          maxLength={400}
          onChange={(e) => edit(e.target.value)}
        />
        <label className="block">
          {t("sc.provider")}
          <select
            value={provider}
            onChange={(e) => {
              select(e.target.value as typeof provider);
              set(null);
              paste("");
              agree(false);
              warn("");
            }}
            className="mt-1 w-full rounded-xl border bg-background p-2"
          >
            <option value="club">{t("sc.club")}</option>
            <option value="venice">Venice AI · GLM 5.2</option>
            <option value="browser">{t("sc.web")}</option>
          </select>
        </label>
        {provider === "browser" ? (
          <>
            <p>{t("sc.manual")}</p>
            <textarea
              readOnly
              aria-label={t("sc.copy")}
              onFocus={(e) => e.target.select()}
              rows={4}
              className="w-full rounded-xl border bg-background p-2"
              value={prompt}
            />
            {!valid && <p role="alert">{t("sc.invalid")}</p>}
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                disabled={!valid}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(prompt);
                    mark(prompt);
                    warn("");
                  } catch {
                    warn(t("sc.copyFail"));
                  }
                }}
              >
                {t(copied === prompt ? "sc.copied" : "sc.copy")}
              </Button>
              <Button asChild>
                <a
                  href="https://venice.ai/chat/agent"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t("sc.open")} ↗
                </a>
              </Button>
            </div>
            <textarea
              rows={5}
              aria-label={t("sc.answer")}
              placeholder={t("sc.answer")}
              maxLength={6000}
              className="w-full rounded-xl border bg-background p-2 text-base"
              value={pasted}
              onChange={(e) => {
                paste(e.target.value);
                warn("");
                set(null);
              }}
            />
            <Button
              disabled={!pasted.trim()}
              onClick={() => {
                try {
                  set({ rounds: browserRounds(pasted, count), context });
                  warn("");
                } catch {
                  warn(t("sc.wrong", { n: count }));
                }
              }}
            >
              {t("sc.preview")}
            </Button>
          </>
        ) : (
          <>
            <p className="text-xs text-muted-foreground">{t("sc.privacy")}</p>
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                className="mt-1 shrink-0"
                checked={consent}
                onChange={(e) => agree(e.target.checked)}
              />
              {t("sc.confirm")}
            </label>
            <Button disabled={!consent || busy} onClick={generate}>
              {busy ? t("sc.wait") : t("sc.create", { n: count })}
            </Button>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        {draft && context === draft.context && (
          <>
            <ol className="list-inside list-decimal space-y-1">
              {draft.rounds.map((title, i) => (
                <li className="break-words" key={i}>
                  {title}
                </li>
              ))}
            </ol>
            <p>{t("sc.note")}</p>
            <Button
              variant="outline"
              onClick={() => {
                apply(draft.rounds);
                paste("");
                set(null);
                agree(false);
              }}
            >
              {t("sc.apply")}
            </Button>
          </>
        )}
      </fieldset>
    </details>
  );
}
