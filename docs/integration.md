# 통합 가이드

서비스에 에디터를 연결하고 문서를 저장하거나 폼 응답을 받는 방법입니다. [디자인 커스터마이징](customization.md)과 [새 블록 만들기](extensions.md)를 참고하세요.

| 엔트리 | 역할 |
| --- | --- |
| `cms-editor-core` | DOM 없이 문서 검증, 스키마 생성, 읽기용 HTML 출력 |
| `cms-editor-core/browser` | 브라우저 에디터, 메뉴, 핸들, 편집 명령 |
| `cms-editor-react` | `CMSEditor`, `CMSRenderer`, React 블록 컴포넌트 연결 |
| `cms-editor-form` | DOM 없이 폼 정의, 질문과 템플릿 생성, 응답 검증 |
| `cms-editor-form/browser` | 편집 UI가 연결된 `FormKit`, 응답 화면 `mountForm` |
| `cms-editor-form/react` | 편집 UI가 연결된 `FormKit`, `CMSForm`, `useCMSForm` |

질문과 제출 버튼을 쓰려면 `cms-editor-form`을 설치하고 `FormKit`을 등록하세요.

## 공통 코어와 브라우저 경계

`cms-editor-core`는 DOM 없이 문서 검증, 스키마 생성, HTML 출력을 수행합니다. `cms-editor-core/browser`는 브라우저 DOM이 있어야 실행할 수 있습니다. React 연결 계층에는 서비스별 네트워크 호출이나 저장소가 없습니다.

```ts
import { createDocument, parseDocument, renderHTML } from "cms-editor-core";
import { createEditor } from "cms-editor-core/browser";
import { FormKit, mountForm } from "cms-editor-form/browser";
import "cms-editor-core/style.css";
import "cms-editor-form/style.css";

const editor = createEditor(document.querySelector("#editor")!, {
  document: createDocument("새 문서"),
  extensions: [FormKit],
  onChange: (value) => {
    /* 문서 상태 갱신 또는 debounce 저장 */
  },
  onError: (error) => {
    /* 서비스의 오류 UI */
  },
  uploadImage: async (file, signal) => {
    const body = new FormData();
    body.append("file", file);
    const response = await fetch("/api/uploads", {
      method: "POST",
      body,
      signal,
    });
    if (!response.ok) throw new Error("이미지를 업로드하지 못했습니다.");
    const result: unknown = await response.json();
    if (
      !result ||
      typeof result !== "object" ||
      !("src" in result) ||
      typeof result.src !== "string"
    ) {
      throw new Error("업로드 응답이 올바르지 않습니다.");
    }
    return { src: result.src };
  },
});

const value = editor.getDocument();
// 저장: JSON.stringify(value)
// 불러오기: editor.setDocument(parseDocument(savedJSON, [FormKit]))
// 화면 해제: editor.destroy()
```

Vue의 `onMounted`/`onBeforeUnmount`, Svelte의 `onMount` cleanup, Angular의 view 초기화/파괴 훅에서도 같은 DOM API를 사용할 수 있습니다. 별도 프레임워크 어댑터를 제공하거나 해당 프레임워크 런타임에서 검증한 것은 아닙니다. Vanilla 앱에서 프레임워크 없는 사용을 검증합니다.

### 에디터 API

| API                        | 동작                                                        |
| -------------------------- | ----------------------------------------------------------- |
| `getDocument()`            | 저장 가능한 v1 문서 스냅샷                                  |
| `setDocument(document)`    | 검증 후 전체 교체, 실행 취소 기록 초기화, `onChange` 미발생 |
| `setTitle(title)`          | 메타 제목 변경, `onChange` 발생                             |
| `setSize(size?)`           | `sm`·`md`·`lg`로 표시 크기 변경; 생략하면 구성 기본값 복원. 문서·선택·기록 유지, `onChange` 미발생 |
| `insertMention(mention)`   | 현재 선택 위치에 인라인 태그 삽입; 삽입할 수 없는 위치면 `false` 반환 |
| `insert(type, attrs?)`     | 현재 최상위 블록 다음에 삽입; 빈 문단이면 대체              |
| `selectBlock(index)`       | 최상위 블록 선택                                            |
| `getSelected()`            | 현재 최상위 블록의 index, 위치, JSON                        |
| `moveBlock(from, to)`      | 최상위 블록 순서 변경                                       |
| `duplicate()` / `remove()` | 선택 블록 복제·삭제; 마지막 블록 삭제 시 빈 문단 유지       |
| `updateBlock(patch)`       | 선택 블록 속성 검증 후 변경                                 |
| `undo()` / `redo()`        | 문서 내용의 실행 취소·다시 실행                             |
| `openPalette()`            | 검색 가능한 블록 추가 창                                    |
| `importHTML(html)`         | 외부 HTML을 지원 스키마로 변환; 문서 교체                   |
| `uploadImage(file)`        | 현재 이미지 블록에 업로드; PNG/JPEG/GIF/WebP, 최대 5MB      |
| `focus()` / `destroy()`    | 포커스 / 이벤트·DOM·진행 중 작업 정리                       |
| `view`                     | 고급 통합용 ProseMirror EditorView                          |

