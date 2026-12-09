// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { DOMSerializer } from "prosemirror-model";
import { TextSelection } from "prosemirror-state";
import {
  createEditor,
  type EditorOptions,
  type MentionSource,
} from "../packages/editor-core/src/editor";
import {
  collectMentions,
  createDocument,
  createSchema,
  normalizeNodeIds,
  parseDocument,
  parseMention,
  renderHTML,
  textBlock,
  type MentionItem,
} from "../packages/editor-core/src/index";

const person = {
  type: "person",
  id: "user-1",
  label: "김민지",
  trigger: "@",
  href: "/people/user-1",
};
const editors: ReturnType<typeof createEditor>[] = [];
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "showPopover", {
    configurable: true,
    value() {},
  });
});
function mount(extra: Partial<EditorOptions> = {}) {
  const host = document.createElement("div");
  document.body.append(host);
  const editor = createEditor(host, {
    document: createDocument(),
    variant: "comment",
    ...extra,
  });
  editor.view.setProps({ handleScrollToSelection: () => true });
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
  editors.push(editor);
  return {
    editor,
    host,
    type: (value: string) =>
      editor.view.dispatch(editor.view.state.tr.insertText(value)),
    key: (key: string, extra: KeyboardEventInit = {}) =>
      editor.view.dom.dispatchEvent(
        new KeyboardEvent("keydown", { key, bubbles: true, ...extra }),
      ),
  };
}
function deferred() {
  let resolve = (_items: MentionItem[]) => {};
  let reject = (_reason: Error) => {};
  const promise = new Promise<MentionItem[]>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
const source = (search: MentionSource["search"]): MentionSource => ({
  type: "person",
  trigger: "@",
  label: "사람",
  search,
});
afterEach(() => {
  editors.splice(0).forEach((editor) => editor.destroy());
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe("saved mention identity", () => {
  it("keeps repeated entity IDs through normalization, JSON, HTML and clipboard", () => {
    const { editor } = mount();
    expect(editor.insertMention(person)).toBe(true);
    expect(editor.insertMention(person)).toBe(true);
    const saved = parseDocument(editor.getDocument());
    expect(collectMentions(saved)).toEqual([person]);
    const schema = createSchema();
    expect(
      collectMentions({
        ...saved,
        content: normalizeNodeIds(
          schema.nodeFromJSON(saved.content),
          schema,
        ).toJSON(),
      }),
    ).toEqual([person]);
    expect(
      editor.view.state.doc.textBetween(
        0,
        editor.view.state.doc.content.size,
        "\n",
      ),
    ).toBe("@김민지 @김민지 ");
    const html = renderHTML(saved);
    const other = mount().editor;
    other.importHTML(html);
    expect(collectMentions(other.getDocument())).toEqual([person]);
    expect(
      other
        .getDocument()
        .content.content?.[0].content?.filter(
          (node) => node.type === "mention",
        ),
    ).toHaveLength(2);
    const clipboard = document.createElement("div");
    clipboard.append(
      DOMSerializer.fromSchema(schema).serializeFragment(
        editor.view.state.doc.content,
      ),
    );
    other.importHTML(clipboard.innerHTML);
    expect(collectMentions(other.getDocument())).toEqual([person]);
    editor.undo();
    expect(editor.view.state.doc.firstChild?.childCount).toBe(2);
    editor.redo();
    expect(editor.getDocument()).toEqual(saved);
    const end = editor.view.state.selection.from;
    editor.view.dispatch(editor.view.state.tr.delete(end - 2, end));
    editor.undo();
    expect(editor.getDocument()).toEqual(saved);
  });

  it("escapes labels and validates unsafe URLs without executing supplied HTML", () => {
    const { editor } = mount();
    editor.insertMention({ ...person, label: '<img src=x onerror="bad">' });
    expect(renderHTML(editor.getDocument())).toContain("&lt;img");
    expect(renderHTML(editor.getDocument())).not.toContain("<img");
    expect(() =>
      editor.insertMention({ ...person, href: "javascript:alert(1)" }),
    ).toThrow("주소");
    const invalid = editor.getDocument();
    invalid.content.content![0].content![0].attrs!.href = "javascript:bad";
    expect(() => parseDocument(invalid)).toThrow("주소");
    editor.importHTML(
      '<a data-cms-mention data-mention-type="person" data-mention-id="1" data-mention-label="Bad" data-mention-trigger="@" href="javascript:bad">@Bad</a>',
    );
    expect(collectMentions(editor.getDocument())).toEqual([]);
    expect(editor.view.state.doc.textContent).toBe("@Bad");
    expect(() => parseMention({ ...person, trigger: "ab" })).toThrow("기호");
  });

  it("collects targets within custom blocks without requiring their schema", () => {
    const { editor } = mount();
    editor.insertMention(person);
    const block = editor.getDocument().content.content![0];
    const custom = createDocument("Custom", [
      { type: "custom_section", content: [block] },
    ]);
    expect(collectMentions(custom)).toEqual([person]);
    const before = editor.getDocument();
    editor.setDocument(createDocument("Code", [textBlock("", "code_block")]));
    expect(editor.insertMention(person)).toBe(false);
    editor.setDocument(before);
    expect(collectMentions(editor.getDocument())).toEqual([person]);
  });
});

describe("mention suggestions", () => {
  it("replaces a middle query while preserving trailing content and supports Escape", async () => {
    const search = vi.fn(() => [{ id: "user-1", label: "김민지" }]);
    const { editor, host, type, key } = mount({
      document: createDocument("", [textBlock("Hello tail")]),
      mentions: [source(search)],
    });
    editor.view.dispatch(
      editor.view.state.tr.setSelection(
        TextSelection.create(editor.view.state.doc, 7),
      ),
    );
    type("@김");
    await vi.waitFor(() =>
      expect(host.querySelector('[role="option"]')?.textContent).toBe(
        "@김민지",
      ),
    );
    key("Escape");
    expect(host.querySelector('[role="listbox"]')).toBeNull();
    editor.view.dispatch(editor.view.state.tr);
    expect(host.querySelector('[role="listbox"]')).toBeNull();
    type("민");
    await vi.waitFor(() =>
      expect(host.querySelector('[role="option"]')).not.toBeNull(),
    );
    key("Enter");
    expect(
      editor.view.state.doc.textBetween(0, editor.view.state.doc.content.size),
    ).toBe("Hello @김민지 tail");
    expect(collectMentions(editor.getDocument())[0].id).toBe("user-1");
    editor.undo();
    expect(editor.view.state.doc.textContent).toBe("Hello @김민tail");
  });

  it.each(["success", "failure"])(
    "aborts stale searches and ignores late %s",
    async (outcome) => {
      const first = deferred(),
        second = deferred();
      const signals: AbortSignal[] = [];
      const { host, type } = mount({
        mentions: [
          source((query, { signal }) => {
            signals.push(signal);
            return query ? second.promise : first.promise;
          }),
        ],
      });
      type("@");
      await vi.waitFor(() => expect(signals).toHaveLength(1));
      expect(host.textContent).toContain("검색 중");
      type("김");
      await vi.waitFor(() => expect(signals).toHaveLength(2));
      expect(signals[0].aborted).toBe(true);
      second.resolve([{ id: "new", label: "김민지" }]);
      await vi.waitFor(() =>
        expect(host.querySelector('[role="option"]')?.textContent).toBe(
          "@김민지",
        ),
      );
      if (outcome === "success")
        first.resolve([{ id: "old", label: "이전 결과" }]);
      else first.reject(new Error("Late failure"));
      await Promise.resolve();
      await Promise.resolve();
      expect(host.textContent).not.toContain("검색하지 못했습니다");
      expect(host.querySelector('[role="option"]')?.textContent).toBe(
        "@김민지",
      );
    },
  );

  it("handles empty/error results and cancels on cursor movement, replacement and destruction", async () => {
    const pending = deferred();
    const signals: AbortSignal[] = [];
    const { editor, host, type } = mount({
      mentions: [
        source((query, { signal }) => {
          signals.push(signal);
          if (query === "empty") return [];
          if (query === "bad") throw new Error("offline");
          return pending.promise;
        }),
      ],
    });
    type("@empty");
    await vi.waitFor(() =>
      expect(host.textContent).toContain("검색 결과가 없습니다"),
    );
    editor.setDocument(createDocument());
    type("@bad");
    await vi.waitFor(() =>
      expect(host.textContent).toContain("검색하지 못했습니다"),
    );
    editor.setDocument(createDocument());
    type("@");
    await vi.waitFor(() => expect(signals).toHaveLength(3));
    editor.view.dispatch(
      editor.view.state.tr.setSelection(
        TextSelection.create(editor.view.state.doc, 1),
      ),
    );
    expect(signals[2].aborted).toBe(true);
    expect(host.querySelector('[role="listbox"]')).toBeNull();
    editor.setDocument(createDocument());
    type("@");
    await vi.waitFor(() => expect(signals).toHaveLength(4));
    editor.setDocument(createDocument());
    expect(signals[3].aborted).toBe(true);
    type("@");
    await vi.waitFor(() => expect(signals).toHaveLength(5));
    editor.destroy();
    editors.splice(editors.indexOf(editor), 1);
    expect(signals[4].aborted).toBe(true);
    pending.resolve([{ id: "late", label: "Late" }]);
    await Promise.resolve();
    await Promise.resolve();
    expect(host.childElementCount).toBe(0);
  });

  it("does not search emails, code or across inline atoms and preserves IME Enter", async () => {
    const search = vi.fn(() => [{ id: "user-1", label: "김민지" }]);
    const { editor, host, type, key } = mount({ mentions: [source(search)] });
    type("hello@example.com");
    editor.setDocument(createDocument("", [textBlock("", "code_block")]));
    type("@김");
    editor.setDocument(createDocument());
    editor.view.dispatch(
      editor.view.state.tr.addStoredMark(
        editor.view.state.schema.marks.code.create(),
      ),
    );
    type("@김");
    await Promise.resolve();
    expect(search).not.toHaveBeenCalled();
    editor.setDocument(createDocument());
    editor.insertMention(person);
    editor.view.dispatch(editor.view.state.tr.delete(2, 3));
    type("@김");
    await Promise.resolve();
    expect(search).not.toHaveBeenCalled();
    editor.setDocument(createDocument());
    type("@");
    await vi.waitFor(() =>
      expect(host.querySelector('[role="option"]')).not.toBeNull(),
    );
    key("Enter", { isComposing: true });
    expect(collectMentions(editor.getDocument())).toEqual([]);
    expect(editor.view.state.doc.textContent).toBe("@");
  });

  it("validates source configuration before attaching an editor", () => {
    const host = document.createElement("div");
    expect(() =>
      createEditor(host, {
        document: createDocument(),
        mentions: [source(() => []), source(() => [])],
      }),
    ).toThrow("고유");
    expect(host.childElementCount).toBe(0);
    expect(() =>
      createEditor(host, {
        document: createDocument(),
        mentions: [{ ...source(() => []), trigger: "/" }],
      }),
    ).toThrow("예약");
    expect(host.childElementCount).toBe(0);
  });
  it("opens after a soft newline and aborts when the editor loses focus", async () => {
    const search = vi.fn(
      (_query: string, _options: { signal: AbortSignal }) => [
        { id: "one", label: "김민지" },
      ],
    );
    const { editor, host, type } = mount({ mentions: [source(search)] });
    type("Hello");
    editor.view.dispatch(
      editor.view.state.tr.replaceSelectionWith(
        editor.view.state.schema.nodes.hard_break.create(),
      ),
    );
    type("@김");
    await vi.waitFor(() =>
      expect(host.querySelector('[role="option"]')).not.toBeNull(),
    );
    editor.view.dom.dispatchEvent(new FocusEvent("blur", { bubbles: true }));
    await Promise.resolve();
    expect(host.querySelector('[role="listbox"]')).toBeNull();
    expect(
      editor.view.state.doc.textBetween(
        0,
        editor.view.state.doc.content.size,
        "\n",
        "\n",
      ),
    ).toBe("Hello\n@김");
  });
  it("cancels a pending composition-end timer when the document is replaced", async () => {
    const search = vi.fn(() => []);
    const { editor, host } = mount({ mentions: [source(search)] });
    editor.focus();
    editor.view.dom.dispatchEvent(
      new CompositionEvent("compositionstart", { bubbles: true }),
    );
    editor.view.dom.dispatchEvent(
      new CompositionEvent("compositionend", { bubbles: true }),
    );
    editor.setDocument(createDocument("", [textBlock("@alice")]));
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(search).not.toHaveBeenCalled();
    expect(host.querySelector('[role="listbox"]')).toBeNull();
  });
  it("resumes ordinary typing after blur cancels composition completion", async () => {
    const search = vi.fn(() => [{ id: "one", label: "김민지" }]);
    const { editor, host, type } = mount({ mentions: [source(search)] });
    editor.focus();
    editor.view.dom.dispatchEvent(
      new CompositionEvent("compositionstart", { bubbles: true }),
    );
    editor.view.dom.dispatchEvent(
      new CompositionEvent("compositionend", { bubbles: true }),
    );
    const outside = document.createElement("button");
    document.body.append(outside);
    outside.focus();
    await Promise.resolve();
    editor.focus();
    type("@");
    await vi.waitFor(() =>
      expect(host.querySelector('[role="option"]')?.textContent).toBe(
        "@김민지",
      ),
    );
    expect(search).toHaveBeenCalledTimes(1);
  });
  it("waits for composition completion before searching Korean input", async () => {
    const search = vi.fn(() => [{ id: "one", label: "김민지" }]);
    const { editor, host, type } = mount({ mentions: [source(search)] });
    editor.focus();
    editor.view.dom.dispatchEvent(
      new CompositionEvent("compositionstart", { bubbles: true }),
    );
    type("@김");
    await Promise.resolve();
    expect(search).not.toHaveBeenCalled();
    editor.view.dom.dispatchEvent(
      new CompositionEvent("compositionend", { bubbles: true }),
    );
    await vi.waitFor(() =>
      expect(host.querySelector('[role="option"]')?.textContent).toBe(
        "@김민지",
      ),
    );
    expect(search).toHaveBeenCalledWith("김", expect.anything());
  });
});
