export type External = {
  kind: "youtube" | "playlist" | "direct" | "web";
  value: string;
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
    /^(?:(?:www|music|m)\.)?(?:youtube\.com|youtu\.be)\//i.test(raw)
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
export function batch(input: string, web = false) {
  if (input.includes("#EXT-X-")) throw Error("LINK");
  const lines = input
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter((x) => x && !x.startsWith("#"));
  if (!lines.length || input.length > 32000) throw Error("LIMIT");
  const result = lines.map((line) => source(line, lines.length > 1, web));
  if (result.length > 1 && result.some((r) => r.kind === "playlist"))
    throw Error("LINK");
  return result;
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
