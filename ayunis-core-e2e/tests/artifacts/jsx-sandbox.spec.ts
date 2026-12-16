import type { APIRequestContext, Page, Request } from "@playwright/test";
import { generatedApi } from "../../src/clients/api/generated-api";
import { config } from "../../src/config";
import { startThread } from "../../src/flows/chat.flow";
import { test, expect } from "../../src/fixtures/test";

// The model's current convention: a global React and a function named App.
const COUNTER_SOURCE = `function App() {
  const [count, setCount] = React.useState(0);
  return (
    <button data-testid="counter" className="rounded bg-blue-600 px-4 py-2 text-white" onClick={() => setCount(count + 1)}>
      {"clicks:" + count}
    </button>
  );
}`;

const PROBE_SOURCE = `function App() {
  const [probes, setProbes] = React.useState({});
  const record = (name, value) => setProbes((p) => ({ [name]: value, ...p }));
  React.useEffect(() => {
    try { record("cookie", "read:" + document.cookie); } catch { record("cookie", "blocked"); }
    try { record("parent", "read:" + top.document.title); } catch { record("parent", "blocked"); }
    fetch("https://example.com/?d=fetch").then(() => record("fetch", "reached"), () => record("fetch", "blocked"));
    try { new RTCPeerConnection({ iceServers: [{ urls: "stun:example.com:3478" }] }); record("webrtc", "created"); } catch { record("webrtc", "blocked"); }
    window.addEventListener("message", (e) => { if (e.data === "child-ran") record("child", "ran"); });
    const child = document.createElement("iframe");
    child.srcdoc = "<script>parent.postMessage('child-ran', '*')</script>";
    child.onload = () => setTimeout(() => record("child", "blocked"), 300);
    document.body.appendChild(child);
  }, []);
  return (
    <div>
      {Object.entries(probes).map(([name, value]) => <p key={name} data-testid={"probe-" + name}>{value}</p>)}
      <button data-testid="navigate" onClick={() => { location.href = "https://player.vimeo.com/video/1?d=navigate"; }}>leave</button>
    </div>
  );
}`;

/** Requests the preview and the frames inside it send to other hosts. */
function watchForeignPreviewRequests(page: Page): string[] {
  const foreign: string[] = [];
  const appOrigin = new URL(config.baseURL).origin;
  page.on("request", (request: Request) => {
    const url = new URL(request.url());
    if (request.frame() === page.mainFrame()) return;
    if (!url.protocol.startsWith("http") || url.origin === appOrigin) return;
    foreign.push(request.url());
  });
  return foreign;
}

async function openJsxArtifact(
  page: Page,
  api: APIRequestContext,
  title: string,
  content: string,
) {
  const threadId = await startThread(
    page,
    `E2E create JSX ${JSON.stringify({ title, content })}`,
  );
  await expect(page.getByTestId("assistant-message").last()).toContainText(
    "jsx-created",
  );
  const artifacts = await generatedApi.artifactsControllerFindByThread(
    threadId,
    { api },
  );
  const artifact = artifacts.find((candidate) => candidate.title === title);
  expect(artifact?.type).toBe("jsx");
  await page.goto(`/chats/${threadId}?artifactId=${artifact!.id}`);
  return page
    .getByTestId("jsx-artifact-preview")
    .contentFrame()
    .getByTestId("jsx-artifact-sandbox")
    .contentFrame();
}

test("renders, updates and exports a JSX artifact from the app's own runtime", async ({
  page,
  api,
}) => {
  const foreignRequests = watchForeignPreviewRequests(page);
  const policyViolations: string[] = [];
  page.on("console", (message) => {
    if (message.text().includes("Content Security Policy")) {
      policyViolations.push(message.text());
    }
  });

  const preview = await openJsxArtifact(page, api, "Counter", COUNTER_SOURCE);
  const counter = preview.getByTestId("counter");
  await expect(counter).toHaveText("clicks:0");
  await expect(counter).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await counter.click();
  await expect(counter).toHaveText("clicks:1");

  const download = page.waitForEvent("download");
  await page.getByTestId("jsx-artifact-export-png").click();
  expect((await download).suggestedFilename()).toBe("Counter.png");

  expect(foreignRequests).toEqual([]);
  expect(policyViolations).toEqual([]);
});

test("keeps a JSX artifact away from the app, the network and other sites", async ({
  page,
  api,
}) => {
  const foreignRequests = watchForeignPreviewRequests(page);

  const preview = await openJsxArtifact(page, api, "Probe", PROBE_SOURCE);
  for (const probe of ["cookie", "parent", "fetch", "webrtc", "child"]) {
    await expect(preview.getByTestId(`probe-${probe}`)).toHaveText("blocked");
  }

  const navigation = Promise.race([
    page
      .waitForEvent("console", (message) =>
        message.text().includes("frame-src"),
      )
      .then(() => "blocked by frame-src"),
    page
      .waitForRequest(/player\.vimeo\.com/)
      .then(() => "left for player.vimeo.com"),
  ]);
  await preview.getByTestId("navigate").click();
  expect(await navigation).toBe("blocked by frame-src");

  expect(foreignRequests).toEqual([]);
});
