import { en, type TranslationKey } from "@/i18n/en";

/** Maps a database rule violation (raised as an UPPER_SNAKE code) to a translated message key. */
export function errorKey(error: unknown): TranslationKey {
  const message = error instanceof Error ? error.message : typeof error === "object" && error !== null && "message" in error ? String((error as { message: unknown }).message) : "";
  const code = /[A-Z][A-Z_]{3,}/.exec(message)?.[0];
  const key = `error.${code ?? ""}`;
  return key in en ? (key as TranslationKey) : "common.error";
}

export class ServiceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ServiceError";
  }
}

export function unwrap<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new ServiceError(result.error.message);
  return result.data as T;
}
