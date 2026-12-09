# Blockroom · CMS Editor

문서, 코멘트, 노션식 작업 노트와 폼을 만드는 재사용 가능한 웹 편집기입니다. React 컴포넌트와 프레임워크 독립 DOM API를 제공하며, 개발자는 저장·업로드·검색·제출 함수를 연결합니다.

일반적인 화면 구성은 `variant`, `size` 같은 공개 옵션으로, 세부 디자인은 공개 CSS 변수로 조절합니다. 편집기와 읽기 화면에 같은 설정을 적용하세요. 라이브러리 개발 기준은 [AGENTS.md](AGENTS.md)에 정리합니다.

| 사용 목적 | 구성 | 필요한 패키지 |
| --- | --- | --- |
| 문서·게시글 | `CMSEditor`, 고정 툴바가 필요하면 `showToolbar` | `cms-editor-core`, `cms-editor-react` |
| 짧은 코멘트 | `variant="comment"`, 아이콘 툴바 기본 표시 | `cms-editor-core`, `cms-editor-react` |
| 설문·입력 폼 | `extensions={[FormKit]}`, 응답 화면은 `CMSForm` | 위 두 패키지와 `cms-editor-form` |
| React 없는 앱 | `createEditor(element, options)` | `cms-editor-core` |

## 사용 예제 영상

디자인 워크숍 신청 폼을 편집하고 미리보기에서 응답을 제출하는 예제입니다. 질문 제목을 바꾸고 숫자 질문을 추가한 뒤, 필수 입력 오류를 확인하고 `demo@example.com`으로 제출합니다.

[![Blockroom의 디자인 워크숍 신청 폼 편집 및 제출 영상](docs/media/cms-editor-demo.gif)](docs/media/cms-editor-demo.mp4)

[전체 영상 (MP4)](docs/media/cms-editor-demo.mp4)

## 실행

Node.js 22.14 이상과 npm 11.5.1을 사용합니다. `nvm use`로 CI와 같은 Node.js 22를 선택할 수 있습니다.

```sh
npm ci
npm run build:packages
npm run dev --workspace=docs
```

폼 제작 스튜디오: **http://127.0.0.1:4310**

코멘트·태그·크기 조절 예제: **http://127.0.0.1:4310/examples/comment**

```sh
npm run dev --workspace=vanilla  # http://127.0.0.1:4173 — React 없는 예제
npm run dev --workspace=web     # http://localhost:8000 — Gatsby 예제
npm run dev                    # 패키지 빌드 후 세 앱 실행
```

스튜디오는 기본적으로 상단 편집 툴바와 양쪽 패널 없이 열립니다. `/`로 내용을 넣고, 질문 제목·도움말·입력 안내·선택지·필수 여부는 블록에서 바로 수정하세요. 블록 왼쪽의 6점 핸들을 드래그해 순서를 바꾸고, 데스크톱에서는 핸들에 마우스를 올리거나 모바일에서는 길게 눌러 핸들 위의 가로형 아이콘 메뉴를 여세요. 복제·삭제 아이콘에 마우스를 올리면 기능 이름이 표시됩니다. 제출 버튼은 문구를 직접 편집하고 블록 안의 정렬 아이콘으로 왼쪽·가운데·오른쪽 배치를 지정합니다. 이미지는 `설정`에서 수정할 수 있습니다. 새 문서와 문서 전환은 본문 위에서 사용할 수 있고, 상단 `패널` 버튼으로 기존 사이드 패널을 켜거나 끌 수 있습니다. 미리보기에서 폼에 응답할 수 있습니다. 문서 메뉴의 JSON 가져오기·내보내기와 응답 내보내기를 사용할 수 있습니다. 새 문서는 기존 문서를 `내 문서`에 보관합니다.

**데모의 문서·이미지·응답은 현재 브라우저에만 저장됩니다.** 서버에 게시하거나 외부 응답을 수집하려면 사용하는 서비스의 저장·업로드·제출 API를 연결하세요. 브라우저 저장 공간을 초과하면 오류가 표시되며 JSON으로 내보낼 수 있습니다. 실제 사용자 데이터는 서비스 서버에서 검증하고 저장해야 합니다.

## 제공 기능