`allowedBlocks`는 삽입 메뉴·삽입 명령·입력 규칙을 제한합니다. 기존 문서를 손실 없이 열기 위해 스키마 자체를 제거하지 않습니다. 허용하지 않는 종류의 문서를 저장하면 안 되는 서비스는 서버에서 별도로 검증해야 합니다. 외부 HTML 붙여넣기는 지원되는 서식만 유지합니다. 내부 질문 블록을 복사·붙여넣으면 설정을 유지하고 새 질문 ID를 부여합니다. `duplicate()`로도 복제할 수 있습니다.

블록 추가는 빈 문단에서 `/`를 입력하면 커서에 붙는 팝오버가 열립니다. 본문에서 `/검색어`를 입력하면 추천·기본 블록·폼 블록 메뉴가 즉시 필터링됩니다. 방향키와 Enter로 선택하는 동안 본문 포커스를 유지하고, 선택하면 `/검색어`를 해당 블록으로 바꿉니다. Esc·메뉴 닫기·바깥 클릭으로 취소하면 입력한 텍스트는 그대로 유지됩니다. 화면 아래에서는 위로 펼쳐지며 스크롤·화면 크기에 맞춰 위치를 보정합니다. 전체 메뉴는 Ctrl/⌘+Shift+K, 실행 취소는 Ctrl/⌘+Z, 다시 실행은 Ctrl/⌘+Shift+Z입니다. Alt+위/아래는 최상위 블록 이동이며 목록 안에서는 Tab/Shift+Tab으로 중첩을 변경합니다. 제목 입력 규칙은 `# `부터 `### `까지입니다.

`variant`, `showToolbar`, `extensions`, `allowedBlocks`, `nodeViews`, 외부 설정 호스트와 `mentions`의 종류·시작 문자·표시 이름은 생성 시 설정입니다. React의 `components`도 같은 수명을 가집니다. 이 구성을 변경할 때는 현재 문서를 유지하고 `key`를 바꿔 새 인스턴스를 만드세요.

`size`와 `inspectorMode`는 재마운트 없이 바꿀 수 있습니다. 크기만 바꿀 때 `key`를 변경하면 실행 취소 기록을 잃게 되므로 `size` prop 또는 `setSize()`를 사용하세요. `document` prop으로 다른 문서를 전달하면 `setDocument()`와 같이 전체 교체하며 기록을 초기화합니다. 문서 메타 제목과 호스트의 외부 UI 상태는 본문 실행 취소 기록에 포함되지 않습니다.

## 코멘트 에디터

짧은 댓글 입력에는 `variant: "comment"`를 사용하세요. 굵게·기울임·취소선·인라인 코드·링크의 다섯 아이콘과 작은 입력 영역을 제공합니다. 버튼은 접근성 이름, 선택 상태와 툴팁을 가지며, 툴바에서 좌우 방향키 또는 Home/End로 이동할 수 있습니다.

```tsx
"use client";

import { useState } from "react";
import type { CMSDocument } from "cms-editor-core";
import { CMSEditor, CMSRenderer } from "cms-editor-react";
import "cms-editor-core/style.css";

export function CommentEditor({
	initial,
	onSave,
}: {
	initial: CMSDocument;
	onSave: (document: CMSDocument) => void;
}) {
	const [document, setDocument] = useState(initial);
	return (
		<>
			<CMSEditor
				variant="comment"
				document={document}
				onChange={setDocument}
			/>
			<button type="button" onClick={() => onSave(document)}>등록</button>
			<CMSRenderer variant="comment" document={document} />
		</>
	);
}
```

