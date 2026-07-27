import assert from "node:assert/strict";
import test from "node:test";

import { TrainTrackClient } from "../dist/index.js";

const baseUrl = process.env.TRAINTRACK_BASE_URL ?? "http://127.0.0.1:8000";
const client = new TrainTrackClient({ baseUrl, timeoutMs: 10_000 });

test("calls a running TrainTrack server through the SDK", async () => {
  const health = await client.health();
  assert.equal(health.status, "ok");
  assert.match(health.version, /^\d+\.\d+\.\d+$/);

  const station = await client.getStationCoordinates("HWH");
  assert.equal(station.code, "HWH");
  assert.equal(typeof station.lat, "number");
  assert.equal(typeof station.lon, "number");

  const matches = await client.autocompleteStations("HWH", { limit: 3 });
  assert(matches.count > 0);
  assert(matches.stations.some(({ code }) => code === "HWH"));
});