- 문서: 본문, 제목 1–3, 목록, 중첩 목록, 체크리스트, 인용, 코드, 구분선, 이미지, 토글
- 서식: 굵게, 기울임, 취소선, 인라인 코드, 링크, HTML 붙여넣기
- 코멘트: 작은 입력 영역, 기본 아이콘 툴바, 편집·읽기 화면의 동일한 본문 스타일
- 태그: 서비스가 제공하는 사람·업무 검색, 비동기 요청 취소, 대상 ID를 보존하는 인라인 태그
- 디자인: `sm`·`md`·`lg` 크기 프리셋, 실시간 크기 변경, 공개 CSS 변수 재정의
- 폼: 단문·장문·이메일·숫자·단일 선택·다중 선택·드롭다운·제출 버튼
- 질문 설정: 제목, 설명, 필수 여부, 입력 안내, 선택지, 숫자 범위
- 편집: `/` 검색, 블록 추가·복제·삭제·이동, 6점 핸들 및 문서 구조에서 드래그 정렬, 실행 취소·다시 실행
- 이미지: 업로드 어댑터, 진행·실패 상태, 재시도, 주소 입력, 대체 텍스트, 캡션, 너비
- 응답: 검증, 오류 메시지, 중복 제출 방지, 제출 중·성공·실패 상태, 취소 신호
- 문서 데이터와 응답 분리, 안정적인 블록/질문 ID, JSON 검증, 버전 확인
- DOM 없이 실행 가능한 HTML 렌더러, 기본 URL 검증과 HTML 이스케이프
- CSS 변수 테마, 블록 허용 목록, 커스텀 블록 스키마 및 NodeView 등록

## 패키지 구조

| 경로                       | 책임                                                        |
| -------------------------- | ----------------------------------------------------------- |
| `packages/editor-core`     | 문서 규격, 검증, ProseMirror 스키마, HTML 렌더러            |
| `cms-editor-core/browser` | 프레임워크 독립적인 DOM 에디터                 |
| `packages/editor-react`    | `CMSEditor`, `CMSRenderer`, React 블록 컴포넌트 연결            |
| `packages/editor-form` | 선택형 FormKit, 기본 폼 UI, 응답 검증과 `useCMSForm` |
| `apps/docs`                | 비개발자용 폼 제작 스튜디오, 브라우저 저장 어댑터           |
| `apps/vanilla`             | React 없이 사용, 소비자가 정의한 알림 블록 예제             |
| `apps/web`                 | Gatsby에서 같은 React 패키지 사용                           |
| `packages/ui/editor`       | 기존 경로 호환을 위한 새 패키지 재노출                      |
| `packages/prosemirror`     | 이전 예제 패키지, 새 에디터의 실행 의존성에는 포함되지 않음 |

## React에서 사용

문서와 코멘트에는 두 패키지를 설치하고 스타일을 한 번 가져옵니다. 저장소 안에서는 앞의 패키지 빌드 명령을 사용하세요.

```sh
npm install cms-editor-core cms-editor-react
```

폼이 필요하면 `cms-editor-form`을 추가로 설치합니다.

```tsx
"use client";
import { useState } from "react";
import { CMSEditor } from "cms-editor-react";
import type { CMSDocument } from "cms-editor-core";
import "cms-editor-core/style.css";

export function Composer({ initial }: { initial: CMSDocument }) {
  const [document, setDocument] = useState(initial);
  return <CMSEditor document={document} onChange={setDocument} />;
}

// createDocument()는 한 번 생성해 유지하거나 저장된 문서를 parseDocument()로 검증해 전달하세요.
// 서버 렌더링 시 서버와 클라이언트가 동일한 초기 문서를 사용해야 합니다.
```

React 외 환경에서는 `createEditor(element, options)`를 사용하고 화면이 사라질 때 `destroy()`를 호출합니다. 폼은 `cms-editor-form/react`의 `FormKit`을 `extensions`에 등록하면 사용할 수 있습니다.

### 코멘트 에디터

짧은 댓글이나 의견 입력에는 `variant="comment"`를 지정하세요. 굵게·기울임·취소선·인라인 코드·링크 아이콘 툴바와 작은 입력 영역을 제공합니다. 폼 패키지는 필요하지 않습니다.

```tsx
<CMSEditor variant="comment" size="sm"
	document={document} onChange={setDocument} />
<CMSRenderer variant="comment" size="sm" document={document} />
```

