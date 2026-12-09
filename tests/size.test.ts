// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { TextSelection } from "prosemirror-state";
import { createEditor } from "../packages/editor-core/src/editor";
import {
  createDocument,
  renderHTML,
  textBlock,
  type EditorSize,
} from "../packages/editor-core/src/index";

const editors: ReturnType<typeof createEditor>[] = [];
afterEach(() => {
  editors.splice(0).forEach((editor) => editor.destroy());
  document.body.replaceChildren();
});

it("changes size and resets it without changing the document, selection, callbacks or history", () => {
  const host = document.createElement("div");
  document.body.append(host);
  const onChange = vi.fn();
  const editor = createEditor(host, {
    document: createDocument(),
    variant: "comment",
    onChange,
  });
  editors.push(editor);
  editor.view.setProps({ handleScrollToSelection: () => true });
  editor.view.dispatch(editor.view.state.tr.insertText("안녕하세요"));
  editor.view.dispatch(
    editor.view.state.tr.setSelection(
      TextSelection.create(editor.view.state.doc, 1, 4),
    ),
  );
  const documentBefore = editor.getDocument(),
    selection = editor.view.state.selection,
    view = editor.view;
  onChange.mockClear();
  for (const size of ["sm", "md", "lg", undefined] satisfies (
    | EditorSize
    | undefined
  )[]) {
    editor.setSize(size);
    expect(editor.view).toBe(view);
    expect(editor.view.state.selection).toBe(selection);
    expect(editor.getDocument()).toEqual(documentBefore);
    expect(onChange).not.toHaveBeenCalled();
  }
  editor.undo();
  expect(editor.view.state.doc.textContent).toBe("");
  editor.redo();
  expect(editor.getDocument()).toEqual(documentBefore);
});

it("validates sizes before changing DOM or emitting SSR markup", () => {
  const doc = createDocument("", [textBlock("Hello")]);
  const plain = '<article class="cms-content"><p>Hello</p></article>';
  expect(renderHTML(doc)).toBe(plain);
  for (const size of ["sm", "md", "lg"] satisfies EditorSize[]) {
    expect(renderHTML(doc, { size })).toContain(
      `class="cms-content cms-size-${size}"`,
    );
    expect(renderHTML(doc, { size, variant: "comment" })).toContain(
      `class="cms-content cms-content--comment cms-size-${size}"`,
    );
  }
  const bad = '" onclick="alert(1)';
  expect(() =>
    Reflect.apply(renderHTML, undefined, [doc, { size: bad }]),
  ).toThrow("크기");
  const host = document.createElement("div");
  expect(() =>
    Reflect.apply(createEditor, undefined, [
      host,
      { document: doc, size: bad },
    ]),
  ).toThrow("크기");
  expect(host.childElementCount).toBe(0);
  document.body.append(host);
  const editor = createEditor(host, { document: doc, size: "sm" });
  editors.push(editor);
  const before = host.innerHTML;
  expect(() => Reflect.apply(editor.setSize, editor, [bad])).toThrow("크기");
  expect(host.innerHTML).toBe(before);
});
