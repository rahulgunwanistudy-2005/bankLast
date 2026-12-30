import * as v from "valibot";
import type { Confirmation, Route } from "../../../engine/order.ts";
import type { Bill } from "../../../engine/types.ts";
import type { SiteId } from "../../origins.ts";

export interface AskedRequest {
  handle: string;
  site: SiteId;
}

export interface StoppedPayment {
  payee: string;
  pence: number;
}

export interface BankAnswer {
  reference: string;
  at: string;
  stopped: StoppedPayment[];
}

export interface State {
  /** The labelled made-up household. */
  example: boolean;
  names: { his: string; hers: string };
  account: "sole" | "joint" | null;
  bankId: string | null;
  route: Route;
  bills: Bill[];
  unread: number;
  /** Requests we have handed to companies, by bill id, or "bank". */
  asked: Record<string, AskedRequest>;
  confirmations: Record<string, Confirmation & { reference?: string }>;
  bankAnswer: BankAnswer | null;
  goAhead: boolean;
  /** Something she said means the bank should be told straight away. */
  urgent: boolean;
}

export const EMPTY: State = {
  example: false,
  names: { his: "", hers: "" },
  account: null,
  bankId: null,
  route: "direct",
  bills: [],
  unread: 0,
  asked: {},
  confirmations: {},
  bankAnswer: null,
  goAhead: false,
  urgent: false,
};

const KEY = "bank-last-1";
const Saved = v.looseObject({ bills: v.array(v.looseObject({ id: v.string() })), asked: v.looseObject({}) });

/** Holds what is on the page. It lives on this device only, so a reload loses nothing. */
class Store {
  #state: State = EMPTY;
  #listeners = new Set<() => void>();

  constructor() {
    try {
      const saved: unknown = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? "null");
      if (v.is(Saved, saved)) this.#state = { ...EMPTY, ...(saved as unknown as State) };
    } catch {
      // Storage can be blocked or damaged. Start fresh.
    }
  }

  get = (): State => this.#state;

  set = (change: Partial<State>): void => {
    this.#state = { ...this.#state, ...change };
    try {
      if (this.#state === EMPTY) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, JSON.stringify(this.#state));
    } catch {
      // The page still works; it just won't survive a reload.
    }
    for (const listener of this.#listeners) listener();
  };

  reset = (): void => {
    this.set(EMPTY);
    try {
      localStorage.removeItem(KEY);
    } catch {
      // Nothing was saved.
    }
  };

  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };
}

export const store = new Store();