`initial`은 한 번 생성한 `createDocument()` 또는 `parseDocument(savedJSON)` 결과를 전달합니다. SSR에서는 서버와 클라이언트가 같은 초기 문서를 사용해야 합니다. 빈 코멘트 검사, 등록 중 상태, 저장 API와 등록 후 초기화는 서비스에서 처리하세요. [실행 예제](../apps/docs/app/examples/comment/page.tsx)는 빈 등록 방지와 등록 후 초기화를 포함합니다.

React 없는 환경에서도 같은 옵션을 사용합니다.

```ts
import { createDocument } from "cms-editor-core";
import { createEditor } from "cms-editor-core/browser";
import "cms-editor-core/style.css";

const editor = createEditor(element, {
	variant: "comment",
	document: createDocument(),
	onChange: (document) => updateDraft(document),
});
// 등록 버튼에서 editor.getDocument()를 저장합니다.
// 화면 해제 시 editor.destroy()를 호출합니다.
```

- 툴바는 기본 표시됩니다. `showToolbar: false`로 숨길 수 있습니다.
- 블록 핸들, 슬래시 메뉴, 전체 블록 추가 창, 제목 선택과 블록 설정 UI는 제공하지 않습니다. 기본 삽입 종류는 본문입니다.
- Enter와 Shift+Enter는 줄바꿈입니다. 자동 제출 단축키는 없으며 실행 취소·다시 실행은 기존 단축키를 사용합니다.
- `variant`와 `showToolbar`는 생성 시 설정입니다. React에서 변경할 때는 문서를 유지하고 `key`를 바꾸세요.
- 코멘트 구성은 화면과 삽입 기능을 조정합니다. 전체 스키마를 유지하므로 기존 문서와 붙여넣기에는 다른 블록이 포함될 수 있습니다. 허용할 콘텐츠 종류는 저장 경계에서 검증하세요.
- 저장은 기존 `CMSDocument` JSON을 사용합니다. 읽기 화면에도 `<CMSRenderer variant="comment" document={document} />` 또는 `renderHTML(document, { variant: "comment" })`를 지정하면 편집 중 글자 크기·줄 높이·문단 간격·줄바꿈을 유지합니다. 별도 폼 패키지나 새 데이터 형식은 필요하지 않습니다.

## 표시 크기 변경

`CMSEditor`와 `CMSRenderer`에 같은 `size="sm" | "md" | "lg"`를 전달하세요. `EditorSize` 타입은 `cms-editor-core`에서 가져옵니다. React의 `size` prop 변경과 바닐라의 `editor.setSize(size)`는 문서·선택 영역·실행 취소 기록을 유지하며 내용 변경 이벤트를 발생시키지 않습니다. 재마운트할 필요가 없습니다.

```tsx
<CMSEditor variant="comment" size={size} document={document} onChange={setDocument} />
<CMSRenderer variant="comment" size={size} document={document} />
```

```ts
const editor = createEditor(element, { document, variant: "comment", size: "sm" });
editor.setSize("lg");
const html = renderHTML(document, { variant: "comment", size: "lg" });
editor.setSize(); // 구성의 기존 기본 크기로 복원
```

