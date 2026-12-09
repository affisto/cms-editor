# 에디터와 폼 디자인 바꾸기

일반적인 조절은 공개 옵션과 프리셋으로 시작하고, 세부 값은 공개 CSS 변수로 지정하세요. 편집기와 읽기 화면은 같은 `variant`, `size`와 테마를 사용합니다. 표시 설정은 문서 JSON에 저장하지 않습니다.

| 바꾸려는 항목 | 사용할 API |
| --- | --- |
| 문서 또는 코멘트 구성 | `variant="document"` 또는 `variant="comment"` |
| 본문·툴바 아이콘·아이콘 버튼 크기 | `size="sm"`, `"md"`, `"lg"` |
| 글자·아이콘 크기와 글 간격의 개별 값 | 아래의 공개 `--cms-*` 변수 |
| 색상과 글꼴 | `--color-*`, `--font-body` |
| 질문 편집 UI 또는 새 블록 | `components`, `extensions`, `nodeViews` |

이 파일은 디자인 가이드 원본입니다. npm 패키지에는 동일한 내용이 `CUSTOMIZATION.md`로 포함됩니다.

## 색상과 글꼴 적용하기

기본 CSS를 한 번 가져오세요. FormKit의 기본 UI를 쓰는 경우 폼 CSS도 가져옵니다. 호스트에 지정하는 공개 변수는 라이브러리 CSS의 로드 순서와 관계없이 상속됩니다.

```tsx
import "cms-editor-core/style.css";
import "cms-editor-form/style.css";
import "./brand-editor.css";
```

호스트의 `className`에 색상과 글꼴을 지정하세요. 편집기, 응답 폼, 읽기 화면에 같은 클래스를 적용할 수 있습니다.

```css
.brand-editor {
	--color-surface: #fff;
	--color-ink: #192b24;
	--color-muted: #51665d;
	--color-rule: #cbd8d1;
	--color-soft: #f3f7f5;
	--color-accent: #1c684e;
	--color-tint: #e5f2eb;
	--color-on-accent: #fff;
	--color-error: #a82538;
	--color-overlay: rgb(15 31 24 / 0.4);
	--color-shadow: rgb(15 31 24 / 0.2);
	--font-body: "Pretendard", system-ui, sans-serif;

	background: var(--color-surface);
}

.brand-editor--dark {
	color-scheme: dark;
	--color-surface: #18241f;
	--color-ink: #edf6f0;
	--color-muted: #b2c5ba;
	--color-rule: #496255;
	--color-soft: #23342b;
	--color-accent: #8ddcbb;
	--color-tint: #294638;
	--color-on-accent: #132a20;
	--color-error: #ffa7b4;
	--color-overlay: rgb(0 0 0 / 0.6);
	--color-shadow: rgb(0 0 0 / 0.35);
}
```

페이지마다 다른 팔레트가 필요하면 각 편집기에 다른 클래스를 주세요. 다크 모드 버튼이나 시스템 테마 설정은 앱에서 관리하고, 어두운 화면에만 두 번째 클래스를 붙입니다. 전역 테마는 문서 JSON과 별도로 저장하세요. 편집 중 테마 클래스만 바꿀 때는 `key`가 그대로 유지되어야 합니다.

```tsx
<CMSEditor
	className={dark ? "brand-editor brand-editor--dark" : "brand-editor"}
	document={document}
	onChange={setDocument}
/>
```

바닐라 환경에서는 `createEditor(element, options)`의 `element`에 클래스를 붙이세요. `CMSForm`과 `CMSRenderer`는 각각 `className`을 받습니다. `mountForm`과 `renderHTML`을 직접 쓰는 경우 결과를 표시하는 요소에 클래스를 붙이세요.

슬래시 메뉴, 블록 핸들과 팝오버 설정은 편집기 안에서 CSS 변수를 상속합니다. `inspectorRef`나 `inspectorElement`로 외부 설정 패널을 연결하면 해당 요소에도 테마 클래스를 적용하거나 테마가 지정된 공통 요소 안에 두세요.

## 크기 프리셋과 글 간격

`size`는 `"sm" | "md" | "lg"`입니다. 편집기와 읽기 화면에 같은 값을 전달하세요.

