import { HANDLE } from "./record.ts";

/** 128 random bits. Knowing the handle is what lets a site read a request's status. */
export function newHandle(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

export const isHandle = (value: unknown): value is string => typeof value === "string" && HANDLE.test(value);

/** The private field that carries this company's handle. Each company can read only its own. */
export const handleField = (partnerId: string): string => `${partnerId.replaceAll("-", "_")}_handle`;
