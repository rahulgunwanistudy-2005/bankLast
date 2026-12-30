declare module "partner:config" {
  const partner: import("../config.ts").Partner;
  export default partner;
}

declare module "partner:callers" {
  /** The exact origins that may ask this company to open its window. */
  const callers: string[];
  export default callers;
}
