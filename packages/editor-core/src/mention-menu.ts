import { Fragment } from "prosemirror-model";
import { closeHistory } from "prosemirror-history";
import {
  Plugin,
  PluginKey,
  TextSelection,
  type EditorState,
} from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
import { newId } from "./document";
import {
  mentionAttrs,
  parseMention,
  type Mention,
  type MentionItem,
} from "./mentions";

export interface MentionSource {
  type: string;
  trigger: string;
  label: string;
  search: (
    query: string,
    options: { signal: AbortSignal },
  ) => MentionItem[] | Promise<MentionItem[]>;
}

type Query = {
  source: MentionSource;
  from: number;
  to: number;
  text: string;
  key: string;
};
type MenuState = {
  session: symbol;
  query: Query | null;
  dismissed: string | null;
  index: number;
  composing: boolean;
};
type Action =
  | { kind: "dismiss" }
  | { kind: "index"; index: number }
  | { kind: "results"; count: number }
  | { kind: "composition"; composing: boolean };
type Request =
  | { kind: "idle" }
  | { kind: "loading"; key: string; controller: AbortController }
  | { kind: "ready"; key: string; items: MentionItem[] }
  | { kind: "error"; key: string };

export function insertMention(
  view: EditorView,
  value: Mention,
  range: { from: number; to: number } = view.state.selection,
): boolean {
  const mention = parseMention(value);
  const { from, to } = range;
  const start = view.state.doc.resolve(from),
    end = view.state.doc.resolve(to);
  if (
    !start.sameParent(end) ||
    !start.parent.inlineContent ||
    start.parent.type.spec.code ||
    view.state.schema.marks.code.isInSet(
      view.state.storedMarks || start.marks(),
    )
  )
    return false;
  const node = view.state.schema.nodes.mention.create(mentionAttrs(mention));
  if (!start.parent.canReplaceWith(start.index(), end.index(), node.type))
    return false;
  const tr = closeHistory(view.state.tr).replaceWith(
    from,
    to,
    Fragment.fromArray([node, view.state.schema.text(" ")]),
  );
  tr.setSelection(TextSelection.create(tr.doc, from + node.nodeSize + 1));
  view.dispatch(tr.scrollIntoView());
  view.dispatch(closeHistory(view.state.tr));
  view.focus();
  return true;
}

function itemsFrom(value: unknown, source: MentionSource): MentionItem[] {
  if (!Array.isArray(value))
    throw new Error("태그 검색 결과는 배열이어야 합니다.");
  const result = new Map<string, MentionItem>();
  for (const item of value.slice(0, 50)) {
    if (!item || typeof item !== "object")
      throw new Error("태그 검색 결과가 올바르지 않습니다.");
    const mention = parseMention({
      ...item,
      type: source.type,
      trigger: source.trigger,
    });
    if (
      item.description !== undefined &&
      (typeof item.description !== "string" || item.description.length > 500)
    )
      throw new Error("태그 설명이 올바르지 않습니다.");
    result.set(mention.id, {
      id: mention.id,
      label: mention.label,
      ...(mention.href ? { href: mention.href } : {}),
      ...(item.description !== undefined
        ? { description: item.description }
        : {}),
    });
  }
  return [...result.values()];
}

