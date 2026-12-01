import type { MonitoringStatus } from "@gss-iot/contracts";
import { describe, expect, it } from "vitest";

import { sortNodeStatesBySeverity } from "../features/monitoring/node-state-order";

function state(number: string, status: MonitoringStatus) {
  return { node: { number }, status };
}

describe("sortNodeStatesBySeverity", () => {
  it("puts the most dangerous nodes at the top and safe nodes at the bottom", () => {
    const sorted = sortNodeStatesBySeverity([
      state("101", "safe"),
      state("102", "unconfigured"),
      state("103", "caution"),
      state("104", "offline"),
      state("105", "danger"),
      state("106", "warning"),
    ]);

    expect(sorted.map((item) => item.status)).toEqual([
      "danger",
      "warning",
      "caution",
      "offline",
      "unconfigured",
      "safe",
    ]);
  });

  it("orders nodes with the same severity by natural node number", () => {
    const sorted = sortNodeStatesBySeverity([
      state("236", "danger"),
      state("20", "danger"),
      state("D-10", "safe"),
      state("D-9", "safe"),
      state("100", "danger"),
    ]);

    expect(sorted.map((item) => item.node.number)).toEqual(["20", "100", "236", "D-9", "D-10"]);
  });

  it("returns a new array without mutating the realtime cache", () => {
    const input = [state("2", "safe"), state("1", "danger")];
    const sorted = sortNodeStatesBySeverity(input);

    expect(sorted).not.toBe(input);
    expect(input.map((item) => item.node.number)).toEqual(["2", "1"]);
  });
});
