import { dayOf, type Day } from "./day";
import type { Clock } from "./index";

/** The record that one Can was bought at a moment and price. */
export type Purchase = {
  id: string;
  timestamp: Date;
  /** What the Can cost, in euro cents: a whole number of at least 1. */
  price: number;
};

export type Spending = {
  /** Spent on every Purchase, in euro cents. */
  total: number;
  /** How many Cans were bought. */
  cans: number;
  /** Spent on Purchases in the calendar month of today, in euro cents. */
  thisMonth: number;
  /** Every Purchase, newest first. */
  purchases: PurchaseRecord[];
};

/** A Purchase as listed: the Day it was bought on and what it cost. */
export type PurchaseRecord = { id: string; day: Day; price: number };

/** The Can Price when the user hasn't chosen one: €4.90. */
const defaultCanPrice = 490;

/** The most a Can Price may be, in euro cents: €9,999.99, well past any real Can. */
const maxCanPrice = 999_999;

/** The Can Price in effect, in euro cents: the saved one, or €4.90 when none is saved. */
export function canPriceSetting(saved: number | undefined): number {
  return saved ?? defaultCanPrice;
}

/** Whether `value` is a price in euro cents: a whole number from 1 cent up to the maximum. */
export function isPrice(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 1 && (value as number) <= maxCanPrice;
}

/**
 * Reads a Can Price the user typed in euro, e.g. "4.90" or "4,90", as euro
 * cents. Returns null unless it is a positive amount with at most 2 decimals.
 */
export function parseCanPrice(text: string): number | null {
  const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(text.trim());
  if (match === null) return null;
  const [, euros, cents = ""] = match;
  const price = Number(euros) * 100 + Number(cents.padEnd(2, "0"));
  return isPrice(price) ? price : null;
}

/** A Purchase of one Can, bought at `clock.now` for `canPrice` euro cents. */
export function buyCan(id: string, canPrice: number, clock: Pick<Clock, "now">): Purchase {
  return { id, timestamp: clock.now, price: canPrice };
}

/** What the user has spent on Pouches, as of `clock.now`. */
export function computeSpending(purchases: readonly Purchase[], clock: Clock): Spending {
  const month = monthOf(dayOf(clock.now, clock));
  let total = 0;
  let thisMonth = 0;
  for (const purchase of purchases) {
    total += purchase.price;
    if (monthOf(dayOf(purchase.timestamp, clock)) === month) thisMonth += purchase.price;
  }
  const listed = purchases
    .toSorted((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
    .map((purchase) => ({
      id: purchase.id,
      day: dayOf(purchase.timestamp, clock),
      price: purchase.price,
    }));
  return { total, cans: purchases.length, thisMonth, purchases: listed };
}

/** The calendar month of a Day, e.g. "2026-12". */
const monthOf = (day: Day): string => day.slice(0, 7);
