import { execFileSync } from "node:child_process";
import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { build as esbuild } from "esbuild";
import type { Partner } from "../partner-kit/config.ts";
import { originsFor, type SiteId } from "../sites/origins.ts";
import { networkName, PARTNERS } from "../sites/partners/index.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const KIT = path.join(ROOT, "vendor/agentic-web");
const OTARI = "https://api.otari.ai/api/v1";
export const MODEL = "alibaba/qwen3.8-flash";

const origins = originsFor(process.env.WORKERS_SUBDOMAIN);
const partnerOrigins = PARTNERS.map(({ id }) => origins[id]);

interface Site {
  id: SiteId;
  brand: string;
  description: string;
  hocon: string;
  frontAgent: string;
  actions: string[];
  /** Folder with index.html, styles and fonts. */
  publicDir: string;
  entries: Record<string, string>;
  worker: string;
  /** Modules the build writes, such as the partner's configuration. */
  modules: Record<string, string>;
  router: object;
  peers: string[];
  policy: string;
  durableObject: { name: string; class_name: string };
  vars: Record<string, string>;
}

const fill = (text: string, values: Record<string, string>): string =>
  text.replace(/@([\w:-]+)@/g, (token, key: string) => {
    const value = values[key];
    if (value === undefined) throw new Error(`Nothing to put in place of ${token}`);
    return value;
  });

const policy = (rules: Record<string, string>): string =>
  Object.entries({
    "default-src": "'none'",
    "script-src": "'self'",
    // The vendored chat writes its own style element and style attributes.
    "style-src": "'self' 'unsafe-inline'",
    "font-src": "'self'",
    "img-src": "'self' data:",
    "base-uri": "'none'",
    "form-action": "'none'",
    "object-src": "'none'",
    "require-trusted-types-for": "'script'",
    "trusted-types": "agentify-website",
    ...rules,
  })
    .map(([name, value]) => `${name} ${value}`)
    .join("; ");

async function bankLast(): Promise<Site> {
  const urls = PARTNERS.map(({ id }) => [`url:${id}`, `${origins[id]}/${networkName(id)}`]);
  const hocon = await readFile(path.join(ROOT, "sites/bank-last/network.hocon"), "utf8");
  return {
    id: "bank-last",
    brand: "Bank Last",
    description:
      "Find the bills that will stop when his bank is told, move them to your name, then tell the bank.",
    hocon: fill(hocon, { ...Object.fromEntries(urls), model: MODEL }),
    frontAgent: "guide",
    actions: ["get_plan", "set_account", "prepare_move", "prepare_bank", "show_bank_first"],
    publicDir: "sites/bank-last/public",
    entries: {
      app: "sites/bank-last/src/app.tsx",
      "site-actions": "sites/bank-last/src/site-actions.ts",
    },
    worker: "sites/bank-last/worker.ts",
    modules: { "site:origins": `export default ${JSON.stringify(origins)}` },
    router: {
      base_url: `${origins["bank-last"]}/llm/v1`,
      publisher_funded: true,
      mock: false,
      byok_router: OTARI,
    },
    peers: partnerOrigins,
    policy: policy({
      // A visitor may bring a key for any provider, or a model on their own computer.
      "connect-src": `'self' https: http://localhost:* http://127.0.0.1:*`,
      "frame-src": partnerOrigins.join(" "),
      "worker-src": "'self'",
    }),
    durableObject: { name: "ALLOWANCE", class_name: "Allowance" },
    vars: {
      LLM_BASE_URL: process.env.LLM_BASE_URL ?? OTARI,
      LLM_MODEL: MODEL,
      DAILY_CALLS: "1500",
      VISITOR_CALLS: "60",
    },
  };
}

async function partnerSite(partner: Partner & { id: SiteId }): Promise<Site> {
  const network = networkName(partner.id);
  const action = partner.kind === "bank" ? "tell_us_someone_died" : "start_in_my_name";
  const hocon = await readFile(path.join(ROOT, "partner-kit/network.hocon"), "utf8");
  return {
    id: partner.id,
    brand: `${partner.name} (demo)`,
    description: `${partner.name}: help for someone whose partner has died. This is a demo company.`,
    hocon: fill(hocon, { name: partner.name, about: partner.about, network, action, model: MODEL }),
    frontAgent: `${network}_agent`,
    actions: ["get_rules", action],
    publicDir: "partner-kit/public",
    entries: {
      page: "partner-kit/src/page.tsx",
      "bridge/bridge-actions": "partner-kit/src/bridge-actions.tsx",
    },
    worker: "partner-kit/src/worker.ts",
    modules: {
      "partner:config": `export { default } from ${JSON.stringify(path.join(ROOT, "sites/partners", `${partner.id}.ts`))}`,
      "partner:callers": `export default ${JSON.stringify([origins["bank-last"]])}`,
    },
    router: { base_url: OTARI, mock: false, byok_router: OTARI },
    peers: [],
    policy: policy({ "connect-src": "'self'" }),
    durableObject: { name: "REQUESTS", class_name: "RequestStore" },
    vars: { CALLERS: origins["bank-last"] },
  };
}

