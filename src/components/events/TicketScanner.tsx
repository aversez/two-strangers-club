import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n";

export function TicketScanner({ onTicket, meeting = false }: { meeting?: boolean; onTicket: (code: string) => void }) {
  const { t } = useI18n();
  const video = useRef<HTMLVideoElement>(null);
  const [active, setActive] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const preview = video.current;
    if (!active || !preview) return;
    let cancelled = false;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout>;
    function fail() {
      if (!cancelled) {
        setActive(false);
        setFailed(true);
      }
    }

    async function start() {
      const { default: decode } = await import("jsqr");
      if (cancelled || !preview) return;
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" } },
      });
      if (cancelled) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      preview.srcObject = stream;
      await preview.play();
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("Missing canvas context");

      function scan() {
        if (cancelled || !preview || !context) return;
        try {
          if (preview.readyState >= 2 && preview.videoWidth && preview.videoHeight) {
            const scale = Math.min(1, 960 / Math.max(preview.videoWidth, preview.videoHeight));
            canvas.width = Math.max(1, Math.round(preview.videoWidth * scale));
            canvas.height = Math.max(1, Math.round(preview.videoHeight * scale));
            context.drawImage(preview, 0, 0, canvas.width, canvas.height);
            const frame = context.getImageData(0, 0, canvas.width, canvas.height);
            const result = decode(frame.data, frame.width, frame.height, { inversionAttempts: "dontInvert" });
            if (result && (meeting ? /^TSM1\.[A-Za-z0-9+/=]{40,595}$/.test(result.data) : /^TS-[A-F0-9]{10}$/.test(result.data))) {
              onTicket(result.data);
              setActive(false);
              return;
            }
          }
          timer = setTimeout(scan, 180);
        } catch {
          fail();
        }
      }
      scan();
    }

    void start().catch(fail);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
      preview.srcObject = null;
    };
  }, [active, onTicket, meeting]);

  return (
    <div className="space-y-2">
      <Button type="button" variant="outline" aria-expanded={active} onClick={() => {
        setFailed(false);
        setActive(!active);
      }}>
        {t(active ? "desk.scan_stop" : meeting ? "meet.scan" : "desk.scan_ticket")}
      </Button>
      {active && <video ref={video} muted playsInline className="max-h-64 w-full rounded-xl bg-black" aria-label={t(meeting ? "meet.scan" : "desk.scan_ticket")} />}
      {failed && <p role="status" className="text-sm text-muted-foreground">{t("desk.scan_error")}</p>}
    </div>
  );
}
