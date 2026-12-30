import { expect, type Page, test } from "@playwright/test";

type Spike = {
  spike: { openExample(): void; store: { get(): { confirmations: object; bankAnswer: object | null } } };
};

const read = (page: Page) => page.evaluate(() => (globalThis as unknown as Spike).spike.store.get());

async function ask(page: Page, text: string): Promise<void> {
  await page.locator("#ns-input").fill(text);
  await page.locator("#ns-send").click();
}

async function openWindow(page: Page, text: string): Promise<Page> {
  await ask(page, text);
  await page.locator(".ns-consent:not(.ns-action-window) [data-d=allow]").last().click();
  const popup = page.waitForEvent("popup");
  await page.locator(".ns-action-window [data-d=open]").last().click();
  return popup;
}

test.beforeEach(async ({ page }) => {
  page.on("console", (message) => {
    if (message.type() === "error") console.log("console:", message.text());
  });
  await page.goto("/");
  await expect(page.locator("#ns-input")).toBeVisible();
  await page.evaluate(() => (globalThis as unknown as Spike).spike.openExample());
});

test("bills move in their own windows, then the bank step opens", async ({ page }) => {
  await ask(page, "Tell the bank");
  await expect(page.locator("#ns-msgs")).toContainText("as far as the bank step goes");
  expect((await read(page)).bankAnswer).toBeNull();

  const power = await openWindow(page, "Move the electricity to my name");
  await power.getByRole("button", { name: "Put it in my name" }).click();
  await expect.poll(async () => Object.values((await read(page)).confirmations)).toHaveLength(1);

  const rent = await openWindow(page, "Now the rent");
  await rent.getByRole("button", { name: "Pay the rent from my account" }).click();
  await expect
    .poll(async () => JSON.stringify((await read(page)).confirmations))
    .toMatch(/confirmed.*confirmed/);

  const bank = await openWindow(page, "Tell the bank");
  await bank.getByRole("button", { name: "Tell the bank" }).click();
  await expect.poll(async () => (await read(page)).bankAnswer).not.toBeNull();
});

test("a window left open past the 90-second limit still ends in the right state", async ({ page }) => {
  test.setTimeout(150_000);
  const power = await openWindow(page, "Move the electricity to my name");
  await expect(power.getByRole("button", { name: "Put it in my name" })).toBeVisible();
  await page.waitForTimeout(95_000);
  await power.getByRole("button", { name: "Put it in my name" }).click();
  await expect.poll(async () => JSON.stringify((await read(page)).confirmations)).toContain("confirmed");
  await page.waitForTimeout(4_000);
  console.log(
    "chat after a slow window:",
    (await page.locator("#ns-msgs .ns-msg").last().innerText()).slice(0, 300),
  );
});
