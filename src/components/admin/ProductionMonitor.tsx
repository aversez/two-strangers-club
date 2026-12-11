import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n";

export function ProductionMonitor() {
  const { locale } = useI18n();
  const copy = {
    ro: [
      "Studio · verificare semnal",
      "Conectează camera sau placa de captură",
      "Oprește previzualizarea",
      "Intrare video",
      "Browserul nu a putut deschide intrarea video.",
      "Semnal local, fără înregistrare sau transmisie.",
    ],
    de: [
      "Studio · Signalprüfung",
      "Kamera oder Capture-Karte verbinden",
      "Vorschau beenden",
      "Videoeingang",
      "Videoeingang konnte nicht geöffnet werden.",
      "Lokales Signal ohne Aufnahme oder Übertragung.",
    ],
    en: [
      "Studio · signal check",
      "Connect camera or capture card",
      "Stop preview",
      "Video input",
      "Could not open video input.",
      "Local signal without recording or streaming.",
    ],
  }[locale];
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const revision = useRef(0);
  const [active, setActive] = useState(false),
    [busy, setBusy] = useState(false),
    [failed, setFailed] = useState(false);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]),
    [selected, setSelected] = useState("");
  const release = () => {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  };
  const stop = () => {
    revision.current++;
    release();
    if (video.current) video.current.srcObject = null;
    setActive(false);
    setBusy(false);
  };
  useEffect(
    () => () => {
      revision.current++;
      release();
    },
    [],
  );
  async function start(id: string) {
    stop();
    setFailed(false);
    setBusy(true);
    const version = revision.current;
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: id ? { deviceId: { exact: id } } : true,
        audio: false,
      });
      if (revision.current !== version) {
        media.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = media;
      if (!video.current) throw new Error();
      video.current.srcObject = media;
      await video.current.play();
      const inputs = await navigator.mediaDevices.enumerateDevices();
      if (revision.current !== version) return;
      setDevices(inputs.filter((device) => device.kind === "videoinput"));
      setSelected(media.getVideoTracks()[0]?.getSettings().deviceId ?? "");
      setActive(true);
    } catch {
      if (revision.current === version) {
        release();
        setFailed(true);
        setActive(false);
      }
    } finally {
      if (revision.current === version) setBusy(false);
    }
  }
  return (
    <section className="space-y-3 rounded-2xl border p-5">
      <h3 className="text-xl">{copy[0]}</h3>
      <p>{copy[5]}</p>
      <video
        ref={video}
        playsInline
        muted
        className={active ? "max-h-72 w-full bg-black" : "hidden"}
      />
      {devices.length > 0 && (
        <label>
          {copy[3]}{" "}
          <select value={selected} onChange={(e) => void start(e.target.value)}>
            {devices.map((d, i) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label || String(i + 1)}
              </option>
            ))}
          </select>
        </label>
      )}
      {active || busy ? (
        <Button variant="outline" onClick={stop}>
          {copy[2]}
        </Button>
      ) : (
        <Button variant="outline" onClick={() => void start(selected)}>
          {copy[1]}
        </Button>
      )}
      {failed && <p role="alert">{copy[4]}</p>}
    </section>
  );
}
