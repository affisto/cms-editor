# Blockroom 예제 앱

루트에서 `npm ci`, `npm run build:packages`, `npm run dev --workspace=docs`를 실행합니다.

| 주소 | 확인할 기능 |
| --- | --- |
| http://127.0.0.1:4310 | 문서·폼 작성, 질문 설정, 미리보기, 응답 제출 |
| http://127.0.0.1:4310/examples/comment | 코멘트 작성, `@` 사람·`#` 업무 태그, 크기 프리셋과 CSS 변수, 등록 후 표시 |
| http://127.0.0.1:4310/examples/custom-blocks | 사용자 블록, React 편집 컴포넌트, 직접 만든 응답 폼 |

스튜디오는 현재 브라우저에 문서와 응답을 저장하며 JSON 가져오기·내보내기를 지원합니다. 코멘트 예제의 등록 데이터는 메모리에만 있으므로 새로고침하면 사라집니다. 태그 후보는 예제 데이터이며 실제 알림은 전송하지 않습니다.

실제 서비스에서는 스튜디오의 `src/studio/storage.ts` 데모 어댑터, 코멘트 등록 처리와 `mentions[].search`를 서비스 API에 연결하세요. 크기·테마 설정은 콘텐츠 JSON과 별도로 관리합니다.

전체 기능, 검증 명령과 지원 범위는 [루트 README](../../README.md), [통합 가이드](../../docs/integration.md), [크기와 스타일 가이드](../../docs/customization.md)를 참고하세요.
