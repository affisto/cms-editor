"use client";

import { useEffect, useRef, useState } from "react";
import {
  createDocument,
  type CMSDocument,
  type JSONNode,
  type MentionItem,
  type EditorSize,
} from "cms-editor-core";
import type { MentionSource } from "cms-editor-core/browser";
import { CMSEditor, CMSRenderer, type EditorInstance } from "cms-editor-react";
import "./style.css";

function hasText(node: JSONNode): boolean {
  return (
    node.type === "mention" ||
    Boolean(node.text?.trim()) ||
    Boolean(node.content?.some(hasText))
  );
}

const people: MentionItem[] = [
  {
    id: "person-minji",
    label: "김민지",
    description: "디자인",
    href: "#person-minji",
  },
  {
    id: "person-junho",
    label: "이준호",
    description: "개발",
    href: "#person-junho",
  },
];
const tasks: MentionItem[] = [
  {
    id: "task-42",
    label: "EDITOR-42",
    description: "코멘트 툴바 개선",
    href: "#task-42",
  },
  {
    id: "task-57",
    label: "EDITOR-57",
    description: "모바일 입력 확인",
    href: "#task-57",
  },
];
const matches = (items: MentionItem[], query: string) =>
  items.filter((item) =>
    `${item.label} ${item.description}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
const mentions: MentionSource[] = [
  {
    type: "person",
    trigger: "@",
    label: "사람",
    search: (query) => matches(people, query),
  },
  {
    type: "task",
    trigger: "#",
    label: "업무",
    search: (query) => matches(tasks, query),
  },
];

export default function CommentExample() {
  const [document, setDocument] = useState<CMSDocument | null>(null);
  const [comments, setComments] = useState<CMSDocument[]>([]);
  const [size, setSize] = useState<EditorSize>("md");
  const [customSize, setCustomSize] = useState(false);
  const editor = useRef<EditorInstance>(null);

  useEffect(() => setDocument(createDocument("코멘트")), []);

  return (
    <main
      className={`comment-example${customSize ? " comment-example--custom" : ""}`}
    >
      <a className="comment-example-back" href="/">
        문서·폼 에디터로 돌아가기
      </a>
      <h1>코멘트 에디터</h1>
      <p className="comment-example-description">
        짧은 의견에도 서식을 더하세요. 텍스트를 선택하고 도구를 누르면 됩니다.
      </p>
      <fieldset className="comment-example-display">
        <legend>표시 크기</legend>
        <label>
          크기
          <select
            value={size}
            onChange={(event) => {
              const value = event.currentTarget.value;
              if (value === "sm" || value === "md" || value === "lg")
                setSize(value);
            }}
          >
            <option value="sm">작게</option>
            <option value="md">보통</option>
            <option value="lg">크게</option>
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={customSize}
            onChange={(event) => setCustomSize(event.currentTarget.checked)}
          />
          사용자 지정 크기
        </label>
      </fieldset>
      <form
        aria-label="코멘트 작성"
        onSubmit={(event) => {
          event.preventDefault();
          if (!document || !hasText(document.content)) return;
          setComments((previous) => [...previous, document]);
          setDocument(createDocument("코멘트"));
          editor.current?.focus();
        }}
      >
        {document && (
          <CMSEditor
            ref={editor}
            variant="comment"
            size={size}
            mentions={mentions}
            document={document}
            onChange={setDocument}
          />
        )}
        <div className="comment-example-actions">
          <p>Enter로 줄바꿈합니다.</p>
          <button
            type="submit"
            disabled={!document || !hasText(document.content)}
          >
            코멘트 등록
          </button>
        </div>
      </form>
      <p className="comment-example-hint">
        <kbd>@</kbd>로 사람, <kbd>#</kbd>으로 업무를 연결하세요. 예제에서
        김민지와 EDITOR-42를 찾아볼 수 있습니다.
      </p>
      <p className="comment-example-note">
        사용 예제입니다. 등록한 코멘트는 이 화면에만 표시되며 새로고침하면
        사라집니다. 실제 알림은 전송하지 않습니다.
      </p>
      <section
        className="comment-example-thread"
        aria-labelledby="comments-title"
      >
        <h2 id="comments-title">
          등록한 코멘트 <span>{comments.length}</span>
        </h2>
        {comments.length ? (
          <ol>
            {comments.map((comment) => (
              <li key={comment.id}>
                <CMSRenderer variant="comment" size={size} document={comment} />
              </li>
            ))}
          </ol>
        ) : (
          <p className="comment-example-empty">첫 코멘트를 작성해 보세요.</p>
        )}
        <p className="comment-example-status" role="status">
          {comments.length > 0
            ? `코멘트 ${comments.length}개를 등록했습니다.`
            : ""}
        </p>
      </section>
    </main>
  );
}
