import assert from "node:assert/strict";
import { once } from "node:events";
import http from "node:http";
import test from "node:test";

import {
  TrainTrackAbortError,
  TrainTrackApiError,
  TrainTrackClient,
  TrainTrackNetworkError,
  TrainTrackTimeoutError,
} from "../dist/index.js";

async function mockServer(handler) {
  const server = http.createServer(handler);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address === "object");
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: async () => {
      server.close();
      await once(server, "close");
    },
  };
}

test("maps every SDK method to the documented endpoint", async (t) => {
  const requests = [];
  const server = await mockServer((request, response) => {
    requests.push({
      url: request.url,
      accept: request.headers.accept,
      clientHeader: request.headers["x-client"],
    });
    response.writeHead(200, { "content-type": "application/json" });
    response.end("{}");
  });
  t.after(server.close);

  const client = new TrainTrackClient({
    baseUrl: `${server.baseUrl}/`,
    headers: { "x-client": "sdk-test" },
  });

  await client.health();
  await client.searchTrains("Rajdhani & Express");
  await client.getTrainInfo("12301");
  await client.getTrainSchedule("12301", { date: "26-Jul-2026" });
  await client.getLiveStatus("12301");
  await client.getTrainsBetween("HWH", "NDLS", { sort: "earliest" });
  await client.getTrainExceptions("12301");
  await client.lookupPnr("1234567890");
  await client.getStationCoordinates("HWH");
  await client.autocompleteStations("how jn", { limit: 4 });
  await client.trackTrains(["12301", "12302"]);

  assert.deepEqual(
    requests.map(({ url }) => url),
    [
      "/api/health",
      "/api/trains/search?q=Rajdhani+%26+Express",
      "/api/trains/12301/info",
      "/api/trains/12301/schedule?date=26-Jul-2026",
      "/api/trains/12301/live",
      "/api/trains/between?from=HWH&to=NDLS&sort=earliest",
      "/api/trains/12301/exceptions",
      "/api/pnr/1234567890",
      "/api/station/HWH/coordinates",
      "/api/station/autocomplete?q=how+jn&limit=4",
      "/api/map/tracking?trains=12301%2C12302",
    ],
  );
  assert.equal(requests[0].clientHeader, "sdk-test");
  assert(requests.every(({ accept }) => accept === "application/json"));
});

test("exposes status and body for API errors", async (t) => {
  const body = { error: "rate_limit_exceeded", message: "Too many requests" };
  const server = await mockServer((_request, response) => {
    response.writeHead(429, {
      "content-type": "application/json",
    });
    response.end(JSON.stringify(body));
  });
  t.after(server.close);

  const client = new TrainTrackClient({ baseUrl: server.baseUrl });
  await assert.rejects(client.health(), (error) => {
    assert(error instanceof TrainTrackApiError);
    assert.equal(error.status, 429);
    assert.equal(error.message, "Too many requests");
    assert.deepEqual(error.body, body);
    return true;
  });
});

test("reports malformed successful JSON responses", async (t) => {
  const server = await mockServer((_request, response) => {
    response.writeHead(200, { "content-type": "application/json" });
    response.end("not-json");
  });
  t.after(server.close);

  const client = new TrainTrackClient({ baseUrl: server.baseUrl });
  await assert.rejects(
    client.health(),
    (error) =>
      error instanceof TrainTrackNetworkError &&
      /invalid JSON/.test(error.message),
  );
});

test("enforces request timeouts", async (t) => {
  const server = await mockServer((_request, response) => {
    response.writeHead(200, { "content-type": "application/json" });
    response.flushHeaders();
    setTimeout(() => {
      response.end("{}");
    }, 100);
  });
  t.after(server.close);

  const client = new TrainTrackClient({
    baseUrl: server.baseUrl,
    timeoutMs: 10,
  });
  await assert.rejects(
    client.health(),
    (error) =>
      error instanceof TrainTrackTimeoutError && error.timeoutMs === 10,
  );
});

test("distinguishes caller cancellation from a timeout", async () => {
  const controller = new AbortController();
  controller.abort();
  const client = new TrainTrackClient({ baseUrl: "http://127.0.0.1:1" });
  await assert.rejects(
    client.health({ signal: controller.signal }),
    (error) => error instanceof TrainTrackAbortError,
  );
});

test("validates client configuration", () => {
  assert.throws(
    () => new TrainTrackClient({ baseUrl: "http://localhost:8000/api" }),
    /without a path/,
  );
  assert.throws(
    () => new TrainTrackClient({ timeoutMs: -1 }),
    /non-negative/,
  );
});
