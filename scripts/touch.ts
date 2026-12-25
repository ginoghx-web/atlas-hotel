import assert from "node:assert/strict";
import { chromium, type Page } from "playwright-core";
import { preview } from "vite";

async function verifyLayout(page: Page) {
  const issues = await page.evaluate(() => {
    const elements = document.querySelectorAll<HTMLElement>(
      "button, select, summary, input",
    );
    return {
      overflow: document.documentElement.scrollWidth > window.innerWidth,
      small: Array.from(elements)
        .filter((el) => el.offsetHeight && el.offsetHeight < 44)
        .map((el) => el.textContent),
    };
  });
  assert.deepEqual(issues, { overflow: false, small: [] });
}

async function play(page: Page, url: string, width: number, height: number) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (request) => {
    if (new URL(request.url()).origin !== new URL(url).origin)
      errors.push(request.url());
  });
  page.setDefaultTimeout(5000);
  const content = () => page.locator("article").innerText();
  const tap = (key: string) => page.locator(`[data-action="${key}"]`).tap();
  const chooseB = () => page.locator('[data-plan="B"]').tap();
  await page.goto(url);
  await verifyLayout(page);
  await page.locator(".profile summary").tap();
  await page.locator("#brandName").fill("成都春熙路锦江书舍试验酒店");
  await page.selectOption("#tint", "#33519a");
  await page.selectOption("#position", "城市商旅");
  await tap("brand");
  await verifyLayout(page);
  await chooseB();
  assert.match(await content(), /采纳建议会改造 24 间，支付 120,000 元/);
  assert.doesNotMatch(await content(), /¥786,035/);
  await page.locator("#forecast summary").tap();
  assert.match(await content(), /¥786,035\.69/);
  await page.locator("#forecast summary").tap();
  await tap("delegate");
  await tap("back");
  await chooseB();
  assert.doesNotMatch(await content(), /787,650/);
  await tap("defer");
  assert.match(await content(), /没有花钱，时间也没有推进/);
  await tap("approve");
  assert.match(await content(), /自主选择 · 方案 B/);
  await tap("week");
  assert.equal(await page.locator('[data-action="back"]').count(), 0);
  assert.match(await content(), /时间已暂停/);
  await page.locator("#operations summary").tap();
  assert.match(await content(), /7 \/ 90 天/);
  await page.setViewportSize({ width: height, height: width });
  await verifyLayout(page);
  assert.match(await content(), /已完工 · 12 间商务房/);
  await tap("end");
  assert.doesNotMatch(await content(), /¥787,650/);
  await page.locator("#accounts summary").tap();
  assert.match(await content(), /¥787,650\.35/);
  assert.match(await content(), /原预测均值 ¥786,035\.69 · 偏差 \+¥1,614\.66/);
  await page.locator("#alternative summary").tap();
  assert.match(await content(), /A 的模拟净现金流/);
  await page.setViewportSize({ width, height });
  await verifyLayout(page);
  await tap("retry");
  await chooseB();
  await tap("approve");
  await tap("end");
  assert.doesNotMatch(await content(), /¥787,650/);
  await page.locator("#accounts summary").tap();
  assert.match(await content(), /¥787,650\.35/);
  await tap("retry");
  await chooseB();
  await tap("delegate");
  assert.match(await content(), /采纳经理推荐 · 方案 C/);
  await tap("day");
  assert.match(await content(), /其余客房照常营业/);
  await page.locator("#operations summary").tap();
  assert.match(await content(), /施工 1 \/ 8 天/);
  await tap("end");
  await page.locator("#accounts summary").tap();
  assert.match(await content(), /¥852,674/);
  await page.locator('[data-goal="leisure"]').tap();
  await chooseB();
  await tap("approve");
  await tap("end");
  assert.match(await content(), /这次做到了/);
  assert.match(await content(), /留下的现金少了/);
  await page.locator("#comparison summary").tap();
  assert.match(await content(), /\+289/);
  assert.match(await content(), /−¥65,023\.79/);
  await tap("switch");
  assert.equal(await page.locator("#market").inputValue(), "leisure");
  assert.doesNotMatch(await content(), /这一季的心愿/);
  await tap("delegate");
  await tap("end");
  assert.match(await content(), /季报 · A/);
  assert.equal(await page.locator("#alternative").count(), 0);
  await tap("retry");
  await page.selectOption("#market", "mixed");
  assert.equal(
    await page.locator('[aria-pressed="true"]').getAttribute("data-plan"),
    "B",
  );
  await tap("delegate");
  await tap("end");
  assert.match(await content(), /季报 · B/);
  await page.reload();
  assert.match(await content(), /投资草案/);
  assert.deepEqual(errors, []);
}

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const server = await preview({
    preview: { host: "127.0.0.1", port: 0, open: false },
  });
  try {
    const origin = server.resolvedUrls!.local[0]!;
    for (const [width, height, path, colorScheme] of [
      [320, 568, "index.html", "light"],
      [390, 844, "ATLAS-002.html", "light"],
      [768, 1024, "index.html", "dark"],
      [820, 1180, "ATLAS-002.html", "dark"],
    ] as const) {
      const page = await browser.newPage({
        viewport: { width, height },
        isMobile: true,
        hasTouch: true,
        colorScheme,
      });
      await play(page, new URL(path, origin).href, width, height);
      console.log("PASS", browser.version(), width, height, path, colorScheme);
      await page.close();
    }
  } finally {
    await server.close();
  }
} finally {
  await browser.close();
}
