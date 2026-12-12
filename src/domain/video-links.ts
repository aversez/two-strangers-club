import { parse, type DefaultTreeAdapterMap } from "parse5";
import { cleanTitle, source, type External } from "./playlist";
type Element = DefaultTreeAdapterMap["element"];
type Node = DefaultTreeAdapterMap["node"];
function attr(el: Element, key: string) {
  return el.attrs.find((a) => a.name === key)?.value ?? "";
}
function* nodes(root: Node): Generator<Element> {
  const stack = [root];
  while (stack.length) {
    const current = stack.pop()!;
    if ("tagName" in current) {
      if (
        ["script", "style", "noscript", "template", "iframe"].includes(
          current.tagName,
        )
      )
        continue;
      yield current;
    }
    if ("childNodes" in current) {
      for (let i = current.childNodes.length - 1; i >= 0; i--)
        stack.push(current.childNodes[i]!);
    }
  }
}

function title(a: Element) {
  const explicit = attr(a, "title") || attr(a, "aria-label");
  if (explicit) return cleanTitle(explicit);
  let name = "",
    alt = "";
  for (const item of nodes(a)) {
    if (item.tagName === "img") alt = attr(item, "alt");
    for (const c of item.childNodes)
      if (c.nodeName === "#text" && "value" in c) name += " " + c.value;
    if (name.length > 150) break;
  }
  return cleanTitle(name || alt).replace(/^\d+:\d+(?::\d+)?$/, "");
}

// Parse inert markup, never insert a third-party document in the game.
export function readLinks(html: string, mode: "clipboard" | "playlist") {
  if (html.length > 1800000) return [];
  const doc = parse(html);
  let root: Node = doc;
  if (mode === "playlist") {
    const candidates = [...nodes(doc)].filter((el) =>
      ["ul", "ol", "div", "section"].includes(el.tagName),
    );
    const area =
      candidates.find((el) =>
        [attr(el, "id"), ...attr(el, "class").split(/\s+/)].some((name) =>
          /^(?:playlist(?:videos?|videolist|items|list)|[a-z]*playlistvideos?|videoPlaylist|videosPlaylist)$/i.test(
            name.replace(/[-_]/g, ""),
          ),
        ),
      ) ??
      candidates.find((el) =>
        /^(?:playlist(?:container|content|wrapper)?|videoSearchResult)$/i.test(
          attr(el, "id").replace(/[-_]/g, ""),
        ),
      );
    if (!area) return [];
    root = area;
  }
  const clips = new Map<string, External>();
  for (const el of nodes(root)) {
    if (el.tagName !== "a") continue;
    const href = attr(el, "href");
    if (!href || href.length > 2048) continue;
    let clip;
    try {
      clip = source(
        mode === "clipboard"
          ? href
          : new URL(href, "https://www.pornhub.com/").href,
        true,
      );
    } catch {
      continue;
    }
    if (
      clip.kind !== "ph" &&
      !(mode === "clipboard" && clip.kind === "youtube")
    )
      continue;
    const key = clip.kind + ":" + clip.value;
    const label = title(el);
    if (!clips.has(key) || (!clips.get(key)?.label && label))
      clips.set(key, label ? { ...clip, label } : clip);
    if (clips.size > 14) break;
  }
  return [...clips.values()];
}
export function readPageTitle(html: string) {
  const doc = parse(html);
  for (const el of nodes(doc)) {
    if (el.tagName === "meta" && attr(el, "property") === "og:title") {
      const name = cleanTitle(
        attr(el, "content").replace(/\s*[-|]\s*Pornhub.*$/i, ""),
      );
      return /(?:access denied|age verification|sign in|captcha|page not found|not available|^pornhub$)/i.test(
        name,
      )
        ? ""
        : name;
    }
  }
  return "";
}
