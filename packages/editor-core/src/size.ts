const sizeClasses = {
  sm: "cms-size-sm",
  md: "cms-size-md",
  lg: "cms-size-lg",
};

export type EditorSize = keyof typeof sizeClasses;

export function sizeClass(size?: EditorSize): string {
  if (size === undefined) return "";
  if (size === "sm" || size === "md" || size === "lg") return sizeClasses[size];
  throw new Error("에디터 크기는 sm, md, lg 중 하나여야 합니다.");
}
