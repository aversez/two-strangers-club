import { useCallback, useEffect, useRef, useState } from "react";

import type { VoiceClip } from "@/services/messages";

const RECORDER_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

export type VoiceRecorderProblem = "unsupported" | "denied";

/** Records one voice clip from the microphone. Stops on its own at `maxSeconds`. */
export function useVoiceRecorder(maxSeconds: number, onClip: (clip: VoiceClip) => void, onProblem: (problem: VoiceRecorderProblem) => void) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const keep = useRef(false);
  const startedAt = useRef(0);
  const timer = useRef<number | null>(null);
  const handlers = useRef({ onClip, onProblem });
  handlers.current = { onClip, onProblem };

  const finish = useCallback((send: boolean) => {
    keep.current = send;
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = null;
    if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
  }, []);

  const start = useCallback(async () => {
    if (recorder.current) return;
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) return void handlers.current.onProblem("unsupported");
    const mimeType = RECORDER_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
    if (!mimeType) return void handlers.current.onProblem("unsupported");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return void handlers.current.onProblem("denied");
    }
    const chunks: Blob[] = [];
    const instance = new MediaRecorder(stream, { mimeType });
    instance.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    instance.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      recorder.current = null;
      setRecording(false);
      const elapsed = Math.min(maxSeconds, (Date.now() - startedAt.current) / 1000);
      if (keep.current && elapsed >= 1 && chunks.length > 0) handlers.current.onClip({ blob: new Blob(chunks, { type: mimeType }), seconds: Math.max(1, Math.round(elapsed)) });
    };
    recorder.current = instance;
    startedAt.current = Date.now();
    setSeconds(0);
    setRecording(true);
    instance.start();
    timer.current = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt.current) / 1000);
      setSeconds(elapsed);
      if (elapsed >= maxSeconds) finish(true);
    }, 250);
  }, [finish, maxSeconds]);

  // Leaving the conversation discards a recording in progress and releases the microphone.
  useEffect(() => () => finish(false), [finish]);

  return { recording, seconds, start, send: () => finish(true), cancel: () => finish(false) };
}
