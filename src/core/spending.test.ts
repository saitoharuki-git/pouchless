import { describe, expect, it } from "vitest";
import { buyCan, canPriceSetting, computeSpending, parseCanPrice, type Purchase } from "./index";

const tokyo = "Asia/Tokyo";
const fourAm = { hours: 4, minutes: 0 };
const clockAt = (now: string) => ({ now: new Date(now), dayStart: fourAm, timeZone: tokyo });

const purchase = (id: string, timestamp: string, price: number): Purchase => ({
  id,
  timestamp: new Date(timestamp),
  price,
});

describe("Spending on Pouches", () => {
  it("starts from zero with no Purchases", () => {
    expect(computeSpending([], clockAt("2026-12-02T12:00:00+09:00"))).toMatchObject({
      total: 0,
      cans: 0,
      thisMonth: 0,
    });
  });

  it("adds up the price of every Purchase and counts the Cans", () => {
    const purchases = [
      purchase("a", "2026-10-15T12:00:00+09:00", 490),
      purchase("b", "2026-11-20T12:00:00+09:00", 490),
      purchase("c", "2026-12-01T12:00:00+09:00", 520),
    ];

    expect(computeSpending(purchases, clockAt("2026-12-02T12:00:00+09:00"))).toMatchObject({
      total: 1500,
      cans: 3,
    });
  });
});

describe("Spending this month", () => {
  // December 2026 starts at 4am on 2026-12-01 Tokyo time, the day-start time.
  const purchases = [
    purchase("nov-30", "2026-11-30T12:00:00+09:00", 490),
    purchase("1am-dec-1", "2026-12-01T01:00:00+09:00", 500),
    purchase("just-before-4am", "2026-12-01T03:59:59+09:00", 510),
    purchase("4am-dec-1", "2026-12-01T04:00:00+09:00", 520),
    purchase("dec-2", "2026-12-02T12:00:00+09:00", 530),
  ];

  it("counts a Purchase before the day-start time on the 1st toward the previous month", () => {
    expect(computeSpending(purchases, clockAt("2026-12-02T12:00:00+09:00")).thisMonth).toBe(
      520 + 530,
    );
  });

  it("is still the previous month just before the day-start time on the 1st", () => {
    expect(computeSpending(purchases, clockAt("2026-12-01T03:59:59+09:00")).thisMonth).toBe(
      490 + 500 + 510,
    );
  });

  it("uses the day-start time in effect", () => {
    const clock = { ...clockAt("2026-12-02T12:00:00+09:00"), dayStart: { hours: 0, minutes: 30 } };

    expect(computeSpending(purchases, clock).thisMonth).toBe(500 + 510 + 520 + 530);
  });
});

describe("The list of Purchases", () => {
  it("is newest first, each with its Day and price", () => {
    const purchases = [
      purchase("b", "2026-12-01T01:00:00+09:00", 490),
      purchase("c", "2026-12-02T12:00:00+09:00", 520),
      purchase("a", "2026-11-20T12:00:00+09:00", 490),
    ];

    expect(computeSpending(purchases, clockAt("2026-12-02T13:00:00+09:00")).purchases).toEqual([
      { id: "c", day: "2026-12-02", price: 520 },
      { id: "b", day: "2026-11-30", price: 490 },
      { id: "a", day: "2026-11-20", price: 490 },
    ]);
  });
});

describe("The Can Price setting", () => {
  it("is €4.90 when unset", () => {
    expect(canPriceSetting(undefined)).toBe(490);
  });

  it("is the saved price when set", () => {
    expect(canPriceSetting(525)).toBe(525);
  });
});

describe("Reading a Can Price the user typed", () => {
  it.each([
    ["4.90", 490],
    ["4.9", 490],
    ["5", 500],
    ["0.01", 1],
    [" 12.34 ", 1234],
    ["4,90", 490],
  ])("accepts %j as %i cents", (text, cents) => {
    expect(parseCanPrice(text)).toBe(cents);
  });

  it.each(["", "0", "0.00", "-4.90", "4.905", "4.", ".5", "abc", "4.9e1", "1,000.00", "100000"])(
    "rejects %j",
    (text) => {
      expect(parseCanPrice(text)).toBeNull();
    },
  );
});

describe("Buying a Can", () => {
  const morning = clockAt("2026-12-02T09:00:00+09:00");
  const evening = clockAt("2026-12-02T20:00:00+09:00");

  it("records a Purchase at now and the current Can Price", () => {
    expect(buyCan("a", canPriceSetting(undefined), morning)).toEqual({
      id: "a",
      timestamp: morning.now,
      price: 490,
    });
  });

  it("applies a Can Price change only to Cans bought after it", () => {
    const first = buyCan("a", 490, morning);
    const second = buyCan("b", 550, evening);

    expect(computeSpending([first, second], evening)).toMatchObject({
      total: 1040,
      cans: 2,
      purchases: [
        { id: "b", day: "2026-12-02", price: 550 },
        { id: "a", day: "2026-12-02", price: 490 },
      ],
    });
  });

  it("takes a deleted Purchase out of the totals", () => {
    const purchases = [buyCan("a", 490, morning), buyCan("b", 550, evening)];
    const kept = purchases.filter((purchase) => purchase.id !== "a");

    expect(computeSpending(kept, evening)).toMatchObject({ total: 550, cans: 1, thisMonth: 550 });
  });
});
