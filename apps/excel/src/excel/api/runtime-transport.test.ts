import { createInstance } from "i18next";
import { expect, it, vi } from "vitest";
import { createOfficeAddinRuntime } from "@ayunis/office-addin/runtime";
import { getApiTransport } from "@embedded-api/transport";
import { customAxiosInstance } from "@embedded-api/request";

vi.mock("@ayunis/office-addin/office", () => ({
  officeDisplayLanguage: () => "en",
  officeDialogAvailable: () => Promise.resolve(true),
  officeReady: () => Promise.resolve(),
}));

it("routes restricted client requests through the transport installed by Office startup", async () => {
  vi.spyOn(getApiTransport().axios, "request").mockResolvedValue({
    data: "unconfigured pane",
  });
  const instance = createInstance();
  await instance.init({ lng: "en", resources: {} });
  const runtime = createOfficeAddinRuntime({
    apiBaseUrl: "/api",
    client: "excel",
    loginPath: "/excel/login",
    refreshTokenKey: "excel-runtime-test",
    createI18n: () => instance,
  });
  const request = vi
    .spyOn(runtime.session.transport.axios, "request")
    .mockResolvedValue({ data: "authenticated pane" });
  await expect(
    customAxiosInstance({ url: "/threads", method: "GET" }),
  ).resolves.toBe("authenticated pane");
  expect(request).toHaveBeenCalledOnce();
  vi.restoreAllMocks();
});
