import { expect, test } from "@playwright/test";
import { apiUrl, expectedEnvironment } from "./support";

test.describe("API: foundation", () => {
  test("health reports ok, a reachable database and simulated external services", async ({
    request,
  }) => {
    const response = await request.get(`${apiUrl}/api/health`);

    expect(response.status()).toBe(200);
    expect(await response.json()).toMatchObject({
      status: "ok",
      database: "up",
      environment: expectedEnvironment,
      externalServices: "simulated",
    });
  });

  test("an unknown route is answered with an RFC 9457 problem document", async ({
    request,
  }) => {
    const response = await request.get(`${apiUrl}/api/does-not-exist`);

    expect(response.status()).toBe(404);
    expect(response.headers()["content-type"]).toContain(
      "application/problem+json",
    );
    expect(await response.json()).toEqual({
      type: "about:blank",
      title: "Not Found",
      status: 404,
      detail: "Cannot GET /api/does-not-exist",
      instance: "/api/does-not-exist",
    });
  });

  test("an error response carries no stack trace or internal detail", async ({
    request,
  }) => {
    const response = await request.get(`${apiUrl}/api/does-not-exist`);
    const body = await response.text();

    expect(body).not.toMatch(/\bat\s+\S+\s+\(|node_modules|\.ts:\d+/);
  });

  test("the API reference page is served", async ({ request }) => {
    const response = await request.get(`${apiUrl}/api/docs`);

    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("text/html");
  });

  test("the API reference describes the endpoints that exist", async ({
    request,
  }) => {
    // The page above is a shell; the description it renders is this document.
    const response = await request.get(`${apiUrl}/api/docs-json`);
    expect(response.status()).toBe(200);

    const document = (await response.json()) as {
      info: { title: string };
      paths: Record<string, unknown>;
    };
    expect(document.info.title).toBe("WhiteBank Lending API");
    expect(Object.keys(document.paths)).toContain("/api/health");
  });
});