크기를 생략하면 기존 구성의 기본값을 사용합니다. 문서 구성의 생략값은 명시적인 `md`와 다릅니다. 호스트나 공통 조상에 지정한 공개 CSS 변수는 프리셋보다 우선합니다. 크기와 스타일은 `CMSDocument`에 포함하지 않습니다. [프리셋 표·공개 변수·상속 규칙](customization.md#크기-프리셋과-글-간격)을 참고하세요.

## 사람과 업무 태그

`mentions`에 검색 소스를 연결하면 `@김`처럼 입력할 때 후보가 나타납니다. 사람과 업무의 종류·시작 문자·검색 함수는 사용하는 서비스에서 정합니다. 코멘트와 문서 구성 모두 지원합니다.

```tsx
import type { MentionSource } from "cms-editor-core/browser";

const mentions: MentionSource[] = [
	{
		type: "person",
		trigger: "@",
		label: "사람",
		search: (query) => people.filter((person) => person.label.includes(query)),
	},
	{
		type: "task",
		trigger: "#",
		label: "업무",
		search: (query) => tasks.filter((task) => task.label.includes(query)),
	},
];

<CMSEditor variant="comment" document={document} onChange={setDocument} mentions={mentions} />;
// Vanilla: createEditor(element, { document, variant: "comment", mentions });
```

각 검색 결과는 `{ id, label, description?, href? }`입니다. `id`는 서비스의 안정적인 사용자·업무 ID, `label`은 표시 이름입니다. 선택한 결과는 텍스트와 분리된 인라인 태그로 저장합니다. `description`은 검색 후보에만 표시합니다. `href`를 제공하면 게시 화면에서 링크로 표시합니다.

서버 검색에서는 전달받은 `signal`을 `fetch`에 연결하세요. 검색어가 바뀌거나 메뉴가 닫히면 요청을 취소하며 늦게 도착한 결과는 무시합니다. 검색 중·빈 결과·검색 실패 상태는 에디터에서 표시합니다.

```ts
import { parseMention } from "cms-editor-core";
import type { MentionSource } from "cms-editor-core/browser";

const peopleSource: MentionSource = {
	type: "person",
	trigger: "@",
	label: "사람",
	async search(query, { signal }) {
		const response = await fetch(`/api/people?q=${encodeURIComponent(query)}`, { signal });
		if (!response.ok) throw new Error("사람을 검색하지 못했습니다.");
		const data: unknown = await response.json();
		if (!Array.isArray(data)) throw new Error("검색 결과가 올바르지 않습니다.");
		return data.map((item: unknown) => {
			if (!item || typeof item !== "object") throw new Error("검색 항목이 올바르지 않습니다.");
			const { id, label, href } = parseMention({ ...item, type: "person", trigger: "@" });
			return { id, label, href };
		});
	},
};
```

태그의 저장 데이터와 사용하는 API는 다음과 같습니다.

```ts
import { collectMentions } from "cms-editor-core";

// 자체 사람·업무 선택창에서도 현재 선택 위치에 삽입할 수 있습니다.
editor.insertMention({
	type: "person", id: "user-42", label: "김민지", trigger: "@", href: "/people/user-42",
});

const document = editor.getDocument();
const targets = collectMentions(document);
// [{ type: "person", id: "user-42", label: "김민지", trigger: "@", href: "/people/user-42" }]
```

JSON 노드 타입은 `mention`이고 속성에는 `type`, `entityId`, `label`, `trigger`, `href`가 들어갑니다. 공개 API의 `id`가 저장 속성의 `entityId`에 대응합니다. 같은 대상을 여러 번 태그해도 ID는 유지하며 `collectMentions`는 종류와 ID 조합으로 중복을 제거합니다. 저장된 태그의 검증·렌더링에는 검색 소스를 다시 등록할 필요가 없습니다. HTML 복사·가져오기에서도 대상 정보가 유지되며 일반 텍스트 복사는 `@김민지`처럼 표시합니다.

- 시작 문자는 공백이 아닌 기호 하나이며 종류와 시작 문자는 소스마다 고유해야 합니다. `/`는 블록 추가 명령에 예약되어 검색 소스에 등록할 수 없습니다.
- 문단 시작이나 공백·줄바꿈 뒤에서 검색합니다. 이메일 주소, 인라인 코드와 코드 블록에서는 검색하지 않습니다. 검색어의 공백은 검색을 종료합니다.
- 방향키로 후보를 이동하고 Enter로 선택합니다. Esc는 입력한 글자를 유지하고 닫습니다. 한글 조합 중 Enter는 후보를 선택하지 않습니다.
- 검색 결과는 최대 50개를 표시합니다. 선택하면 태그 뒤에 공백을 추가합니다. 일반 입력과 마찬가지로 실행 취소·다시 실행이 가능합니다.
- `mentions`의 종류·시작 문자·표시 이름은 생성 시 설정입니다. React에서 구성을 바꾸려면 `key`를 변경하세요. 검색 함수는 다시 렌더링한 최신 함수를 사용합니다.
- `insertMention()`은 코드 영역처럼 태그를 넣을 수 없는 위치에서는 `false`를 반환합니다. 잘못된 대상 정보와 안전하지 않은 URL에는 오류를 던집니다.
- 태그만 있는 코멘트도 내용으로 취급하세요. 빈 내용 검사에 텍스트뿐 아니라 `collectMentions(document).length`도 사용할 수 있습니다.

알림 전송, 대상 접근 권한과 저장은 서비스의 책임입니다. 클라이언트가 보낸 대상 ID를 서버에서 검증한 다음 `collectMentions` 결과를 알림이나 업무 연결에 사용하세요. 에디터 자체는 알림을 보내지 않습니다.

## 폼 실행과 서비스 제출

```ts
import { mountForm } from "cms-editor-form/browser";

const form = mountForm(container, {
  document: savedDocument,
  onSubmit: async (submission, signal) => {
    const response = await fetch("/api/responses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(submission),
      signal,
    });
    if (!response.ok)
      throw new Error("응답을 저장하지 못했습니다. 다시 시도해주세요.");
  },
  successMessage: "응답을 받았습니다.",
});
// form.getAnswers()로 현재 답변을 읽습니다.
// form.destroy()는 진행 중 제출의 AbortSignal도 취소합니다.
```

React에서는 `cms-editor-form/react`에서 가져온 `<CMSForm document={savedDocument} onSubmit={submit} />`을 사용합니다. `document` 객체가 교체되면 폼도 재생성되므로 응답 중 불필요하게 새 객체를 만들지 마세요. 제출 중 입력과 제출 버튼을 잠그며 실패하면 답변을 유지하고 다시 제출할 수 있습니다. 성공 후 버튼은 잠금 상태를 유지합니다.

서버는 클라이언트가 보낸 문서 정의를 믿지 말고 `documentId`로 승인된 문서를 읽은 뒤 `parseDocument`, `validateAnswers`, `createSubmission`을 적용하세요. 인증·권한·업로드 저장소·전송 재시도에 대한 서버 측 중복 방지는 사용하는 서비스의 책임입니다. 폼 필드 ID가 같으면 순서 변경 후에도 동일한 질문으로 취급합니다. 질문의 의미가 바뀌면 새 필드를 만들고, 발행된 문서 버전을 보관해 과거 응답의 의미를 유지하세요.

### React에서 기본 폼 연결하기

```tsx
"use client";

import { useState } from "react";
import { CMSEditor } from "cms-editor-react";
import { formTemplate } from "cms-editor-form";
import { CMSForm, FormKit } from "cms-editor-form/react";
import "cms-editor-core/style.css";
import "cms-editor-form/style.css";

const extensions = [FormKit];

export function FormBuilder() {
	const [document, setDocument] = useState(formTemplate);

	return (
		<>
			<CMSEditor document={document} extensions={extensions} onChange={setDocument} />
			<CMSForm
				document={document}
				extensions={extensions}
				onSubmit={async (submission, signal) => {
					const response = await fetch("/api/responses", {
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify(submission),
						signal,
					});
					if (!response.ok) throw new Error("응답을 저장하지 못했습니다.");
				}}
			/>
		</>
	);
}
```

`CMSForm`, `mountForm`, `useCMSForm`은 `extensions`를 생략하면 FormKit을 사용합니다. 다른 블록도 포함된 문서에는 전체 등록 목록을 전달하세요. `FormField`와 `SubmitButton`은 각 런타임 엔트리에서 개별로 가져와 필요한 편집 블록을 등록할 수 있습니다.

### 앱의 컴포넌트로 응답 폼 만들기

아래 폼은 단문 질문만 있는 문서를 받습니다. `onSubmit`에는 실제 저장 함수를 전달하세요. 입력 방식이 더 필요하면 질문의 `kind`에 맞는 컨트롤을 렌더링하세요.

```tsx
"use client";

import { useId } from "react";
import type { CMSDocument } from "cms-editor-core";
import { collectFields, type Submission } from "cms-editor-form";
import { useCMSForm } from "cms-editor-form/react";

export function ShortAnswerForm({
	document,
	onSubmit,
}: {
	document: CMSDocument;
	onSubmit: (value: Submission, signal: AbortSignal) => Promise<void>;
}) {
	const form = useCMSForm({ document, onSubmit });
	const prefix = useId();
	const disabled = form.status === "pending" || form.status === "success";

	return (
		<form noValidate onSubmit={form.submit}>
			{collectFields(form.document).map(({ attrs }) => {
				const key = String(attrs?.fieldId);
				const id = `${prefix}-${key}`;
				const error = form.errors[key];
				return (
					<div key={key}>
						<label htmlFor={id}>{String(attrs?.label)}</label>
						<input
							id={id}
							value={String(form.answers[key] ?? "")}
							disabled={disabled}
							aria-required={Boolean(attrs?.required)}
							aria-invalid={Boolean(error)}
							aria-describedby={`${id}-error`}
							onChange={(event) => form.setAnswer(key, event.currentTarget.value)}
						/>
						<p id={`${id}-error`} role="alert">{error}</p>
					</div>
				);
			})}
			<button type="submit" disabled={disabled}>보내기</button>
			<p role="status">{form.status === "success" ? "제출 완료" : form.error}</p>
		</form>
	);
}
```

`useCMSForm`은 답변, 오류, 상태와 중복 제출 방지를 제공합니다. 문서 내용이 바뀌면 답변을 초기화하고 진행 중 요청을 취소합니다. `initialAnswers`는 처음 마운트하거나 문서를 교체할 때 사용합니다. 자체 질문 타입을 만든 경우 응답 수집과 검증도 앱에서 구현하세요. FormKit의 도우미는 FormKit의 `field` 노드를 처리합니다.

## 데이터 형식과 버전 정책

```ts
interface CMSDocument {
  schemaVersion: 1;
  id: string;
  title: string;
  content: JSONNode; // ProseMirror doc: 블록, 인라인 텍스트, marks
}
interface Submission {
  documentId: string;
  schemaVersion: 1;
  answers: Record<string, string | string[]>; // key = fieldId
}
```

각 블록에는 고유 `id`, 질문에는 별도 `fieldId`가 있습니다. 이동 시 유지하고 복제 시 새로 발급합니다. 체크리스트의 완료 표시는 문서 상태이며, 폼 질문 응답과 구분합니다. 숫자 응답은 사용자가 입력한 문자열로 전달하고 범위·숫자 여부를 검증합니다.

`parseDocument(unknown)`는 v1만 허용합니다. 지원하지 않는 버전·블록·속성, 중복 ID, 잘못된 중첩, 위험한 URL은 명시적으로 오류 처리하며 원본을 덮어쓰지 않습니다. 버전이 추가될 때마다 별도 마이그레이션 함수를 작성하고 기존 저장 문서 fixture로 검증해야 합니다. 현재 변환할 과거 형식은 없으므로 암묵적인 마이그레이션은 하지 않습니다.

## 출력과 SSR

```ts
import { parseDocument, renderHTML } from "cms-editor-core";
import { FormKit } from "cms-editor-form";
const extensions = [FormKit];
const document = parseDocument(savedJSON, extensions);
const html = renderHTML(document, { extensions, showTitle: true });
```

이 함수는 Node.js에서도 동작하며 사용자 텍스트와 속성을 이스케이프합니다. `<CMSRenderer document={document} extensions={extensions} />`로 React에서 표시할 수도 있습니다. 폼 필드는 정적 출력에서 비활성화되고 제출 버튼은 숨겨집니다. 응답 가능한 화면은 `CMSForm`/`mountForm`을 사용하세요. 이미지와 링크에는 허용된 URL 형식만 적용합니다. 커스텀 확장은 서비스 개발자가 작성하는 신뢰된 코드이며 외부에서 제공된 실행 코드를 등록해서는 안 됩니다.

여러 렌더러를 같은 페이지에 직접 출력할 때는 `idPrefix`를 서로 다르게 지정하세요. React 렌더러와 DOM 폼 마운트는 자동으로 고유 prefix를 부여합니다.

## 커스텀 블록

```ts
import type { BlockExtension } from "cms-editor-core";
const callout: BlockExtension = {
  name: "callout",
  label: "알림 상자",
  spec: {
    content: "inline*",
    attrs: { tone: { default: "info" } },
    toDOM: () => ["aside", { class: "callout" }, 0],
  },
  validate(attrs) {
    if (attrs.tone !== "info")
      throw new Error("지원하지 않는 알림 종류입니다.");
  },
};
```

에디터, `parseDocument`, `renderHTML`, 폼에 같은 `extensions: [FormKit, callout]`를 전달하세요. `group: block`과 블록 ID 속성은 코어가 부여합니다. `toDOM`은 SSR 호환을 위해 DOM 노드 대신 배열 형태의 DOMOutputSpec을 반환해야 합니다. 복잡한 편집 UI는 `nodeViews`로 ProseMirror NodeView를 전달하고, 서비스의 설정 UI에서 `updateBlock`을 사용합니다. [바닐라 예제](../apps/vanilla/main.ts)에서 등록과 사용을 확인할 수 있습니다.

### 블록 확장 옵션

| 옵션 | 동작 |
| --- | --- |
| `name`, `label`, `spec` | 저장 타입, 기본 표시 이름, ProseMirror NodeSpec을 지정합니다. |
| `validate(attrs)` | 지원하지 않는 속성값에 오류를 던집니다. |
| `menu` | 메뉴 항목마다 `attrs`로 초기값을 지정합니다. `false`를 지정하면 슬래시 메뉴와 전체 추가 목록에서 숨깁니다. |
| `uniqueAttributes` | 스키마에 정의한 속성에 별도 ID를 부여합니다. 생성과 복제 시 새 ID를 발급하고 이동과 편집에서는 유지합니다. |
| `nodeView` | 브라우저에서 블록의 ProseMirror NodeView를 연결합니다. |
| `inspectorHint` | 블록 설정 영역에 안내 문구를 표시합니다. |
| `renderHTML` | 읽기용 HTML을 반환합니다. 생략하면 `spec.toDOM`을 사용합니다. |

## UI 라벨과 안내 문구

기본 UI는 한국어입니다. `labels` 옵션으로 툴바의 add, undo, redo, bold, italic, strike, link 접근성 라벨을 지정하세요. 입력 안내는 `placeholder`, 폼 완료 문구는 `successMessage`로 설정합니다. 색상, 글꼴과 마크업을 바꾸려면 [디자인 커스터마이징](customization.md)을 참고하세요.

## 사이드 패널 없이 사용하기

문서 구성의 상단 편집 툴바는 기본적으로 표시하지 않습니다. 고정 툴바가 필요한 통합에서는 생성 옵션 또는 React prop에 `showToolbar: true`를 지정할 수 있습니다. 코멘트 구성은 다섯 아이콘 툴바가 기본 표시되며 `showToolbar: false`로 숨깁니다.

문서 구성에서 별도 `inspectorElement`를 전달하지 않으면 블록 설정이 팝오버로 열립니다. 질문 제목·도움말·입력 안내·선택지·필수 여부·숫자 범위는 질문 블록 안에서 바로 수정합니다. 왼쪽 6점 핸들을 드래그해 순서를 바꾸고, 호버 또는 길게 누르기로 복제·삭제 아이콘 메뉴를 열 수 있습니다. 목록 항목 핸들의 메뉴는 해당 항목에만 적용됩니다. 제출 버튼은 문구를 직접 편집하고 정렬 아이콘으로 배치합니다. 이미지는 블록의 `설정` 버튼으로, 토글은 핸들 메뉴의 설정 아이콘으로 수정합니다.

```tsx
import { CMSEditor } from "cms-editor-react";
import { FormKit } from "cms-editor-form/react";

<CMSEditor
  document={document}
  extensions={[FormKit]}
  onChange={setDocument}
  inspectorMode="popover"
/>
```

외부 설정 패널을 연결할 때는 `inspectorElement`(React는 `inspectorRef`)와 `inspectorMode: 'inline'`을 사용합니다. 외부 요소만 전달한 경우 기본값은 `inline`입니다.

- `setInspectorMode('inline' | 'popover')`: 설정 UI 위치만 전환하며 문서, 선택, 실행 취소 기록을 유지합니다. React의 `inspectorMode` prop도 재마운트 없이 변경할 수 있습니다.
- `openInspector('toolbar' | 'block')`: 현재 블록의 설정을 엽니다.
- `closeInspector()`: 팝오버를 닫습니다. 화면을 숨기거나 미리보기로 바꿀 때 호출하세요.

설정 UI는 코어가 소유한 별도 DOM 노드이므로 외부 호스트의 다른 내용을 삭제하거나 React가 소유한 호스트를 이동하지 않습니다. 스튜디오의 패널 표시 여부는 문서 데이터와 별도로 현재 브라우저에 저장됩니다.

질문을 직접 편집할 때 DOM 입력 요소를 유지하여 커서와 한글 조합을 보존합니다. IME 조합은 완료 시 커밋하고, 일반 유효한 입력은 즉시 문서 변경 이벤트를 발생시킵니다. 빈 질문 제목이나 중복 선택지는 저장하지 않으며 포커스를 떠나면 이전 유효 값으로 복원하고 오류를 표시합니다. 질문 내용 편집은 기존 실행 취소/다시 실행 기록에 포함되고, 질문 ID는 바뀌지 않습니다.

## 블록 핸들

일반 블록 왼쪽에는 블록 핸들, 글머리·번호 목록에는 각 항목의 왼쪽 핸들이 표시됩니다. 목록 항목은 같은 목록 안에서 순서를 바꾸며, 중첩 목록과 항목 안의 내용은 함께 이동합니다. 중첩 목록의 항목에도 개별 핸들을 제공합니다. 목록 전체 이동은 문서 구조 패널에서 사용할 수 있습니다.

- 데스크톱: 핸들 드래그로 순서를 변경하고, 호버하면 핸들 위에 가로형 아이콘 메뉴를 엽니다. 메뉴에는 이동 항목이 없으며, 각 아이콘에 호버하거나 키보드 포커스를 두면 이름이 상단 툴팁으로 표시됩니다. 상단 공간이 부족하면 화면 안쪽 아래로 전환합니다.
- 모바일: 핸들을 약 0.5초 누르면 작업 메뉴를 엽니다. 누른 뒤 움직이면 드래그로 처리하며, 짧은 탭은 블록만 선택합니다. 본문 영역에서는 일반 스크롤과 직접 편집을 유지합니다.
- 키보드: 핸들에 포커스를 둔 뒤 Enter/Space/아래 방향키로 메뉴를 열고, 좌우 방향키로 항목을 선택합니다. Alt+위/아래로 순서를 바꿀 수도 있습니다. 목록 항목 핸들에서는 Tab/Shift+Tab으로 들여쓰기·내어쓰기를 할 수 있으며, 중첩 단계가 바뀌어도 같은 핸들의 포커스를 유지합니다. Esc는 메뉴나 진행 중 드래그를 취소합니다.

드래그 중 삽입선을 표시하고 화면 또는 스크롤 컨테이너 가장자리에서 자동 스크롤합니다. 놓는 시점에 한 번만 문서를 변경하므로 한 번의 실행 취소로 복원할 수 있습니다. 블록 ID와 질문 ID는 유지합니다. 편집기 바깥에 놓기, pointercancel, 창 비활성화, 문서 교체 시 드래그를 취소합니다.

핸들과 메뉴는 편집 DOM 바깥에 배치되어 저장 JSON, 복사된 콘텐츠, 게시 화면과 응답 폼에 포함되지 않습니다. `destroy()`에서 포인터 캡처·타이머·스크롤 처리·관찰자를 정리합니다.

핸들은 평소 낮은 불투명도로 표시하며 호버·포커스·드래그 시 선명해집니다. 드래그 중에는 블록 모양의 미리보기가 포인터를 부드럽게 따라가고 주변 블록이 예상 위치로 이동합니다. 놓거나 취소하면 약 220ms 동안 정착합니다. 시각적 이동과 드롭 판정 좌표를 분리해 흔들리는 재정렬을 방지하고, 실제 문서는 드롭 시 한 번만 변경합니다. `prefers-reduced-motion: reduce`에서는 보간·정착 효과 없이 같은 기능을 제공합니다.

핸들은 각 블록 상단에 맞추고 편집 콘텐츠보다 위에 표시합니다. 핸들 자체에는 테두리나 포커스 외곽선을 쓰지 않으며, 키보드 포커스는 배경색과 대비로 구분합니다. 메뉴 아이콘은 접근 가능한 이름을 유지하고, 툴팁은 화면 가장자리를 넘지 않도록 위치를 조정합니다.

제출 블록의 `attrs.align`은 `left | center | right`이며 생략한 기존 문서는 `left`로 처리합니다. 문구와 정렬은 JSON·클립보드·실행 취소 기록에 보존되며 `CMSForm`/`mountForm` 출력에도 적용됩니다.

툴바 없이 `/`로 블록을 추가하고 `Cmd/Ctrl+Z`로 실행 취소, `Cmd/Ctrl+Shift+Z`로 다시 실행합니다. `Cmd/Ctrl+B`·`I`로 굵게·기울임을 적용하고, 목록의 `Tab`·`Shift+Tab`으로 들여쓰기·내어쓰기를 합니다. `showToolbar`는 생성 시 옵션입니다.

목록 본문에서 클릭 직후 Tab을 누를 때도 실제 브라우저 커서 위치를 기준으로 들여씁니다. 이전 항목이 없는 첫 항목에서는 들여쓰기하지 않고 본문 포커스를 유지합니다. 목록 밖의 Tab은 일반 포커스 이동을 유지합니다.

## 이전 코드에서 FormKit으로 옮기기

기존 문서의 `field`와 `submit` JSON은 FormKit으로 엽니다. `formTemplate`, `fieldBlock`, `collectFields`, `validateAnswers`, `createSubmission`, `Answers`, `Submission`은 `cms-editor-form`에서 가져오세요. `CMSForm`은 `cms-editor-form/react`에서, `mountForm`은 `cms-editor-form/browser`에서 가져옵니다. 편집기, 파서, 렌더러에 FormKit을 등록하고 `cms-editor-form/style.css`를 가져오세요.