| size | 본문 | 툴바 아이콘 | 아이콘 버튼 |
| --- | --- | --- | --- |
| `sm` | 14px | 16px | 36px |
| `md` | 16px | 20px | 44px |
| `lg` | 18px | 24px | 48px |

명시한 크기는 문서·코멘트 구성과 화면 너비에 관계없이 같은 값을 사용합니다. `size`를 생략하면 기존 모양을 유지합니다. 코멘트는 본문 16px·아이콘 20px·버튼 44px이며, 문서 본문은 데스크톱 15px·600px 이하 화면 14px입니다. 따라서 문서에서 생략한 값과 명시적인 `md`는 다릅니다.

```tsx
"use client";

import { useState } from "react";
import { CMSEditor, CMSRenderer } from "cms-editor-react";
import type { CMSDocument, EditorSize } from "cms-editor-core";
import "cms-editor-core/style.css";

export function CommentComposer({ initial }: { initial: CMSDocument }) {
	const [document, setDocument] = useState(initial);
	const [size, setSize] = useState<EditorSize>("md");

	return (
		<section>
			<button type="button" onClick={() => setSize("sm")}>작게</button>
			<button type="button" onClick={() => setSize("md")}>보통</button>
			<button type="button" onClick={() => setSize("lg")}>크게</button>
			<CMSEditor variant="comment" size={size}
				document={document} onChange={setDocument} />
			<CMSRenderer variant="comment" size={size} document={document} />
		</section>
	);
}
```

`initial`에는 한 번 생성한 `createDocument()` 또는 저장 값을 검증한 `parseDocument()` 결과를 전달하세요. 서버 렌더링을 사용하면 서버와 클라이언트에 같은 초기 문서를 전달합니다.

`size` prop은 `key`를 바꾸지 않고 갱신하세요. 크기 변경은 문서·선택 영역·실행 취소 기록을 유지하며 `onChange`를 발생시키지 않습니다. 바닐라와 HTML 출력도 같은 크기를 사용합니다.

```ts
import { createDocument, renderHTML } from "cms-editor-core";
import { createEditor } from "cms-editor-core/browser";
import "cms-editor-core/style.css";

const element = document.querySelector<HTMLElement>("#editor");
if (!element) throw new Error("에디터를 표시할 요소가 없습니다.");
const editor = createEditor(element, {
	document: createDocument(), variant: "comment", size: "sm",
});
editor.setSize("lg");
const html = renderHTML(editor.getDocument(), { variant: "comment", size: "lg" });
editor.setSize(); // 기존 구성의 기본 크기로 돌아갑니다.
// 화면을 해제할 때 editor.destroy()를 호출하세요.
```

세부 조정에는 아래 공개 변수를 사용하세요. `px`나 `rem`처럼 편집기와 렌더러에서 동일하게 해석되는 길이를 권장합니다.

| 공개 변수 | 조정 대상 | 생략 시 |
| --- | --- | --- |
| `--cms-font-size` | 본문·본문 크기의 UI | 프리셋 또는 구성 기본값 |
| `--cms-icon-size` | 툴바 아이콘 | 프리셋 또는 기존 아이콘 크기 |
| `--cms-toolbar-button-size` | 툴바 아이콘 버튼의 너비·높이 | 프리셋 또는 기존 버튼 크기 |
| `--cms-line-height` | 본문의 줄 높이 | `1.7` |
| `--cms-paragraph-spacing` | 문단 간격 | 코멘트 `8px`, 문서 `12px`, 문서 목록 안 `4px` |

```css
.comment-theme {
	--cms-font-size: 17px;
	--cms-icon-size: 22px;
	--cms-toolbar-button-size: 46px;
	--cms-line-height: 1.8;
	--cms-paragraph-spacing: 10px;
}
```

```tsx
<section className="comment-theme">
	<CMSEditor variant="comment" size="sm" document={document} onChange={setDocument} />
	<CMSRenderer variant="comment" size="sm" document={document} />
</section>
```

우선순위는 소비자 공개 변수, 크기 프리셋, 기존 구성 기본값 순서입니다. 위 예제는 `sm`이어도 본문이 17px이며, 이후 `size`를 변경해도 변수 값이 우선합니다. 공통 조상 대신 각 컴포넌트의 `className`이나 바닐라 호스트에 클래스를 지정할 수도 있습니다. 서로 다른 편집기의 프리셋은 분리되며 공통 조상의 공개 변수만 의도적으로 상속합니다.

