import { readLinks, readPageTitle } from "@/domain/video-links";
import type { External } from "@/domain/playlist";

export async function publicVideo(
  kind: "ph" | "phList",
  id: string,
): Promise<External[]> {
  const list = kind === "phList";
  if (!(list ? /^\d{1,15}$/ : /^[a-zA-Z0-9_-]{5,40}$/).test(id)) return [];
  const url =
    "https://www.pornhub.com/" +
    (list ? "playlist/" : "view_video.php?viewkey=") +
    id;
  try {
    const response = await fetch(url, {
      headers: { Accept: "text/html" },
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    if (
      !response.ok ||
      !response.body ||
      !response.headers.get("content-type")?.toLowerCase().includes("text/html")
    )
      return [];
    const reader = response.body.getReader(),
      decoder = new TextDecoder();
    let size = 0,
      html = "";
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 1800000) return [];
        html += decoder.decode(value, { stream: true });
      }
    } finally {
      await reader.cancel().catch(() => {});
    }
    html += decoder.decode();
    if (list) return readLinks(html, "playlist");
    const label = readPageTitle(html);
    return label ? [{ kind: "ph", value: id, label }] : [];
  } catch {
    return [];
  }
}
