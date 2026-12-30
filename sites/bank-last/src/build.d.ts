declare module "site:origins" {
  const origins: Record<import("../../origins.ts").SiteId, string>;
  export default origins;
}
