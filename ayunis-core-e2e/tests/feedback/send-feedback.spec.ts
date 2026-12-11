import { test, expect } from "../../src/fixtures/test";
import { config } from "../../src/config";

test("sends feedback for multiple areas from the profile menu", async ({
  page,
  mail,
  api,
}) => {
  const anonymousResponse = await fetch(`${config.apiURL}/api/feedback`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ message: "test" }),
  });
  expect(anonymousResponse.status).toBe(401);
  expect(
    (await api.post("/api/feedback", { data: { message: "   " } })).status(),
  ).toBe(400);
  const message = `Feedback from browser journey ${Date.now()}`;
  const recipients = ["help@ayunis.com", "product@ayunis.com"];
  const before = (await mail.messages()).filter((item) =>
    recipients.every((recipient) =>
      item.recipients.some((email) => email.includes(recipient)),
    ),
  ).length;

  await page.goto("/chat");
  await page.getByTestId("menu").click();
  await page.getByTestId("feedback-open").click();
  await expect(page.getByTestId("feedback-dialog")).toBeVisible();
  await expect(
    page.getByTestId("feedback-dialog").getByRole("textbox"),
  ).toHaveCount(1);
  await page.getByTestId("feedback-areas-selector").click();
  await page.getByTestId("feedback-area-chat").click();
  await page.getByTestId("feedback-areas-input").click();
  await page.getByTestId("feedback-area-knowledge").click();
  await page.getByTestId("feedback-submit").click();
  await expect(page.getByTestId("feedback-message")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await page.getByTestId("feedback-message").fill(message);
  await page.getByTestId("feedback-submit").click();

  await expect(page.getByTestId("feedback-dialog")).toBeHidden();
  await expect
    .poll(
      async () =>
        (await mail.messages()).filter((item) =>
          recipients.every((recipient) =>
            item.recipients.some((email) => email.includes(recipient)),
          ),
        ).length,
    )
    .toBe(before + 1);
  const sent = (await mail.messages())
    .filter((item) =>
      recipients.every((recipient) =>
        item.recipients.some((email) => email.includes(recipient)),
      ),
    )
    .at(-1);
  expect(sent).toBeDefined();
  expect(sent!.subject).toBe("Ayunis Core Produktfeedback");
  const body = await mail.text(sent!.id);
  expect(body).toContain(message);
  expect(body).not.toContain("Absender:");
  expect(body).toContain("Bereiche: chat, knowledge");
});
