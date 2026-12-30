import { PARTNERS } from "./partners/index.ts";

export type SiteId = "bank-last" | (typeof PARTNERS)[number]["id"];

const SITE_IDS: readonly SiteId[] = ["bank-last", ...PARTNERS.map(({ id }) => id)];
export const LOCAL_PORT = 4100;

/**
 * Every site has its own origin. Locally, partners use another host name than Bank Last, because
 * the agent runtime keeps local model keys in a cookie that every port on one host can read.
 */
export function originsFor(workersSubdomain: string | undefined): Record<SiteId, string> {
  const entries = SITE_IDS.map((id, index) => {
    if (workersSubdomain) return [id, `https://${id}.${workersSubdomain}.workers.dev`];
    const host = id === "bank-last" ? "127.0.0.1" : "localhost";
    return [id, `http://${host}:${LOCAL_PORT + index}`];
  });
  return Object.fromEntries(entries);
}
