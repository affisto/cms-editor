// @vitest-environment jsdom
import * as React from "react";
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { TextSelection } from "prosemirror-state";
import {
  CMSEditor,
  type EditorInstance,
} from "../packages/editor-react/src/index";
import { createDocument, type EditorSize } from "cms-editor-core";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

it("applies the React size prop live without remounting or clearing the draft and undo history", () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host),
    initial = createDocument();
  const ready: EditorInstance[] = [],
    changed = vi.fn();
  const render = (size?: EditorSize) =>
    root.render(
      React.createElement(CMSEditor, {
        document: initial,
        variant: "comment",
        size,
        onChange: changed,
        onReady: (editor) => ready.push(editor),
      }),
    );
  try {
    act(() => render("sm"));
    const editor = ready[0];
    editor.view.setProps({ handleScrollToSelection: () => true });
    act(() => editor.view.dispatch(editor.view.state.tr.insertText("초안")));
    editor.view.dispatch(
      editor.view.state.tr.setSelection(
        TextSelection.create(editor.view.state.doc, 1, 3),
      ),
    );
    const selection = editor.view.state.selection,
      content = editor.view.dom;
    changed.mockClear();
    for (const size of ["lg", "md", undefined] satisfies (
      | EditorSize
      | undefined
    )[]) {
      act(() => render(size));
      expect(ready).toHaveLength(1);
      expect(editor.view.dom).toBe(content);
      expect(editor.view.state.selection).toBe(selection);
      expect(editor.view.state.doc.textContent).toBe("초안");
      expect(changed).not.toHaveBeenCalled();
    }
    act(() => editor.undo());
    expect(editor.view.state.doc.textContent).toBe("");
    act(() => editor.redo());
    expect(editor.view.state.doc.textContent).toBe("초안");
  } finally {
    act(() => root.unmount());
    host.remove();
  }
});