`CMSRenderer`도 `cms-editor-react`에서 가져옵니다. 양쪽의 `variant`와 `size`를 맞추면 글자 크기와 줄·문단 간격을 유지합니다. 코멘트 구성에는 블록 핸들, `/` 메뉴, 제목 선택과 블록 설정 UI가 없습니다. Enter는 줄바꿈이며 등록 버튼과 저장 API는 사용하는 서비스에서 연결합니다. 원본은 기존 `CMSDocument` JSON으로 저장합니다. [통합 방법](docs/integration.md#코멘트-에디터)과 [코멘트 예제](http://127.0.0.1:4310/examples/comment)를 참고하세요. 예제에서 등록한 코멘트는 새로고침하면 사라집니다.

### 크기와 스타일 조절

| `size` | 본문 | 아이콘 | 아이콘 버튼 |
| --- | --- | --- | --- |
| `sm` | 14px | 16px | 36px |
| `md` | 16px | 20px | 44px |
| `lg` | 18px | 24px | 48px |

React에서는 `size` prop을, 바닐라에서는 `editor.setSize(size)`를 변경합니다. 재마운트 없이 문서·선택 영역·실행 취소 기록을 유지합니다. `size`를 생략하면 기존 구성의 기본값을 사용하므로, 문서 모드에서는 생략한 값과 명시적인 `md`가 다릅니다.

세부 조정은 편집기와 읽기 화면의 호스트 또는 공통 조상에 공개 변수를 지정하세요.

```css
.comment-theme {
	--cms-font-size: 14px;
	--cms-icon-size: 16px;
	--cms-toolbar-button-size: 36px;
	--cms-line-height: 1.7;
	--cms-paragraph-spacing: 8px;
}
```

**공개 CSS 변수, 크기 프리셋, 구성 기본값 순으로 적용됩니다.** 표시 설정은 문서 JSON과 별도로 관리합니다. [크기와 스타일 가이드](docs/customization.md#크기-프리셋과-글-간격)에서 React·바닐라 예제와 변수 적용 범위를 확인하세요.

### 사람과 업무 태그

`mentions`에 검색 소스를 연결하면 `@`로 사람, `#`으로 업무를 태그할 수 있습니다. 검색은 서비스의 동기·비동기 함수를 사용하며 선택한 대상의 종류·ID·표시 이름을 문서에 저장합니다. `collectMentions(document)`로 중복 없는 대상을 읽을 수 있습니다. [태그 통합 방법](docs/integration.md#사람과-업무-태그)을 참고하세요. 알림 전송과 권한 검사는 서비스에서 처리합니다.

## npm 패키지 가이드

각 npm 패키지에도 가이드 네 개를 함께 배포합니다.

가이드 원본은 `docs/`에 있습니다. `node scripts/sync-package-guides.mjs`로 세 패키지의 배포용 문서를 동기화하며, 패키지 빌드에서도 이 작업을 실행합니다. 생성된 문서를 직접 수정하지 말고 원본을 수정하세요.

- [디자인 커스터마이징](docs/customization.md) · `CUSTOMIZATION.md`
- [새 블록 만들기](docs/extensions.md) · `GUIDE.md`
- [블록 설계 원칙](docs/block-design.md) · `BLOCK_DESIGN.md`
- [저장, 렌더링, 폼 통합](docs/integration.md) · `INTEGRATION.md`

## 검증 및 빌드

```sh
npm run lint
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
npm run test:packages # tarball을 별도 프로젝트에 설치해 검증 (네트워크 사용)
npm run build
```

브라우저 테스트는 스튜디오(4310)와 Vanilla 예제(4173)를 실행합니다. 해당 포트에 다른 앱이 실행 중이지 않아야 합니다. 반응형 스크린샷과 실패 trace는 `test-results/`에 생성됩니다.

사용 예제 영상을 다시 만들려면 Chromium과 `ffmpeg`를 설치하고 스튜디오를 실행한 상태에서 `node scripts/record-demo.mjs`를 실행하세요. 결과는 `docs/media/`에 저장됩니다.

로컬 배포용 패키지:

```sh
npm run build:packages
npm pack --workspace=cms-editor-core
npm pack --workspace=cms-editor-react
npm pack --workspace=cms-editor-form # 폼이 필요한 경우
# 다른 프로젝트에서 필요한 .tgz 파일을 함께 npm install
```

세 라이브러리는 조직 scope 없이 일반 npm 패키지 이름으로 배포합니다. 배포 대상은 라이브러리 tarball이며 스튜디오 앱과 로컬 설정은 포함하지 않습니다.

버전 변경, GitHub Actions, npm Trusted Publishing 설정은 [npm 릴리스 가이드](docs/releasing.md)를 참고하세요.

## 첫 버전의 범위

이번 버전은 브라우저용 에디터·렌더러·폼 런타임 및 통합 예제입니다. 기본 UI 언어는 한국어이며 툴바 라벨 일부를 재정의할 수 있습니다. CSS 변수로 프로젝트의 색상·글꼴을 적용할 수 있습니다.

표, 영상 임베드, 다단 레이아웃, 폼 첨부파일, 조건부 질문, 다단계 폼, 실시간 공동 편집, 완전한 다국어 UI는 후속 범위입니다. 네이티브 앱에서는 WebView로 사용할 수 있으며 네이티브 전용 렌더러는 제공하지 않습니다. 브라우저 검증 범위와 운영 전제는 [검증 기록](docs/verification.md)에 정리합니다.

새 라이브러리 `cms-editor-core`, `cms-editor-react`, `cms-editor-form`은 MIT 라이선스로 제공합니다. 각 패키지의 LICENSE를 확인하세요.
