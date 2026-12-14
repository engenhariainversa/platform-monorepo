import { INestApplication } from "@nestjs/common";
import WebSocket from "ws";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestApp } from "../../test/helpers";
import { listen } from "../../test/ws";
import { WS_MAX_PAYLOAD_BYTES } from "./socket-limits";

function closeCodeAfterSending(url: string, bytes: number): Promise<number> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url, "graphql-transport-ws");
    ws.on("open", () => ws.send("x".repeat(bytes)));
    ws.on("close", (code) => resolve(code));
    ws.on("error", () => undefined);
    setTimeout(() => reject(new Error("socket did not close")), 5_000);
  });
}

describe("websocket frame limit", () => {
  let app: INestApplication;
  let url: string;

  beforeAll(async () => {
    app = await createTestApp();
    url = await listen(app);
  });
  afterAll(async () => {
    await app.close();
  });

  it("closes the socket with 1009 when a frame exceeds the limit", async () => {
    expect(await closeCodeAfterSending(url, WS_MAX_PAYLOAD_BYTES + 1)).toBe(1009);
  });

  it("accepts a frame within the limit (graphql-ws closes it for the bad message, not for size)", async () => {
    expect(await closeCodeAfterSending(url, 1024)).not.toBe(1009);
  });
});
