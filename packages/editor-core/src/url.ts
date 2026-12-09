export function safeURL(value: unknown, image = false): string {
  if (
    typeof value !== "string" ||
    Array.from(value).some(
      (c) => c.charCodeAt(0) <= 32 || c.charCodeAt(0) === 127,
    )
  )
    return "";
  if (
    image &&
    /^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(value)
  )
    return value;
  if (/^https?:\/\//i.test(value)) {
    try {
      return new URL(value).href;
    } catch {
      return "";
    }
  }
  if (!image && /^mailto:[^<>"\s]+$/i.test(value)) return value;
  if (/^\/(?!\/)/.test(value) || (!image && /^#[\w-]+$/.test(value)))
    return value;
  return "";
}
