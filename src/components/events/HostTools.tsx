import {OptionEditor} from "@/components/events/Options"
import {SafetyDesk} from "@/components/events/Safety"
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { QRCodeSVG } from "qrcode.react";
import { arrivalCode, requestFilm } from "@/lib/host-tools.functions";
import { arrivalLink } from "./ArrivalCode";
import { useI18n } from "@/i18n";
import { Button } from "@/components/ui/button";

export function HostTools({
  id,
  published,
}: {
  id: string;
  published: boolean;
}) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const [requestId] = useState(() => crypto.randomUUID());
  const qr = useMutation({ mutationFn: () => arrivalCode({ data: { id } }) });
  const film = useMutation({
    mutationFn: (
      data: NonNullable<Parameters<typeof requestFilm>[0]>["data"],
    ) => requestFilm({ data }),
  });
  const labels = {
    ro: [
      "Cere ofertă de filmare",
      "Aparatura clubului",
      "Aparatură închiriată",
      "Aparatură specializată",
      "La locație",
      "Studioul clubului",
      "Studio închiriat",
      "Detalii pentru echipă",
      "Cerere trimisă",
      "Înregistrarea și publicarea necesită acorduri separate de la persoanele filmate.",
    ],
    en: [
      "Request a filming quote",
      "Club equipment",
      "Rental equipment",
      "Specialist equipment",
      "On location",
      "Club studio",
      "Rented studio",
      "Production notes",
      "Request sent",
      "Recording and publication require separate permission from the people filmed.",
    ],
    de: [
      "Filmangebot anfragen",
      "Clubtechnik",
      "Miettechnik",
      "Spezialtechnik",
      "Vor Ort",
      "Clubstudio",
      "Mietstudio",
      "Produktionshinweise",
      "Anfrage gesendet",
      "Für Aufnahme und Veröffentlichung ist jeweils die Zustimmung der gefilmten Personen erforderlich.",
    ],
  }[locale];
  return (
    <div className="w-full space-y-3"><OptionEditor id={id}/>{published&&<SafetyDesk mode="host" id={id}/>}
      {published && (
        <Button
          variant="outline"
          disabled={qr.isPending}
          onClick={() => qr.mutate()}
        >
          {t("exp.checkin.title")} · QR
        </Button>
      )}
      {qr.data && (
        <div className="w-fit rounded bg-white p-3">
          <QRCodeSVG
            size={144}
            value={arrivalLink(window.location.origin, id, qr.data)}
          />
        </div>
      )}
      <Button variant="outline" onClick={() => setOpen(!open)}>
        {labels[0]}
      </Button>
      {open && !film.isSuccess && (
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            film.mutate({
              id,
              requestId,
              equipment: f.get("equipment") as "club" | "rent" | "specialist",
              venue: f.get("venue") as
                "on location" | "club studio" | "rented studio",
              notes: String(f.get("notes") || ""),
            });
          }}
        >
          <select name="equipment" aria-label={labels[1]}>
            {["club", "rent", "specialist"].map((x, i) => (
              <option key={x} value={x}>
                {labels[i + 1]}
              </option>
            ))}
          </select>
          <select name="venue" aria-label={labels[4]}>
            {["on location", "club studio", "rented studio"].map((x, i) => (
              <option key={x} value={x}>
                {labels[i + 4]}
              </option>
            ))}
          </select>
          <label>
            {labels[7]}
            <textarea
              name="notes"
              maxLength={800}
              className="w-full rounded border p-2"
            />
          </label>
          <p>{labels[9]}</p>
          <Button disabled={film.isPending}>{t("concierge.send")}</Button>
        </form>
      )}
      {film.isSuccess && <p role="status">{labels[8]}</p>}
      {(qr.error || film.error) && <p role="alert">{t("common.error")}</p>}
    </div>
  );
}