`--cms-icon-size`와 `--cms-toolbar-button-size`는 툴바의 아이콘 컨트롤에 적용됩니다. 링크 대화상자의 텍스트 버튼에는 정사각형 크기를 강제하지 않습니다. 본문 크기 옵션은 제목 단계의 크기나 커스텀 블록이 직접 지정한 스타일을 일괄 변경하는 옵션이 아닙니다.

`CMSEditor`와 `CMSRenderer`는 실행 중 `size` 변경을 반영합니다. `CMSForm`과 `mountForm`도 `RenderOptions`의 `size`를 받아 처음 만드는 문서 본문에 적용하지만, 입력 컨트롤과 제출 버튼에는 별도의 폼 스타일이 적용됩니다. 현재 `CMSForm`은 `size` prop만 바뀌면 내부 DOM을 갱신하지 않습니다. 답변 작성 중 디자인을 바꾸려면 호스트의 공개 CSS 변수를 사용하고, 응답 UI를 직접 구성하려면 `useCMSForm`을 사용하세요.

표시 설정은 `CMSDocument`에 저장하지 않습니다. 앱의 표시 설정으로 관리하세요. 내부 `.cms-*` 선택자와 `--_cms-*` 변수는 커스터마이징 계약이 아닙니다. 블록 자체의 마크업과 UI를 바꾸려면 아래 컴포넌트 API와 [블록 확장 가이드](extensions.md)를 사용하세요.

크기를 변경해도 차이가 보이지 않으면 호스트나 조상에 설정한 공개 변수를 확인하세요. 변수 값을 제거하면 선택한 프리셋이 다시 적용됩니다. 편집과 출력의 간격이 다르면 두 화면의 `variant`, `size`, 테마 클래스를 함께 확인하세요.

## 질문과 제출 버튼의 편집 UI 교체하기

`FormKit`을 등록한 `CMSEditor`의 `components`에 앱의 컴포넌트를 연결하세요. 질문 키는 `field`이고 제출 버튼 키는 `submit`입니다. 교체할 키만 지정하세요.

- 컴포넌트는 `BlockViewProps`의 `attrs`, `selected`, `updateAttributes`를 받습니다. 질문의 `kind`, `label`, `required` 같은 속성을 읽고 수정값을 `updateAttributes`로 전달하세요.
- `components`는 자식 콘텐츠가 없는 atom 블록의 **편집 화면**에 적용됩니다. 속성 변경은 FormKit의 검증과 에디터의 실행 취소 기록을 거칩니다. [질문 편집 컴포넌트 예제](../apps/docs/app/examples/custom-blocks/page.tsx)
- `components`, `extensions`, `allowedBlocks`, `nodeViews`는 마운트 시 설정됩니다. 구성 자체를 바꿀 때는 현재 문서를 상태에 보관한 뒤 `key`를 변경해 에디터를 다시 마운트하세요.

외부 설정 패널, 상단 툴바, 입력 안내가 필요하면 [통합 가이드](integration.md#사이드-패널-없이-사용하기)를 참고하세요.

## 응답 화면과 읽기 화면 꾸미기

- **기본 응답 폼.** `CMSForm`과 `mountForm`은 정해진 폼 마크업을 렌더링합니다. 위 CSS를 적용하고 `successMessage`로 제출 완료 문구를 바꾸세요.
- **직접 만든 응답 폼.** 마크업이나 컨트롤을 교체하려면 `useCMSForm`의 `answers`, `errors`, `status`, `setAnswer`, `submit`을 앱의 폼에 연결하세요. 앱에서 라벨, 입력, 오류와 제출 버튼을 렌더링하고 `onSubmit`에서 전송합니다. [응답 폼 통합 예제](integration.md#앱의-컴포넌트로-응답-폼-만들기)
- **읽기 화면.** `CMSRenderer`와 `renderHTML`은 확장 정의의 `renderHTML` 또는 `spec.toDOM`으로 HTML을 출력합니다. 모양은 호스트 CSS로 바꾸고, 블록 마크업 변경은 해당 확장의 출력 정의에 적용하세요. [새 블록 만들기](extensions.md)
