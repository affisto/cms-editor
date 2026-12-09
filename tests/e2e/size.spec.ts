import { resolve } from "node:path";
import { expect, test, type Locator } from "@playwright/test";

async function typography(content: Locator) {
  return content.evaluate((node) => {
    const style = getComputedStyle(node);
    const paragraphs = [...node.querySelectorAll("p")];
    const top = paragraphs[0].getBoundingClientRect().top;
    return {
      font: style.fontSize,
      line: style.lineHeight,
      space: style.whiteSpace,
      paragraphs: paragraphs.map((paragraph) => {
        const style = getComputedStyle(paragraph),
          rect = paragraph.getBoundingClientRect();
        return {
          height: rect.height,
          top: rect.top - top,
          margin: style.marginBottom,
        };
      }),
    };
  });
}

async function dimensions(button: Locator) {
  return button.evaluate((node) => {
    const icon = node.querySelector("svg");
    return {
      button: node.getBoundingClientRect().width,
      height: node.getBoundingClientRect().height,
      icon: icon?.getBoundingClientRect().width,
      iconHeight: icon?.getBoundingClientRect().height,
    };
  });
}

for (const width of [1280, 320]) {
  test(`size presets and consumer variables retain comment typography and history at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/examples/comment");
    const content = page.getByRole("textbox", { name: "콘텐츠 편집" });
    const selector = page.getByRole("combobox", { name: "크기", exact: true });
    const bold = page
      .getByRole("toolbar")
      .getByRole("button", { name: "굵게", exact: true });
    async function draft() {
      await content.fill("첫 줄");
      await content.press("Enter");
      await page.keyboard.insertText("마지막 줄");
      await content.press("Shift+Enter");
    }
    await draft();
    await page.getByRole("button", { name: "코멘트 등록" }).click();
    await draft();
    const posted = page.getByRole("region").locator(".cms-content");
    for (const [size, font, icon, button] of [
      ["sm", 14, 16, 36],
      ["md", 16, 20, 44],
      ["lg", 18, 24, 48],
    ] as const) {
      await selector.selectOption(size);
      await expect(content).toHaveCSS("font-size", `${font}px`);
      expect(await dimensions(bold)).toEqual({
        icon,
        iconHeight: icon,
        button,
        height: button,
      });
      expect(await typography(posted)).toEqual(await typography(content));
    }
    const before = await content.innerHTML();
    await content.press("ControlOrMeta+z");
    expect(await content.innerHTML()).not.toBe(before);
    await content.press("ControlOrMeta+Shift+z");
    await expect(content).toHaveJSProperty("innerHTML", before);
    const custom = page.getByRole("checkbox", { name: "사용자 지정 크기" });
    await custom.check();
    for (const size of ["sm", "lg"]) {
      await selector.selectOption(size);
      await expect(content).toHaveCSS("font-size", "17px");
      await expect(content).toHaveCSS("line-height", "30.6px");
      expect(await dimensions(bold)).toEqual({
        icon: 22,
        iconHeight: 22,
        button: 46,
        height: 46,
      });
      expect(await typography(posted)).toEqual(await typography(content));
      await expect(content.locator("p").first()).toHaveCSS(
        "margin-bottom",
        "10px",
      );
    }
    await page
      .getByRole("toolbar")
      .getByRole("button", { name: "링크", exact: true })
      .click();
    const removeLink = page.getByRole("button", { name: "링크 해제" });
    const linkSize = await removeLink.boundingBox();
    expect(linkSize!.width).toBeGreaterThan(46);
    expect(
      await removeLink.evaluate((node) => node.scrollWidth <= node.clientWidth),
    ).toBe(true);
    await page.getByRole("button", { name: "닫기", exact: true }).click();
    await page.screenshot({
      path: `test-results/comment-size-${width}.png`,
      fullPage: true,
    });
    await custom.uncheck();
    await expect(content).toHaveCSS("font-size", "18px");
    expect(await dimensions(bold)).toEqual({
      icon: 24,
      iconHeight: 24,
      button: 48,
      height: 48,
    });
    await selector.selectOption("md");
    await expect(content).toHaveCSS("font-size", "16px");
  });
}

test("public variables loaded before library CSS override vanilla presets without leaking to other instances", async ({
  page,
}) => {
  await page.route("http://127.0.0.1:4173/size-fixture", (route) =>
    route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>.consumer{--cms-font-size:19px;--cms-icon-size:21px;--cms-toolbar-button-size:45px;--cms-line-height:1.6;--cms-paragraph-spacing:9px}</style></head><body><section id="custom"><div id="first"></div><div id="read"></div></section><section id="second"></section><section id="comment"></section><button id="sm">작게</button><button id="lg">크게</button><button id="reset">기본값</button><button id="override">변수 켜기</button><button id="clear">변수 끄기</button></body></html>`,
    }),
  );
  await page.goto("http://127.0.0.1:4173/size-fixture");
  await page.addStyleTag({
    path: resolve("packages/editor-core/src/style.css"),
  });
  await page.evaluate(
    async ({ browserEntry, rootEntry }) => {
      const { createEditor }: typeof import("cms-editor-core/browser") =
        await import(browserEntry);
      const {
        createDocument,
        textBlock,
        renderHTML,
      }: typeof import("cms-editor-core") = await import(rootEntry);
      const documentValue = createDocument("", [
        textBlock("첫 줄"),
        textBlock("둘째 줄"),
      ]);
      const nestedBlock: import("cms-editor-core").BlockExtension = {
        name: "nested_editor",
        label: "Nested editor",
        spec: { atom: true, toDOM: () => ["div"] },
        nodeView: () => {
          const dom = document.createElement("section");
          dom.contentEditable = "false";
          const host = document.createElement("div");
          host.id = "nested-editor";
          const reader = document.createElement("div");
          reader.id = "nested-reader";
          dom.append(host, reader);
          const nested = createEditor(host, { document: documentValue });
          reader.innerHTML = renderHTML(documentValue);
          return { dom, destroy: () => nested.destroy() };
        },
      };
      const first = createEditor(document.getElementById("first")!, {
        document: createDocument("", [
          ...documentValue.content.content!,
          { type: "nested_editor", attrs: { id: "nested" } },
        ]),
        extensions: [nestedBlock],
        showToolbar: true,
        size: "lg",
      });
      const second = createEditor(document.getElementById("second")!, {
        document: documentValue,
        showToolbar: true,
      });
      const comment = createEditor(document.getElementById("comment")!, {
        document: documentValue,
        variant: "comment",
        mentions: [
          {
            type: "person",
            trigger: "@",
            label: "사람",
            search: () => [{ id: "one", label: "김민지" }],
          },
        ],
      });
      document.addEventListener("resize-comment", () => comment.setSize("lg"));
      document.addEventListener("compact-comment", () => comment.setSize("sm"));
      function resize(size?: import("cms-editor-core").EditorSize) {
        first.setSize(size);
        document.getElementById("read")!.innerHTML = renderHTML(documentValue, {
          size,
        });
      }
      resize("lg");
      document.getElementById("sm")!.onclick = () => resize("sm");
      document.getElementById("lg")!.onclick = () => resize("lg");
      document.getElementById("reset")!.onclick = () => resize();
      document.getElementById("override")!.onclick = () =>
        document.getElementById("custom")!.classList.add("consumer");
      document.getElementById("clear")!.onclick = () =>
        document.getElementById("custom")!.classList.remove("consumer");
      window.addEventListener("pagehide", () => {
        first.destroy();
        second.destroy();
        comment.destroy();
      });
    },
    {
      browserEntry: `http://127.0.0.1:4173/@fs${resolve("packages/editor-core/dist/browser.js")}`,
      rootEntry: `http://127.0.0.1:4173/@fs${resolve("packages/editor-core/dist/index.js")}`,
    },
  );
  const first = page.locator("#first").getByRole("textbox").first();
  const nested = page.locator("#nested-editor").getByRole("textbox");
  const nestedRead = page.locator("#nested-reader article");
  const second = page.locator("#second").getByRole("textbox");
  const defaultComment = page.locator("#comment").getByRole("textbox");
  const read = page.locator("#read article");
  const bold = page
    .locator("#first")
    .getByRole("button", { name: "굵게", exact: true });
  await expect(first).toHaveCSS("font-size", "18px");
  await expect(defaultComment).toHaveCSS("font-size", "16px");
  await expect(page.locator("#comment").getByRole("toolbar")).toHaveCSS(
    "font-size",
    "15px",
  );
  expect(
    await dimensions(
      page
        .locator("#comment")
        .getByRole("button", { name: "굵게", exact: true }),
    ),
  ).toEqual({ icon: 20, iconHeight: 20, button: 44, height: 44 });
  await expect(second).toHaveCSS("font-size", "15px");
  await expect(nested).toHaveCSS("font-size", "15px");
  await expect(nestedRead).toHaveCSS("font-size", "15px");
  await page.getByRole("button", { name: "변수 켜기", exact: true }).click();
  for (const label of ["작게", "크게", "기본값"]) {
    await page.getByRole("button", { name: label, exact: true }).click();
    await expect(first).toHaveCSS("font-size", "19px");
    await expect(read).toHaveCSS("font-size", "19px");
    await expect(first).toHaveCSS("line-height", "30.4px");
    await expect(read).toHaveCSS("line-height", "30.4px");
    await expect(first.locator("p").first()).toHaveCSS("margin-bottom", "9px");
    expect((await bold.boundingBox())!.width).toBe(45);
    expect((await bold.boundingBox())!.height).toBe(45);
    await expect(second).toHaveCSS("font-size", "15px");
    await expect(nested).toHaveCSS("font-size", "19px");
    await expect(nestedRead).toHaveCSS("font-size", "19px");
  }
  await page.getByRole("button", { name: "변수 끄기", exact: true }).click();
  await expect(first).toHaveCSS("font-size", "15px");
  await expect(read).toHaveCSS("font-size", "15px");
  await page.setViewportSize({ width: 320, height: 900 });
  await expect(first).toHaveCSS("font-size", "14px");
  await expect(read).toHaveCSS("font-size", "14px");
  await expect(second).toHaveCSS("font-size", "14px");
  await expect(defaultComment).toHaveCSS("font-size", "16px");
  await page.getByRole("button", { name: "크게", exact: true }).click();
  await expect(first).toHaveCSS("font-size", "18px");
  await expect(read).toHaveCSS("font-size", "18px");
  await expect(second).toHaveCSS("font-size", "14px");
  await page.evaluate(() =>
    document.dispatchEvent(new Event("compact-comment")),
  );
  await defaultComment.fill("@");
  const suggestions = page.getByRole("listbox", { name: "사람" });
  await expect(suggestions).toBeVisible();
  const anchorGap = (resize = false) =>
    suggestions.evaluate((list, resize) => {
      if (resize) document.dispatchEvent(new Event("resize-comment"));
      const panel = document
        .getElementById(list.id)!
        .parentElement!.getBoundingClientRect();
      const range = window.getSelection()!.getRangeAt(0);
      const caret = range.getBoundingClientRect();
      return Math.min(
        Math.abs(panel.top - caret.bottom - 4),
        Math.abs(caret.top - panel.bottom - 4),
      );
    }, resize);
  expect(await anchorGap()).toBeLessThan(1);
  expect(await anchorGap(true)).toBeLessThan(1);
  await expect(defaultComment).toHaveCSS("font-size", "18px");
});
