import { test, expect, type Locator } from "@playwright/test";

test("comment icons format a selection, post rich content and reset the draft", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/examples/comment");
  const content = page.getByRole("textbox", { name: "콘텐츠 편집" });
  const toolbar = page.getByRole("toolbar", { name: "편집 도구" });
  const submit = page.getByRole("button", { name: "코멘트 등록" });
  await expect(content).toBeVisible();
  await expect(toolbar.getByRole("button")).toHaveCount(5);
  await expect(toolbar.locator("svg")).toHaveCount(5);
  await expect(submit).toBeDisabled();
  await expect(page.locator(".cms-block-handles")).toHaveCount(0);
  await content.fill("좋은 의견입니다");
  await content.press("ControlOrMeta+a");
  await toolbar.getByRole("button", { name: "굵게", exact: true }).click();
  await expect(content.locator("strong")).toHaveText("좋은 의견입니다");
  await content.press("ControlOrMeta+z");
  await expect(content.locator("strong")).toHaveCount(0);
  await content.press("ControlOrMeta+Shift+z");
  await expect(content.locator("strong")).toHaveText("좋은 의견입니다");

  await toolbar.getByRole("button", { name: "굵게", exact: true }).focus();
  await page.keyboard.press("End");
  await expect(
    toolbar.getByRole("button", { name: "링크", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await page
    .getByRole("textbox", { name: "링크 주소" })
    .fill("https://example.com/comment");
  await page.getByRole("textbox", { name: "링크 주소" }).press("Enter");
  await expect(page.getByRole("dialog", { name: "링크 편집" })).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "등록한 코멘트 0" }),
  ).toBeVisible();
  await expect(content.locator("a")).toHaveAttribute(
    "href",
    "https://example.com/comment",
  );
  await expect(
    toolbar.getByRole("button", { name: "링크", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await submit.click();
  await expect(
    page
      .getByRole("region", { name: "등록한 코멘트 1" })
      .locator("a strong, strong a"),
  ).toHaveText("좋은 의견입니다");
  await expect(content).toHaveText("");
  await expect(submit).toBeDisabled();
  await expect(
    toolbar.getByRole("button", { name: "굵게", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
  await page.screenshot({
    path: "test-results/comment-desktop.png",
    fullPage: true,
  });
  expect(errors).toEqual([]);
});

test("comment typing keeps slash and Enter as text editing and fits a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/examples/comment");
  const content = page.getByRole("textbox", { name: "콘텐츠 편집" });
  await expect(content).toBeVisible();
  await content.pressSequentially("/hello");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await content.press("ControlOrMeta+Shift+k");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await content.press("Enter");
  await page.keyboard.insertText("두 번째 줄");
  await expect(content.locator("p")).toHaveCount(2);
  await expect(
    page.getByRole("heading", { name: "등록한 코멘트 0" }),
  ).toBeVisible();
  const bounds = await page.locator(".cms-editor--comment").boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(320);
  for (const button of await page
    .getByRole("toolbar")
    .getByRole("button")
    .all()) {
    const size = await button.boundingBox();
    expect(size!.width).toBeGreaterThanOrEqual(44);
    expect(size!.height).toBeGreaterThanOrEqual(44);
  }
  const metrics = await content.evaluate((node) => {
    const shell = node.closest(".cms-editor");
    return {
      fontSize: getComputedStyle(node).fontSize,
      fits:
        shell instanceof HTMLElement && shell.scrollWidth === shell.clientWidth,
    };
  });
  expect(metrics).toEqual({ fontSize: "16px", fits: true });
  await page.screenshot({
    path: "test-results/comment-mobile.png",
    fullPage: true,
  });
});

test("people and task tags can be selected, undone and posted without plain text", async ({
  page,
}) => {
  await page.goto("/examples/comment");
  const content = page.getByRole("textbox", { name: "콘텐츠 편집" });
  await content.pressSequentially("@");
  await expect(page.getByRole("listbox", { name: "사람" })).toBeVisible();
  await page.keyboard.insertText("김");
  await expect(
    page.getByRole("option", { name: "@김민지 디자인" }),
  ).toBeVisible();
  await content.press("Enter");
  await expect(content.locator('[data-mention-id="person-minji"]')).toHaveText(
    "@김민지",
  );
  await content.press("Backspace");
  await content.press("Backspace");
  await expect(content.locator(".cms-mention")).toHaveCount(0);
  await content.press("ControlOrMeta+z");
  await expect(content.locator(".cms-mention")).toHaveCount(1);
  await content.press("End");
  await page.keyboard.insertText(" #EDITOR");
  await expect(page.getByRole("listbox", { name: "업무" })).toBeVisible();
  await content.press("ArrowDown");
  await content.press("Enter");
  await expect(content.locator('[data-mention-id="task-57"]')).toHaveText(
    "#EDITOR-57",
  );
  await page.screenshot({
    path: "test-results/comment-mentions-desktop.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "코멘트 등록" }).click();
  await expect(page.getByRole("region").locator(".cms-mention")).toHaveCount(2);
  await expect(content.locator(".cms-mention")).toHaveCount(0);
  await page.keyboard.insertText("@");
  await expect(page.getByRole("listbox", { name: "사람" })).toBeVisible();
  await content.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await expect(content).toHaveText("@");
  await page.keyboard.insertText("김");
  await expect(page.getByRole("listbox", { name: "사람" })).toBeVisible();
});

test("tag suggestions fit mobile and support touch selection", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 320, height: 720 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  try {
    await page.goto("http://127.0.0.1:4310/examples/comment");
    const content = page.getByRole("textbox", { name: "콘텐츠 편집" });
    await content.tap();
    await page.keyboard.insertText("@");
    const list = page.getByRole("listbox", { name: "사람" });
    await expect(list).toBeVisible();
    const bounds = await page.locator(".cms-mention-menu").boundingBox();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(320);
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(720);
    await page.screenshot({
      path: "test-results/comment-mentions-mobile.png",
      fullPage: false,
    });
    await page.getByRole("option", { name: "@김민지 디자인" }).tap();
    await expect(content.locator(".cms-mention")).toHaveText("@김민지");
    await page.getByRole("button", { name: "코멘트 등록" }).tap();
    await expect(page.getByRole("region").locator(".cms-mention")).toHaveText(
      "@김민지",
    );
  } finally {
    await context.close();
  }
});

async function commentTextMetrics(content: Locator) {
  return content.evaluate((node) => {
    const style = getComputedStyle(node);
    const paragraphs = [...node.querySelectorAll("p")];
    const top = paragraphs[0].getBoundingClientRect().top;
    return {
      fontSize: style.fontSize,
      lineHeight: style.lineHeight,
      whiteSpace: style.whiteSpace,
      paragraphs: paragraphs.map((paragraph) => {
        const css = getComputedStyle(paragraph);
        const rect = paragraph.getBoundingClientRect();
        return {
          height: rect.height,
          top: rect.top - top,
          marginTop: css.marginTop,
          marginBottom: css.marginBottom,
        };
      }),
    };
  });
}

for (const width of [1280, 320]) {
  test(`comment text keeps its line height and spacing after posting at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/examples/comment");
    const content = page.getByRole("textbox", { name: "콘텐츠 편집" });
    await content.fill("첫  줄");
    await content.press("Enter");
    await page.keyboard.insertText("둘째 줄");
    await content.press("Shift+Enter");
    await page.keyboard.insertText("이어진 줄");
    await content.press("Enter");
    await content.press("Enter");
    await page.keyboard.insertText("마지막 줄");
    await content.press("Shift+Enter");
    await expect(content.locator("p")).toHaveCount(4);
    const editing = await commentTextMetrics(content);
    await page.screenshot({
      path: `test-results/comment-lines-${width}-editing.png`,
      fullPage: true,
    });
    await page.getByRole("button", { name: "코멘트 등록" }).click();
    const posted = page.getByRole("region").locator(".cms-content");
    await expect(posted.locator("p")).toHaveCount(4);
    const reading = await commentTextMetrics(posted);
    await page.screenshot({
      path: `test-results/comment-lines-${width}-posted.png`,
      fullPage: true,
    });
    expect(reading).toEqual(editing);
  });
}
