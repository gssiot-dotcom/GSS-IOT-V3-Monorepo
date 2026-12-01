import type { MonitoringNodeStateRecord, MonitoringStatus } from "@gss-iot/contracts";

/**
 * Highest risk first. OFFLINE sits above SAFE because a silent node still needs attention;
 * UNCONFIGURED nodes cannot be classified, so they follow the alarming and offline groups.
 */
const severityRank: Readonly<Record<MonitoringStatus, number>> = {
  danger: 0,
  warning: 1,
  caution: 2,
  offline: 3,
  unconfigured: 4,
  safe: 5,
};

const UNKNOWN_STATUS_RANK = 6;

const nodeNumberCollator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

type SortableNodeState = Pick<MonitoringNodeStateRecord, "node" | "status">;

/** Orders node states by risk (danger at the top), then by natural node number. */
export function sortNodeStatesBySeverity<T extends SortableNodeState>(states: readonly T[]): T[] {
  return [...states].sort(
    (left, right) =>
      (severityRank[left.status] ?? UNKNOWN_STATUS_RANK) -
        (severityRank[right.status] ?? UNKNOWN_STATUS_RANK) ||
      nodeNumberCollator.compare(left.node.number, right.node.number),
  );
}
