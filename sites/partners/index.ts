import type { Partner } from "../../partner-kit/config.ts";
import larkmoorEnergy from "./larkmoor-energy.ts";
import osierStreetHomes from "./osier-street-homes.ts";
import pennantValeBank from "./pennant-vale-bank.ts";

export const PARTNERS = [
  larkmoorEnergy,
  osierStreetHomes,
  pennantValeBank,
] as const satisfies readonly Partner[];

export type TransferSite = Extract<(typeof PARTNERS)[number], { kind: "transfer" }>;

/** The published name of a site's agent network, such as "larkmoor_energy". */
export const networkName = (id: string): string => id.replaceAll("-", "_");
