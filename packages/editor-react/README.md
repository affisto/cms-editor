# cms-editor-react

React components for document and comment editing, with matching read-only output. Common settings use typed props; detailed styling uses public CSS variables.

```tsx
"use client";

import { useState } from "react";
import type { CMSDocument } from "cms-editor-core";
import { CMSEditor, CMSRenderer } from "cms-editor-react";
import "cms-editor-core/style.css";

export function CommentComposer({ initial }: { initial: CMSDocument }) {
	const [document, setDocument] = useState(initial);
	return (
		<>
			<CMSEditor variant="comment" size="sm"
				document={document} onChange={setDocument} />
			<CMSRenderer variant="comment" size="sm" document={document} />
		</>
	);
}
```

Pass a stable `createDocument()` result or a saved document validated with `parseDocument()` as `initial`. SSR must use the same initial document on server and client. Your application owns saving and submission.

## Custom blocks and forms

Custom `components` receive `attrs`, `selected`, and `updateAttributes(patch): boolean`. They are React portals and inherit the host application's context providers. Updates are validated and included in document history. Node and response IDs cannot be overwritten through this method. Components currently target leaf atomic blocks; use a ProseMirror NodeView/contentDOM for editable rich-text children. Use local component state for temporarily invalid input. Errors are passed to `onError`.

`variant`, `showToolbar`, `components`, `extensions`, `allowedBlocks`, `nodeViews`, the external inspector host and mention source definitions are mount-time configuration. Preserve the document and change the React key to reconfigure. Update `size` and `inspectorMode` without changing the key to retain history. The instance is exposed through `ref` and `onReady`. `CMSRenderer` uses the extension's HTML renderer, not its editor component.

For forms import `FormKit`, `CMSForm` or the headless `useCMSForm` from `cms-editor-form/react`. Register the kit on `CMSEditor` and import `cms-editor-form/style.css` for its default UI. No form plugin is installed implicitly by this package.

`inspectorMode="popover"` supplies settings without a permanent sidebar; `inline` uses `inspectorRef`. Switching this prop preserves the document/history. In the default document preset, the toolbar is absent unless `showToolbar` is enabled.

## Comments

For comments, use `<CMSEditor variant="comment" document={document} onChange={setDocument} />`. This preset shows five inline-formatting SVG buttons by default, uses a compact scrollable input, and omits document block controls. Set `showToolbar={false}` to hide it. The variant is mount-time configuration; change `key` to switch it. Store the same document JSON and display it with `<CMSRenderer variant="comment" document={document} />` to retain the editor’s font size, line height, paragraph spacing and soft line breaks. Submission belongs to your application, and Enter only adds a newline. This is a UI preset, not a content filter: existing documents and pasted HTML still use the full schema.

## People and task tags

Pass `mentions` to add person/task suggestions, for example `[{ type: "person", trigger: "@", label: "People", search: (query, { signal }) => findPeople(query, signal) }]`. Search returns `{ id, label, description?, href? }[]` or a promise. Source types, triggers and labels are mount-time configuration; change `key` to reconfigure. Search callbacks read the latest props. Use `ref.current.insertMention(...)` for an external picker and core `collectMentions(document)` for host-owned routing. Tags do not send notifications automatically.

## Size and styling

Both `CMSEditor` and `CMSRenderer` accept `size="sm" | "md" | "lg"`. Change the size prop without changing `key`; the editor retains document, selection and history. Omitted size preserves the variant default, so an omitted document size differs from explicit `md`. Host or ancestor `--cms-*` size/spacing variables override the preset and are not stored in the document. See `CUSTOMIZATION.md` for the five public variables and preset dimensions.

## Guides

Each npm package includes these guides in its installed directory. The links open the source on GitHub.

- [Build a custom block](https://github.com/affisto/cms-editor/blob/main/docs/extensions.md) (`GUIDE.md`)
- [Customize the editor and form UI](https://github.com/affisto/cms-editor/blob/main/docs/customization.md) (`CUSTOMIZATION.md`)
- [Block design principles](https://github.com/affisto/cms-editor/blob/main/docs/block-design.md) (`BLOCK_DESIGN.md`)
- [Integrate the editor and form runtime](https://github.com/affisto/cms-editor/blob/main/docs/integration.md) (`INTEGRATION.md`)

License: [MIT](./LICENSE).
