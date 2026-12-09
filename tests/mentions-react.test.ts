// @vitest-environment jsdom
import * as React from "react";
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import {
  CMSEditor,
  type EditorInstance,
} from "../packages/editor-react/src/index";
import { createDocument } from "cms-editor-core";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

it("uses the latest React search callback without remounting or losing draft text", async () => {
  Object.defineProperty(HTMLElement.prototype, "showPopover", {
    configurable: true,
    value() {},
  });
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const initial = createDocument();
  const ready: EditorInstance[] = [];
  const first = vi.fn(() => [{ id: "old", label: "이전" }]);
  const latest = vi.fn(() => [{ id: "new", label: "김민지" }]);
  const render = (search: typeof first) =>
    root.render(
      React.createElement(CMSEditor, {
        document: initial,
        variant: "comment",
        mentions: [{ type: "person", trigger: "@", label: "사람", search }],
        onReady: (editor) => ready.push(editor),
      }),
    );
  try {
    act(() => render(first));
    const editor = ready[0];
    vi.spyOn(editor.view, "coordsAtPos").mockReturnValue({
      left: 20,
      right: 20,
      top: 100,
      bottom: 120,
    });
    vi.spyOn(
      editor.view.dom.parentElement!,
      "getBoundingClientRect",
    ).mockReturnValue(new DOMRect(0, 0, 400, 500));
    editor.view.setProps({ handleScrollToSelection: () => true });
    await act(async () => {
      editor.view.dispatch(editor.view.state.tr.insertText("@"));
    });
    expect(first).toHaveBeenCalledTimes(1);
    act(() => render(latest));
    await act(async () => {
      editor.view.dispatch(editor.view.state.tr.insertText("김"));
    });
    expect(ready).toHaveLength(1);
    expect(latest).toHaveBeenCalledWith(
      "김",
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(host.querySelector('[role="option"]')?.textContent).toBe("@김민지");
    expect(editor.view.state.doc.textContent).toBe("@김");
  } finally {
    act(() => root.unmount());
  }
});