function manifestFor(site: Site, network: string, queries: string[]): object {
  return {
    brand: site.brand,
    networks: [
      {
        name: network,
        front_man: site.frontAgent,
        hocon: `./${network}.network.json`,
        description: site.description,
        sample_queries: queries,
      },
    ],
    llm_router: site.router,
    allowed_peers: site.peers,
    peer_policy: {
      mode: "closed",
      deny_origins: [],
      note: "Calls only allowed_peers, after the visitor agrees.",
    },
    agent_mcp: {
      protocol: "nsdeploy-agent-mcp/v1",
      network,
      front_man: site.frontAgent,
      available: false,
      reason: "This site has no MCP server.",
    },
    linking: {
      protocol: "nsdeploy-link/v1",
      exports: [{ network, front_man: site.frontAgent, aliases: [network, site.frontAgent], url: network }],
      imports: [],
    },
    deployment: { mode: "static", self_contained_runtime: true, browser_mock: false, direct_byok: true },
    actions: {
      version: 1,
      module: site.id === "bank-last" ? "./site-actions.js" : "./bridge/bridge-actions.js",
      bridge: "./bridge/action-bridge.html",
      agentTools: site.actions,
    },
  };
}

function headersFor(site: Site, network: string): string {
  const shared = [
    "agent-manifest.json",
    `${network}.network.json`,
    "links.json",
    "agent-mcp.json",
    ".well-known/nsdeploy.json",
    ".well-known/nsdeploy-agent.json",
  ];
  const worker = "default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'";
  return [
    "/*",
    `  Content-Security-Policy: ${site.policy}`,
    "  X-Content-Type-Options: nosniff",
    "  Referrer-Policy: no-referrer",
    "  Permissions-Policy: camera=(), microphone=(), geolocation=()",
    ...shared.flatMap((file) => [`/${file}`, "  Access-Control-Allow-Origin: *"]),
    "/runtime/sandbox-worker.js",
    "  ! Content-Security-Policy",
    `  Content-Security-Policy: ${worker}`,
    "",
  ].join("\n");
}

async function buildSite(site: Site): Promise<void> {
  const out = path.join(ROOT, "dist", site.id);
  const web = path.join(out, "public");
  const network = networkName(site.id);
  await rm(out, { recursive: true, force: true });
  await mkdir(web, { recursive: true });
  await cp(path.join(ROOT, site.publicDir), web, { recursive: true });
  await cp(path.join(KIT, "runtime"), path.join(web, "runtime"), { recursive: true });

  const generated = {
    name: "generated-modules",
    setup(build: import("esbuild").PluginBuild) {
      build.onResolve({ filter: /^(site|partner):/ }, ({ path: id }) => ({
        path: id,
        namespace: "generated",
      }));
      build.onLoad({ filter: /.*/, namespace: "generated" }, ({ path: id }) => {
        const contents = site.modules[id];
        if (contents === undefined) throw new Error(`${site.id} has no module ${id}`);
        return { contents, resolveDir: ROOT };
      });
    },
  };
  const shared = {
    absWorkingDir: ROOT,
    bundle: true,
    format: "esm" as const,
    target: "es2022",
    minify: true,
    plugins: [generated],
    logLevel: "warning" as const,
  };
  await esbuild({
    ...shared,
    entryPoints: Object.entries(site.entries).map(([outName, input]) => ({ in: input, out: outName })),
    outdir: web,
    splitting: true,
    jsx: "automatic",
    jsxImportSource: "preact",
    external: ["./runtime/*"],
  });
  await esbuild({
    ...shared,
    entryPoints: [site.worker],
    outfile: path.join(out, "worker.js"),
    minify: false,
    external: ["cloudflare:workers"],
  });

  const hocon = path.join(web, `${network}.hocon`);
  await writeFile(hocon, site.hocon);
  const manifest = path.join(web, "agent-manifest.json");
  const queries = [...(/"sample_queries": \[([^\]]*)\]/.exec(site.hocon)?.[1]?.matchAll(/"([^"]+)"/g) ?? [])];
  await writeFile(
    manifest,
    JSON.stringify(
      manifestFor(
        site,
        network,
        queries.map((match) => match[1] ?? ""),
      ),
      null,
      2,
    ),
  );
  try {
    const report = execFileSync(
      "node",
      [path.join(KIT, "scripts/build_network.mjs"), hocon, "--manifest", manifest],
      {
        encoding: "utf8",
      },
    );
    if (process.argv.includes("--verbose")) console.log(report);
  } catch (error) {
    throw new Error(`${site.id}: ${(error as { stdout?: string; stderr?: string }).stdout ?? error}`);
  }
  if (site.id !== "bank-last") {
    const html = path.join(web, "index.html");
    const partner = PARTNERS.find(({ id }) => id === site.id);
    await writeFile(
      html,
      fill(await readFile(html, "utf8"), { name: partner?.name ?? "", heading: partner?.heading ?? "" }),
    );
    await cp(path.join(ROOT, "sites/partners", `${site.id}.css`), path.join(web, "theme.css"));
  }
  await writeFile(path.join(web, "_headers"), headersFor(site, network));
  await writeFile(
    path.join(out, "wrangler.json"),
    JSON.stringify(
      {
        name: site.id,
        main: "worker.js",
        no_bundle: true,
        compatibility_date: "2026-12-01",
        workers_dev: true,
        assets: { directory: "public", binding: "ASSETS", run_worker_first: ["/api/*", "/llm/*"] },
        durable_objects: { bindings: [site.durableObject] },
        migrations: [{ tag: "v1", new_sqlite_classes: [site.durableObject.class_name] }],
        observability: { enabled: true },
        vars: site.vars,
      },
      null,
      2,
    ),
  );
}

export async function build(): Promise<void> {
  const sites = [await bankLast(), ...(await Promise.all(PARTNERS.map(partnerSite)))];
  await Promise.all(sites.map(buildSite));
  console.log(
    `Built ${(await readdir(path.join(ROOT, "dist"))).filter((name) => !name.startsWith(".")).join(", ")}`,
  );
}

if (import.meta.main) await build();
