import type { CMSDocument, JSONNode } from "./document";
import { safeURL } from "./url";

export interface Mention {
  type: string;
  id: string;
  label: string;
  trigger: string;
  href?: string;
}

export interface MentionItem {
  id: string;
  label: string;
  description?: string;
  href?: string;
}

function text(value: unknown, name: string, limit: number): string {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.length > limit ||
    Array.from(value).some(
      (character) =>
        character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127,
    )
  )
    throw new Error(`태그 ${name}이 올바르지 않습니다.`);
  return value;
}

export function parseMention(value: unknown): Mention {
  if (!value || typeof value !== "object")
    throw new Error("태그 형식이 올바르지 않습니다.");
  if (
    !("type" in value) ||
    !("id" in value) ||
    !("label" in value) ||
    !("trigger" in value)
  )
    throw new Error("태그 정보가 없습니다.");
  const type = text(value.type, "종류", 100);
  const id = text(value.id, "ID", 200);
  const label = text(value.label, "이름", 200);
  const trigger = text(value.trigger, "시작 문자", 2);
  if (!/^[\p{P}\p{S}]$/u.test(trigger))
    throw new Error("태그 시작 문자는 기호 하나여야 합니다.");
  const href =
    "href" in value && value.href !== undefined
      ? safeURL(value.href)
      : undefined;
  if ("href" in value && value.href !== undefined && !href)
    throw new Error("태그 주소가 올바르지 않습니다.");
  return { type, id, label, trigger, ...(href ? { href } : {}) };
}

export function mentionFromAttrs(attrs: Record<string, unknown>): Mention {
  return parseMention({
    type: attrs.type,
    id: attrs.entityId,
    label: attrs.label,
    trigger: attrs.trigger,
    ...(attrs.href !== null && attrs.href !== undefined
      ? { href: attrs.href }
      : {}),
  });
}

export function mentionAttrs(value: Mention): Record<string, string | null> {
  const mention = parseMention(value);
  return {
    type: mention.type,
    entityId: mention.id,
    label: mention.label,
    trigger: mention.trigger,
    href: mention.href ?? null,
  };
}

export function collectMentions(document: CMSDocument): Mention[] {
  const seen = new Map<string, Set<string>>();
  const mentions: Mention[] = [];
  const visit = (node: JSONNode) => {
    if (node.type === "mention") {
      const mention = mentionFromAttrs(node.attrs || {});
      const ids = seen.get(mention.type) || new Set<string>();
      if (!ids.has(mention.id)) mentions.push(mention);
      ids.add(mention.id);
      seen.set(mention.type, ids);
    }
    node.content?.forEach(visit);
  };
  visit(document.content);
  return mentions;
}
