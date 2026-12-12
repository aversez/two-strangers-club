const BASE_URL = "https://api.venice.ai/api/v1";
export const VENICE_MODEL = "zai-org-glm-5-2";

type Message = { role: "system" | "user"; content: string };

export function createVeniceClient() {
  const key = process.env["VENICE_API_KEY"]?.trim();
  if (!key) return null;

  return {
    async complete(messages: Message[], maxTokens: number): Promise<string> {
      const response = await fetch(BASE_URL + "/chat/completions", {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(35_000),
        headers: {
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: VENICE_MODEL,
          messages,
          stream: false,
          max_tokens: maxTokens,
        }),
      });
      if (!response.ok) {
        const blocked =
          response.headers?.get("x-openai-site-blocked") === "true";
        throw new Error(
          blocked ? "NETWORK_BLOCKED" : "VENICE_HTTP_" + response.status,
        );
      }
      const result = (await response.json()) as {
        choices?: { message?: { content?: unknown } }[];
      };
      const content = result.choices?.[0]?.message?.content;
      if (typeof content !== "string" || !content.trim()) {
        throw new Error("VENICE_EMPTY_REPLY");
      }
      return content.trim();
    },
  };
}

export async function checkVenice() {
  const client = createVeniceClient();
  if (!client) throw new Error("VENICE_MISSING");
  const reply = await client.complete(
    [{ role: "user", content: "Reply with only the word OK." }],
    128,
  );
  if (!/^OK[.!]?$/i.test(reply)) throw new Error("VENICE_UNEXPECTED_REPLY");
  return "OK";
}
