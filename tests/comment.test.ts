// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { TextSelection } from "prosemirror-state";
import {
  createEditor,
  type EditorOptions,
} from "../packages/editor-core/src/editor";
import {
  createDocument,
  parseDocument,
  renderHTML,
  textBlock,
} from "../packages/editor-core/src/index";

const editors: ReturnType<typeof createEditor>[] = [];
function mount(options: Partial<EditorOptions> = {}) {
  const host = document.createElement("div");
  document.body.append(host);
  const editor = createEditor(host, {
    document: createDocument("Comment", [textBlock("Hello")]),
    variant: "comment",
    ...options,
  });
  editor.view.setProps({ handleScrollToSelection: () => true });
  editors.push(editor);
  return { host, editor };
}
afterEach(() => {
  editors.splice(0).forEach((editor) => editor.destroy());
  document.body.replaceChildren();
});

describe("comment editor preset", () => {
  it("provides five labeled icon tools without document controls", () => {
    const { host, editor } = mount({ document: createDocument() });
    const buttons = [...host.querySelectorAll(".cms-toolbar button")];
    expect(buttons.map((button) => button.getAttribute("aria-label"))).toEqual([
      "굵게",
      "기울임",
      "취소선",
      "인라인 코드",
      "링크",
    ]);
    expect(
      buttons.every((button) =>
        button.querySelector('svg[aria-hidden="true"]'),
      ),
    ).toBe(true);
    expect(
      host.querySelector(
        ".cms-block-handles,.cms-format,.cms-settings-trigger",
      ),
    ).toBeNull();
    expect(
      host
        .querySelector("[data-placeholder]")
        ?.getAttribute("data-placeholder"),
    ).toBe("코멘트를 입력하세요.");
    editor.openPalette();
    expect(host.querySelector("dialog")).toBeNull();
    const before = editor.getDocument();
    editor.insert("heading");
    expect(editor.getDocument()).toEqual(before);
  });

  it.each([
    ["굵게", "strong"],
    ["기울임", "em"],
    ["취소선", "strike"],
    ["인라인 코드", "code"],
  ])("formats the selection with %s and retains history", (label, mark) => {
    const onChange = vi.fn();
    const { host, editor } = mount({ onChange });
    editor.view.dispatch(
      editor.view.state.tr.setSelection(
        TextSelection.create(editor.view.state.doc, 1, 6),
      ),
    );
    const button = host.querySelector<HTMLButtonElement>(
      `button[aria-label="${label}"]`,
    );
    button?.click();
    expect(button?.getAttribute("aria-pressed")).toBe("true");
    expect(
      editor.getDocument().content.content?.[0].content?.[0].marks,
    ).toContainEqual({ type: mark });
    expect(onChange).toHaveBeenCalled();
    const saved = parseDocument(JSON.stringify(editor.getDocument()));
    expect(renderHTML(saved)).toContain("Hello");
    editor.undo();
    expect(button?.getAttribute("aria-pressed")).toBe("false");
    editor.redo();
    expect(editor.getDocument()).toEqual(saved);
    editor.setDocument(createDocument());
    expect(editor.view.state.doc.textContent).toBe("");
    expect(button?.getAttribute("aria-pressed")).toBe("false");
  });

  it("tracks link state and retains rich documents without filtering their schema", () => {
    const { host, editor } = mount();
    editor.importHTML(
      '<h2>Title</h2><p><a href="https://example.com">Link</a></p>',
    );
    expect(editor.getDocument().content.content?.[0].type).toBe("heading");
    editor.view.dispatch(
      editor.view.state.tr.setSelection(
        TextSelection.create(editor.view.state.doc, 8, 12),
      ),
    );
    expect(
      host
        .querySelector('button[aria-label="링크"]')
        ?.getAttribute("aria-pressed"),
    ).toBe("true");
  });

  it("preserves document defaults and respects an explicit hidden toolbar", () => {
    const plain = mount({ variant: "document" });
    expect(plain.host.querySelector(".cms-toolbar")).toBeNull();
    expect(plain.host.querySelector(".cms-block-handles")).not.toBeNull();
    const toolbar = mount({ variant: "document", showToolbar: true });
    expect(toolbar.host.querySelector(".cms-format")).not.toBeNull();
    const hidden = mount({ showToolbar: false });
    expect(hidden.host.querySelector(".cms-toolbar")).toBeNull();
    expect(hidden.host.querySelector(".cms-block-handles")).toBeNull();
  });
  it("shares comment rendering typography without changing document HTML or soft-break data", () => {
    const paragraph = {
      ...textBlock(""),
      content: [
        { type: "text", text: "마지막 줄" },
        { type: "hard_break" },
        { type: "hard_break" },
      ],
    };
    const document = createDocument("Comment", [paragraph, textBlock()]);
    const plain =
      '<article class="cms-content"><p>마지막 줄<br><br></p><p><br></p></article>';
    expect(renderHTML(document)).toBe(plain);
    expect(renderHTML(document, { variant: "document" })).toBe(plain);
    const html = renderHTML(document, { variant: "comment" });
    expect(html).toBe(
      '<article class="cms-content cms-content--comment"><p data-cms-trailing-break="">마지막 줄<br><br></p><p><br></p></article>',
    );
    expect(html).not.toContain("\u200b");
    const { editor } = mount();
    editor.importHTML(html);
    expect(editor.getDocument().content.content?.[0].content).toEqual(
      paragraph.content,
    );
  });
});
