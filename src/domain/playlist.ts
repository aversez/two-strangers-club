export type External = {
  kind: "youtube" | "playlist" | "direct" | "web" | "ph" | "phList";
  value: string;
  label?: string;
};
export type Media = File | External;
export type Round = {
  title: string;
  seconds: number;
  file?: Media | undefined;
  sync?: boolean;
};
export const isId = (s: string) => /^[a-zA-Z0-9_-]{11}$/.test(s);
export function source(input: string, single = false, web = false): External {
  const raw = input.trim();
  const u = new URL(
    /^(?:(?:www|music|m)\.)?(?:youtube\.com|youtu\.be|pornhub\.com)\//i.test(
      raw,
    )
      ? "https://" + raw
      : raw,
  );
  if (
    u.protocol !== "https:" ||
    u.username ||
    u.password ||
    u.port ||
    input.length > 2048
  )
    throw Error("LINK");
  const host = u.hostname;
  if (/^(?:(?:www|m|[a-z]{2})\.)?pornhub\.com$/i.test(host)) {
    const list = u.pathname.match(/^\/playlist\/(\d{1,15})\/?$/)?.[1];
    if (list) return { kind: "phList", value: list };
    const id =
      u.pathname === "/view_video.php"
        ? u.searchParams.get("viewkey")
        : u.pathname.match(/^\/embed\/([a-zA-Z0-9_-]+)\/?$/)?.[1];
    if (!id || !/^[a-zA-Z0-9_-]{5,40}$/.test(id)) throw Error("LINK");
    return { kind: "ph", value: id };
  }
  if (
    [
      "youtube.com",
      "www.youtube.com",
      "music.youtube.com",
      "m.youtube.com",
      "www.youtube-nocookie.com",
      "youtu.be",
    ].includes(host)
  ) {
    const list = u.searchParams.get("list");
    if (
      (u.pathname === "/playlist" ||
        u.pathname === "/embed/videoseries" ||
        u.pathname === "/watch" ||
        host === "youtu.be") &&
      (!single || (u.pathname !== "/watch" && host !== "youtu.be")) &&
      list &&
      /^[a-zA-Z0-9_-]{10,80}$/.test(list)
    )
      return { kind: "playlist", value: list };
    const id =
      host === "youtu.be"
        ? u.pathname.slice(1)
        : u.pathname === "/watch"
          ? u.searchParams.get("v")
          : u.pathname.match(
              /^\/(?:shorts|embed|live)\/([a-zA-Z0-9_-]+)$/,
            )?.[1];
    if (!id || !isId(id)) throw Error("LINK");
    return { kind: "youtube", value: id };
  }
  if (
    !/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(host) ||
    /\.(local|internal|localhost|home|lan)$/i.test(host)
  )
    throw Error("LINK");
  if (!/[.](mp4|webm|mov|m4v|ogv)$/i.test(u.pathname)) {
    if (web) return { kind: "web", value: u.href };
    throw Error("LINK");
  }
  u.hash = "";
  return { kind: "direct", value: u.href };
}
export function cleanTitle(text: string) {
  return text
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100)
    .replace(/[\ud800-\udbff]$/, "");
}

export function clipTitle(file: Media) {
  let name = "";
  if (file instanceof File) name = file.name;
  else if (file.label) return cleanTitle(file.label);
  else if (file.kind === "direct" || file.kind === "web") {
    try {
      name = decodeURIComponent(
        new URL(file.value).pathname.split("/").filter(Boolean).at(-1) ?? "",
      );
    } catch {
      return "";
    }
  }
  name = name.replace(/\.(mp4|webm|mov|m4v|ogv|mkv|avi)$/i, "");
  if (/^(?:[0-9]+|[a-z0-9_-]{32,})$/i.test(name) || /[?&#=]/.test(name))
    return "";
  return cleanTitle(name.replace(/[_-]+/g, " "));
}

export function batch(input: string, web = false, base?: string) {
  if (input.length > 32000 || /#EXT-X-/i.test(input)) throw Error("LINK");
  const items: Array<{ url: string; label: string }> = [];
  let label = "";
  for (const entry of input.split(/\r?\n/)) {
    const line = entry.trim();
    if (/^#EXTINF:/i.test(line)) {
      label = cleanTitle(line.match(/^#EXTINF:[^,]*,(.*)$/i)?.[1] ?? "");
      continue;
    }
    if (!line || line.startsWith("#")) continue;
    const url =
      base && !/^(?:https?:|(?:www\.)?youtube\.com\/|youtu\.be\/)/i.test(line)
        ? new URL(line, base).href
        : line;
    items.push({ url, label });
    label = "";
  }
  if (!items.length) throw Error("LIMIT");
  const result = items.map(({ url, label }) => {
    const clip = source(url, items.length > 1, web);
    return label ? { ...clip, label } : clip;
  });
  if (
    result.length > 1 &&
    result.some((r) => r.kind === "playlist" || r.kind === "phList")
  )
    throw Error("LINK");
  return result;
}

export function listAddress(input: string) {
  const line = input.trim();
  if (!/^https:\/\/\S+$/i.test(line)) return;
  const item = source(line, false, true);
  if (
    item.kind === "web" &&
    /\.(?:m3u8?|txt)$/i.test(new URL(item.value).pathname)
  )
    return item.value;
  return undefined;
}

export async function remoteList(url: string) {
  const address = listAddress(url);
  if (!address) throw Error("LINK");
  // Only from the visitor's browser, with CORS, without cookies or redirects.
  const response = await fetch(address, {
    credentials: "omit",
    mode: "cors",
    referrerPolicy: "no-referrer",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok || !response.body) throw Error("LINK");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let raw = "",
    size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 32000) throw Error("LIMIT");
      raw += decoder.decode(value, { stream: true });
    }
    const items = batch(raw + decoder.decode(), false, address);
    if (items.some((x) => x.kind === "phList")) throw Error("LINK");
    return items;
  } finally {
    await reader.cancel().catch(() => {});
  }
}

export async function videoName(id: string) {
  if (!isId(id)) return "";
  try {
    const query = new URLSearchParams({
      format: "json",
      url: "https://www.youtube.com/watch?v=" + id,
    });
    const result = await fetch("https://www.youtube.com/oembed?" + query, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
      signal: AbortSignal.timeout(5500),
    });
    if (!result.ok) return "";
    const data = await result.json();
    return typeof data?.title === "string" ? cleanTitle(data.title) : "";
  } catch {
    return "";
  }
}

export function merge(rows: Round[], files: Media[], seconds: number) {
  const last = rows.reduce((n, r, i) => (r.title.trim() || r.file ? i : n), -1);
  const out = rows.slice(0, last + 1);
  let i = 0;
  for (const file of files) {
    while (out[i]?.file) i++;
    if (i >= 14) throw Error("LIMIT");
    out[i] = { ...(rows[i] ?? { title: "", seconds }), file, sync: true };
    i++;
  }
  return out;
}
