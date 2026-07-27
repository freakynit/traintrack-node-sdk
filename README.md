# TrainTrack Node.js SDK

A typed TypeScript/Node.js client for the public TrainTrack API provided for free at https://traintrack.stupidlabs.lol/.

## Requirements

- Node.js 18 or newer (the SDK uses the built-in Fetch API)
- A running TrainTrack server

## Install

```sh
npm install traintrack-node-sdk
```

From the repository directly:

```sh
git clone https://github.com/freakynit/traintrack-node-sdk.git
cd traintrack-node-sdk
npm install
npm run build
```

## Quick start

```ts
import { TrainTrackClient } from "traintrack-node-sdk";

const trains = new TrainTrackClient({
  baseUrl: "https://traintrack.stupidlabs.lol",
  timeoutMs: 30_000,
});

const health = await trains.health();
console.log(health.status);

const results = await trains.searchTrains("12301");
console.log(results.trains);

const live = await trains.getLiveStatus("12301");
console.log(live.current_position);
```

`baseUrl` is the server origin without `/api` or a trailing path. It defaults to `https://traintrack.stupidlabs.lol/`.

## API

| SDK method | TrainTrack endpoint |
| --- | --- |
| `health()` | `GET /api/health` |
| `searchTrains(query)` | `GET /api/trains/search` |
| `getTrainInfo(trainNumber)` | `GET /api/trains/{train_no}/info` |
| `getTrainSchedule(trainNumber, { date? })` | `GET /api/trains/{train_no}/schedule` |
| `getLiveStatus(trainNumber, { date? })` | `GET /api/trains/{train_no}/live` |
| `getTrainsBetween(from, to, { sort? })` | `GET /api/trains/between` |
| `getTrainExceptions(trainNumber)` | `GET /api/trains/{train_no}/exceptions` |
| `lookupPnr(pnr)` | `GET /api/pnr/{pnr}` |
| `getStationCoordinates(code)` | `GET /api/station/{code}/coordinates` |
| `autocompleteStations(query, { limit? })` | `GET /api/station/autocomplete` |
| `trackTrains(trainNumbers)` | `GET /api/map/tracking` |

Dates use `DD-MMM-YYYY`, such as `26-Jul-2026`. Between-station sorting accepts `"fastest"` or `"earliest"`. The server allows at most 10 unique train numbers per tracking request by default.

```ts
const schedule = await trains.getTrainSchedule("12301", {
  date: "26-Jul-2026",
});

const between = await trains.getTrainsBetween("HWH", "NDLS", {
  sort: "fastest",
});

const tracking = await trains.trackTrains(["12301", "12302"]);
for (const train of tracking.trains) {
  if ("error" in train) {
    console.error(train.number, train.error);
  } else {
    console.log(train.number, train.current_position);
  }
}
```

All response interfaces and parameter types are exported by the package. API field names intentionally match the JSON contract, including snake_case names such as `current_position`.

## Request options

Every method accepts `RequestOptions` as its last argument:

```ts
const controller = new AbortController();

const result = await trains.searchTrains("Rajdhani", {
  timeoutMs: 5_000,
  signal: controller.signal,
  headers: { "x-tenant": "example" },
});
```

- `timeoutMs` overrides the client timeout; `0` disables the SDK timeout.
- `signal` supports caller-controlled cancellation.
- `headers` adds or overrides headers for that request.

Client-wide headers and a custom Fetch implementation can be supplied to the constructor:

```ts
const client = new TrainTrackClient({
  baseUrl: "https://trains.example.com",
  headers: { authorization: "Bearer example" },
  fetch: instrumentedFetch,
});
```

## Error handling

```ts
import {
  TrainTrackApiError,
  TrainTrackNetworkError,
  TrainTrackTimeoutError,
} from "traintrack-node-sdk";

try {
  await trains.getStationCoordinates("UNKNOWN");
} catch (error) {
  if (error instanceof TrainTrackApiError) {
    console.error(error.status, error.body);
  } else if (error instanceof TrainTrackTimeoutError) {
    console.error(`Timed out after ${error.timeoutMs}ms`);
  } else if (error instanceof TrainTrackNetworkError) {
    console.error(error.message);
  }
}
```

The exported error hierarchy is:

- `TrainTrackError`
- `TrainTrackApiError` for non-2xx HTTP responses; includes `status`, `statusText`, and `body`
- `TrainTrackNetworkError` for transport or malformed-response failures
- `TrainTrackTimeoutError` for SDK timeouts
- `TrainTrackAbortError` for caller cancellation

PNRs are sensitive. Avoid putting them in application logs or telemetry.

## Build

```sh
npm run typecheck
npm run build
```

The build emits ESM, CommonJS, source maps, and TypeScript declarations in `dist/`.