export function createMentionMenuPlugin(sources: MentionSource[]) {
  const types = new Set<string>(),
    triggers = new Set<string>();
  for (const source of sources) {
    parseMention({ ...source, id: "source" });
    if (source.trigger === "/")
      throw new Error("/는 블록 추가에 예약된 시작 문자입니다.");
    if (
      typeof source.search !== "function" ||
      types.has(source.type) ||
      triggers.has(source.trigger)
    )
      throw new Error(
        "태그 종류와 시작 문자는 고유해야 하며 검색 함수가 필요합니다.",
      );
    types.add(source.type);
    triggers.add(source.trigger);
  }
  const key = new PluginKey<MenuState>("cms-mention-menu");
  const listId = `cms-mentions-${newId()}`;
  let request: Request = { kind: "idle" };
  let compositionTimer: ReturnType<typeof setTimeout> | undefined;

  function read(state: EditorState): Query | null {
    const { selection } = state;
    if (
      !selection.empty ||
      !selection.$from.parent.inlineContent ||
      selection.$from.parent.type.spec.code ||
      state.schema.marks.code.isInSet(
        state.storedMarks || selection.$from.marks(),
      )
    )
      return null;
    let before = "";
    selection.$from.parent
      .cut(0, selection.$from.parentOffset)
      .forEach((node) => {
        before =
          node.type.name === "hard_break"
            ? "\n"
            : node.isText && !state.schema.marks.code.isInSet(node.marks)
              ? before + node.text
              : "\ufffc";
      });
    for (const source of sources) {
      const index = before.lastIndexOf(source.trigger);
      if (index < 0 || (index > 0 && !/\s/u.test(before[index - 1]))) continue;
      const text = before.slice(index + source.trigger.length);
      if (/\s/u.test(text) || text.length > 100) continue;
      const from = selection.from - text.length - source.trigger.length;
      return {
        source,
        from,
        to: selection.from,
        text,
        key: JSON.stringify([source.type, from, selection.from, text]),
      };
    }
    return null;
  }
  function dismiss(view: EditorView) {
    if (!view.isDestroyed)
      view.dispatch(
        view.state.tr.setMeta(key, { kind: "dismiss" } satisfies Action),
      );
  }
  function choose(view: EditorView, index: number) {
    const query = key.getState(view.state)?.query;
    if (!query || request.kind !== "ready" || request.key !== query.key) return;
    const item = request.items[index];
    if (item)
      insertMention(
        view,
        { ...item, type: query.source.type, trigger: query.source.trigger },
        query,
      );
  }

  return new Plugin<MenuState>({
    key,
    state: {
      init: () => ({
        session: Symbol(),
        query: null,
        dismissed: null,
        index: 0,
        composing: false,
      }),
      apply(tr, previous, _old, next) {
        const action: Action | undefined = tr.getMeta(key);
        const candidate = read(next);
        if (action?.kind === "dismiss")
          return {
            ...previous,
            composing: false,
            query: null,
            dismissed: candidate?.key ?? null,
          };
        const composing =
          action?.kind === "composition"
            ? action.composing
            : previous.composing;
        if (composing) return { ...previous, composing, query: null };
        if (tr.selectionSet && !tr.docChanged)
          return {
            ...previous,
            composing,
            query: null,
            dismissed: candidate?.key ?? null,
          };
        const dismissed =
          candidate?.key === previous.dismissed ? previous.dismissed : null;
        const mayOpen =
          tr.docChanged ||
          action?.kind === "composition" ||
          previous.query !== null;
        const query = mayOpen && !dismissed ? candidate : null;
        const index =
          action?.kind === "index"
            ? action.index
            : action?.kind === "results"
              ? Math.min(previous.index, Math.max(0, action.count - 1))
              : previous.index;
        return {
          session: previous.session,
          query,
          dismissed,
          composing,
          index: query?.key === previous.query?.key ? index : 0,
        };
      },
    },
    props: {
      handleKeyDown(view, event) {
        const state = key.getState(view.state);
        if (
          !state?.query ||
          view.composing ||
          event.isComposing ||
          event.keyCode === 229
        )
          return false;
        if (event.key === "Escape") {
          dismiss(view);
          return true;
        }
        if (event.key === "Tab") {
          dismiss(view);
          return false;
        }
        if (event.key === "Enter") {
          if (request.kind === "ready" && request.items.length) {
            choose(view, state.index);
            return true;
          }
          dismiss(view);
          return false;
        }
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          if (request.kind === "ready" && request.items.length) {
            const count = request.items.length;
            view.dispatch(
              view.state.tr.setMeta(key, {
                kind: "index",
                index:
                  (state.index + (event.key === "ArrowDown" ? 1 : count - 1)) %
                  count,
              } satisfies Action),
            );
          }
          return true;
        }
        return false;
      },
      handleDOMEvents: {
        blur(view) {
          clearTimeout(compositionTimer);
          queueMicrotask(() => {
            if (!view.isDestroyed && !view.hasFocus()) dismiss(view);
          });
          return false;
        },
        compositionstart(view) {
          clearTimeout(compositionTimer);
          view.dispatch(
            view.state.tr.setMeta(key, {
              kind: "composition",
              composing: true,
            } satisfies Action),
          );
          return false;
        },
        compositionend(view) {
          clearTimeout(compositionTimer);
          compositionTimer = setTimeout(() => {
            if (!view.isDestroyed && view.hasFocus())
              view.dispatch(
                view.state.tr.setMeta(key, {
                  kind: "composition",
                  composing: false,
                } satisfies Action),
              );
            else if (!view.isDestroyed) dismiss(view);
          }, 30);
          return false;
        },
      },
      attributes(state): Record<string, string> {
        const menu = key.getState(state);
        if (!menu?.query) return {};
        return {
          "aria-controls": listId,
          "aria-expanded": "true",
          "aria-autocomplete": "list",
          ...(request.kind === "ready" && request.items.length
            ? { "aria-activedescendant": `${listId}-${menu.index}` }
            : {}),
        };
      },
    },
    view(view) {
      let panel: HTMLDivElement | null = null;
      let destroyed = false;
      const viewport = window.visualViewport;
      function cancel() {
        if (request.kind === "loading") request.controller.abort();
        request = { kind: "idle" };
      }
      function outside(event: PointerEvent) {
        if (
          panel &&
          event.target instanceof Node &&
          !panel.contains(event.target) &&
          !view.dom.contains(event.target)
        )
          dismiss(view);
      }
      function teardown() {
        panel?.remove();
        panel = null;
        document.removeEventListener("pointerdown", outside, true);
        window.removeEventListener("resize", position);
        window.removeEventListener("scroll", position, true);
        viewport?.removeEventListener("resize", position);
        viewport?.removeEventListener("scroll", position);
      }
      function position() {
        const query = key.getState(view.state)?.query;
        if (!panel || !query) return;
        const caret = view.coordsAtPos(query.to);
        const surface = view.dom.parentElement?.getBoundingClientRect();
        const left = viewport?.offsetLeft || 0,
          top = viewport?.offsetTop || 0;
        const right = left + (viewport?.width || innerWidth),
          bottom = top + (viewport?.height || innerHeight);
        if (
          caret.bottom < Math.max(top, surface?.top ?? top) ||
          caret.top > Math.min(bottom, surface?.bottom ?? bottom)
        ) {
          dismiss(view);
          return;
        }
        const below = bottom - caret.bottom - 8,
          above = caret.top - top - 8;
        const down = below >= 200 || below >= above;
        panel.style.width = `${Math.min(320, right - left - 16)}px`;
        panel.style.maxHeight = `${Math.max(0, Math.min(280, down ? below : above))}px`;
        const bounds = panel.getBoundingClientRect();
        panel.style.left = `${Math.max(left + 8, Math.min(caret.left, right - bounds.width - 8))}px`;
        panel.style.top = `${Math.max(top + 4, down ? caret.bottom + 4 : caret.top - bounds.height - 4)}px`;
      }
      function paint() {
        const state = key.getState(view.state),
          query = state?.query;
        if (!query || !state) {
          teardown();
          return;
        }
        if (!panel) {
          panel = document.createElement("div");
          panel.className = "cms-mention-menu";
          panel.setAttribute("popover", "manual");
          view.dom.parentElement?.append(panel);
          panel.showPopover();
          document.addEventListener("pointerdown", outside, true);
          window.addEventListener("resize", position);
          window.addEventListener("scroll", position, true);
          viewport?.addEventListener("resize", position);
          viewport?.addEventListener("scroll", position);
        }
        panel.replaceChildren();
        const title = document.createElement("div");
        title.className = "cms-mention-heading";
        title.textContent = query.source.label;
        const list = document.createElement("div");
        list.id = listId;
        list.setAttribute("role", "listbox");
        list.setAttribute("aria-label", query.source.label);
        list.setAttribute("aria-busy", String(request.kind === "loading"));
        panel.append(title, list);
        if (request.kind === "ready" && request.items.length) {
          request.items.forEach((item, index) => {
            const row = document.createElement("button");
            row.type = "button";
            row.tabIndex = -1;
            row.id = `${listId}-${index}`;
            row.className = "cms-mention-option";
            row.setAttribute("role", "option");
            row.setAttribute("aria-selected", String(index === state.index));
            const label = document.createElement("span");
            label.textContent = `${query.source.trigger}${item.label}`;
            row.append(label);
            if (item.description) {
              const description = document.createElement("small");
              description.textContent = item.description;
              row.append(description);
            }
            row.addEventListener("mousedown", (event) =>
              event.preventDefault(),
            );
            row.addEventListener("click", () => choose(view, index));
            list.append(row);
          });
        } else {
          const status = document.createElement("p");
          status.className = "cms-mention-status";
          status.setAttribute("role", "status");
          status.textContent =
            request.kind === "loading"
              ? "검색 중…"
              : request.kind === "error"
                ? "검색하지 못했습니다. 검색어를 바꿔 다시 시도하세요."
                : "검색 결과가 없습니다.";
          list.append(status);
        }
        position();
        const selected = panel?.querySelector<HTMLElement>(
          '[aria-selected="true"]',
        );
        if (selected && panel) {
          const bounds = selected.getBoundingClientRect(),
            container = panel.getBoundingClientRect();
          if (bounds.bottom > container.bottom)
            panel.scrollTop += bounds.bottom - container.bottom;
          else if (bounds.top < container.top)
            panel.scrollTop -= container.top - bounds.top;
        }
      }
      function update(_view?: EditorView, previousState?: EditorState) {
        if (
          previousState &&
          key.getState(previousState)?.session !==
            key.getState(view.state)?.session
        )
          clearTimeout(compositionTimer);
        const query = key.getState(view.state)?.query;
        if (!query) {
          cancel();
          teardown();
          return;
        }
        if (request.kind === "idle" || request.key !== query.key) {
          cancel();
          const pending = {
            kind: "loading",
            key: query.key,
            controller: new AbortController(),
          } satisfies Request;
          request = pending;
          Promise.resolve()
            .then(() => {
              if (pending.controller.signal.aborted) return [];
              return query.source.search(query.text, {
                signal: pending.controller.signal,
              });
            })
            .then((items) => {
              if (
                destroyed ||
                request !== pending ||
                pending.controller.signal.aborted
              )
                return;
              const validated = itemsFrom(items, query.source);
              request = { kind: "ready", key: query.key, items: validated };
              view.dispatch(
                view.state.tr.setMeta(key, {
                  kind: "results",
                  count: validated.length,
                } satisfies Action),
              );
            })
            .catch(() => {
              if (
                destroyed ||
                request !== pending ||
                pending.controller.signal.aborted
              )
                return;
              request = { kind: "error", key: query.key };
              view.dispatch(
                view.state.tr.setMeta(key, {
                  kind: "results",
                  count: 0,
                } satisfies Action),
              );
            });
        }
        paint();
      }
      update();
      return {
        update,
        destroy() {
          destroyed = true;
          clearTimeout(compositionTimer);
          cancel();
          teardown();
        },
      };
    },
  });
}
