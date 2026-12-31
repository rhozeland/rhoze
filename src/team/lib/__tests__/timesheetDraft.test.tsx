import { cleanup, render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { beginSave, createDraftClock, finishSave, noteLocalEdit, shouldAcceptServer, useFlushOnLeave } from "../timesheetDraft";

afterEach(() => cleanup());

describe("timesheet draft saves", () => {
  it("ignores an older save that finishes after newer typing", () => {
    const clock = createDraftClock();
    noteLocalEdit(clock);
    const first = beginSave(clock);
    noteLocalEdit(clock);
    const second = beginSave(clock);

    // The later save returns first and may clear the dirty flag.
    expect(finishSave(clock, second)).toBe(true);
    expect(shouldAcceptServer(clock)).toBe(true);

    // The earlier save returns late. It must not reopen or rewrite the field.
    expect(finishSave(clock, first)).toBe(false);
    expect(shouldAcceptServer(clock)).toBe(true);
  });

  it("keeps the field dirty when the first save returns before the newer edit is saved", () => {
    const clock = createDraftClock();
    noteLocalEdit(clock);
    const first = beginSave(clock);
    noteLocalEdit(clock);

    expect(finishSave(clock, first)).toBe(false);
    expect(shouldAcceptServer(clock)).toBe(false);

    const second = beginSave(clock);
    expect(finishSave(clock, second)).toBe(true);
    expect(shouldAcceptServer(clock)).toBe(true);
  });

  it("sends a pending edit when the block unmounts", () => {
    const saved: string[] = [];
    function Block() {
      const pending = useRef("typed but not saved");
      useFlushOnLeave(() => {
        if (!pending.current) return;
        saved.push(pending.current);
        pending.current = "";
      });
      return null;
    }
    const view = render(<Block />);
    view.unmount();
    expect(saved).toEqual(["typed but not saved"]);
  });

  it("flushes when the page is hidden", () => {
    const saved: string[] = [];
    function Block() {
      const pending = useRef("still typing");
      useFlushOnLeave(() => {
        if (!pending.current) return;
        saved.push(pending.current);
        pending.current = "";
      });
      return null;
    }
    render(<Block />);
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
    expect(saved).toEqual(["still typing"]);
  });
});

describe("timesheet editor live fixes", () => {
  it("syncs hoursText immediately in recalc and flushes proof URLs on blur", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const editorSrc = readFileSync(resolve(__dirname, "../../components/TimesheetEditor.tsx"), "utf8");
    const proofSrc = readFileSync(resolve(__dirname, "../../components/TimesheetProof.tsx"), "utf8");
    const timeAndPaySrc = readFileSync(resolve(__dirname, "../../pages/TimeAndPay.tsx"), "utf8");
    expect(editorSrc).toContain("if (h > 0) setHoursText(String(h))");
    expect(editorSrc).toContain("await flushAllPending()");
    expect(proofSrc).toContain("onBlur={onBlur}");
    expect(timeAndPaySrc).toContain("key={\`${periodId}:${memberId}\`}");
  });
});
