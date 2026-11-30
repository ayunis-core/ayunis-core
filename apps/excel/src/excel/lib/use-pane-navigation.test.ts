import { describe, expect, it, vi } from "vitest";
import { createPaneNavigation } from "@/excel/lib/use-pane-navigation";

describe("createPaneNavigation", () => {
  it("uses fresh draft revisions and ignores starts from a view that was left", () => {
    const select = vi.fn();
    const navigation = createPaneNavigation(select);

    navigation.showHistory();
    navigation.openPreparedThread(0, "stale-thread");
    navigation.newChat();
    navigation.openPreparedThread(0, "older-thread");
    navigation.openPreparedThread(1, "current-thread");

    expect(select.mock.calls.map(([view]) => view)).toEqual([
      { kind: "history" },
      { kind: "new", revision: 1 },
      { kind: "thread", threadId: "current-thread" },
    ]);
  });
});
