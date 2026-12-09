# cms-editor-core

Framework-independent document and comment editor powered by ProseMirror. Configure common behavior with public options and adjust presentation with public CSS variables. Forms are an optional plugin.

```ts
import { createDocument, parseDocument, renderHTML } from "cms-editor-core";
import { createEditor } from "cms-editor-core/browser";
import "cms-editor-core/style.css";

const element = document.querySelector<HTMLElement>("#editor");
if (!element) throw new Error("Missing editor element");
const editor = createEditor(element, {
	document: createDocument("My comment"),
	variant: "comment",
	size: "sm",
});
const saved = JSON.stringify(editor.getDocument());
const restored = parseDocument(saved);
const html = renderHTML(restored, { variant: "comment", size: "sm" });
// Call editor.destroy() when the host is removed.
```

Read `getDocument()` from your save action, or connect `onChange` to your draft state. The package does not persist data automatically.

## Documents and extensions

Root exports are DOM-free: schema-versioned JSON, validation, schema creation, document templates and HTML rendering. The browser entry mounts the editor. Define a `BlockExtension` with `name`, `label`, `spec`, optional `validate`, `menu`, `renderHTML`, `nodeView` and `uniqueAttributes`. Bundle definitions as `{name, extensions:[...]}`. Register the same definitions when editing, parsing and rendering. Duplicate names are rejected; unknown document types are not silently removed.

Install `cms-editor-form` and register its `FormKit` to use the supplied questions, submit button and response runtime. Data persistence, uploads and network endpoints belong to the consumer. `allowedBlocks` restricts insertion UI, not authorization. Native popovers require a modern browser. UI text currently defaults to Korean.

## Comments

For a compact comment editor, pass `variant: "comment"` to `createEditor`. It includes five SVG tools (bold, italic, strike, inline code, link), omits block handles and insertion menus, and defaults to paragraph insertion. `showToolbar: false` hides the toolbar. Enter inserts a newline; your application owns submission. The variant is mount-time configuration and retains the full document schema, including supported pasted or existing blocks. Store the same `CMSDocument` JSON and use `renderHTML(document, { variant: "comment" })` for matching font size, line height, paragraph spacing and soft line breaks.

## People and task tags

Register `mentions: [{ type, trigger, label, search(query, { signal }) }]` to suggest people, tasks or other service-owned targets. Search returns `{ id, label, description?, href? }[]` synchronously or asynchronously. Each source needs a unique type and symbol trigger; `/` is reserved for blocks. `editor.insertMention({ type, id, label, trigger, href? })` also supports your own picker. Saved inline tags retain their entity IDs through JSON, HTML and clipboard operations without registering sources for parsing/rendering. `parseMention` validates public values and `collectMentions(document)` deduplicates targets by type and ID. Your service owns notifications and permissions.

## Size and styling

Pass `size: "sm" | "md" | "lg"` to both `createEditor` and `renderHTML`. `editor.setSize(size)` updates presentation without changing the document, selection, history or `onChange`; `setSize()` restores the variant default. Omitted size preserves the existing document appearance and differs from explicit `md`. Consumer host variables `--cms-font-size`, `--cms-icon-size`, `--cms-toolbar-button-size`, `--cms-line-height` and `--cms-paragraph-spacing` override presets, including when the consumer stylesheet loads first. See `CUSTOMIZATION.md` for values and examples.

## Guides

Each npm package includes these guides in its installed directory. The links open the source on GitHub.

- [Build a custom block](https://github.com/affisto/cms-editor/blob/main/docs/extensions.md) (`GUIDE.md`)
- [Customize the editor and form UI](https://github.com/affisto/cms-editor/blob/main/docs/customization.md) (`CUSTOMIZATION.md`)
- [Block design principles](https://github.com/affisto/cms-editor/blob/main/docs/block-design.md) (`BLOCK_DESIGN.md`)
- [Integrate the editor and form runtime](https://github.com/affisto/cms-editor/blob/main/docs/integration.md) (`INTEGRATION.md`)

License: [MIT](./LICENSE).
