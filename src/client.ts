import {
  TrainTrackAbortError,
  TrainTrackApiError,
  TrainTrackNetworkError,
  TrainTrackTimeoutError,
} from "./errors.js";
import type {
  DateParams,
  HealthResponse,
  LiveTrainStatusResponse,
  MapTrackingResponse,
  PnrResponse,
  RequestOptions,
  SearchTrainsResponse,
  StationAutocompleteParams,
  StationAutocompleteResponse,
  StationCoordinates,
  TrainExceptionsResponse,
  TrainInfoResponse,
  TrainScheduleResponse,
  TrainTrackClientOptions,
  TrainsBetweenParams,
  TrainsBetweenResponse,
} from "./types.js";

const DEFAULT_BASE_URL = "http://localhost:8000";
const DEFAULT_TIMEOUT_MS = 30_000;

type QueryValue = string | number | undefined;

function normalizeBaseUrl(value: string): string {
  const url = new URL(value);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new TypeError("baseUrl must use http or https");
  }
  if (url.search || url.hash) {
    throw new TypeError("baseUrl must not contain a query string or fragment");
  }
  const pathname = url.pathname.replace(/\/+$/, "");
  if (pathname && pathname !== "/") {
    throw new TypeError("baseUrl must be an origin without a path such as /api");
  }
  return url.origin;
}

function validateTimeout(value: number): number {
  if (!Number.isFinite(value) || value < 0) {
    throw new TypeError("timeoutMs must be a finite, non-negative number");
  }
  return value;
}

function extractErrorMessage(body: unknown, status: number): string {
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    for (const key of ["message", "error", "detail"]) {
      if (typeof record[key] === "string" && record[key]) {
        return record[key];
      }
    }
  }
  return `TrainTrack API request failed with status ${status}`;
}

async function parseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

export class TrainTrackClient {
  readonly baseUrl: string;
  readonly timeoutMs: number;

  private readonly defaultHeaders: Headers;
  private readonly fetchImplementation: typeof fetch;

  constructor(options: TrainTrackClientOptions = {}) {
    this.baseUrl = normalizeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.timeoutMs = validateTimeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
    this.defaultHeaders = new Headers(options.headers);
    this.fetchImplementation = options.fetch ?? globalThis.fetch;
    if (typeof this.fetchImplementation !== "function") {
      throw new TypeError(
        "No Fetch implementation is available; use Node.js 18+ or pass options.fetch",
      );
    }
  }

  health(options?: RequestOptions): Promise<HealthResponse> {
    return this.getJson("/api/health", undefined, options);
  }

  searchTrains(
    query: string,
    options?: RequestOptions,
  ): Promise<SearchTrainsResponse> {
    return this.getJson("/api/trains/search", { q: query }, options);
  }

  getTrainInfo(
    trainNumber: string,
    options?: RequestOptions,
  ): Promise<TrainInfoResponse> {
    return this.getJson(
      `/api/trains/${encodeURIComponent(trainNumber)}/info`,
      undefined,
      options,
    );
  }

  getTrainSchedule(
    trainNumber: string,
    params: DateParams = {},
    options?: RequestOptions,
  ): Promise<TrainScheduleResponse> {
    return this.getJson(
      `/api/trains/${encodeURIComponent(trainNumber)}/schedule`,
      { date: params.date },
      options,
    );
  }

  getLiveStatus(
    trainNumber: string,
    params: DateParams = {},
    options?: RequestOptions,
  ): Promise<LiveTrainStatusResponse> {
    return this.getJson(
      `/api/trains/${encodeURIComponent(trainNumber)}/live`,
      { date: params.date },
      options,
    );
  }

  getTrainsBetween(
    from: string,
    to: string,
    params: TrainsBetweenParams = {},
    options?: RequestOptions,
  ): Promise<TrainsBetweenResponse> {
    return this.getJson(
      "/api/trains/between",
      { from, to, sort: params.sort },
      options,
    );
  }

  getTrainExceptions(
    trainNumber: string,
    options?: RequestOptions,
  ): Promise<TrainExceptionsResponse> {
    return this.getJson(
      `/api/trains/${encodeURIComponent(trainNumber)}/exceptions`,
      undefined,
      options,
    );
  }

  lookupPnr(pnr: string, options?: RequestOptions): Promise<PnrResponse> {
    return this.getJson(
      `/api/pnr/${encodeURIComponent(pnr)}`,
      undefined,
      options,
    );
  }

  getStationCoordinates(
    code: string,
    options?: RequestOptions,
  ): Promise<StationCoordinates> {
    return this.getJson(
      `/api/station/${encodeURIComponent(code)}/coordinates`,
      undefined,
      options,
    );
  }

  autocompleteStations(
    query: string,
    params: StationAutocompleteParams = {},
    options?: RequestOptions,
  ): Promise<StationAutocompleteResponse> {
    return this.getJson(
      "/api/station/autocomplete",
      { q: query, limit: params.limit },
      options,
    );
  }

  trackTrains(
    trainNumbers: readonly string[],
    options?: RequestOptions,
  ): Promise<MapTrackingResponse> {
    return this.getJson(
      "/api/map/tracking",
      { trains: trainNumbers.join(",") },
      options,
    );
  }

  private getJson<T>(
    path: string,
    query?: Record<string, QueryValue>,
    options?: RequestOptions,
  ): Promise<T> {
    return this.request<T>(path, query, options);
  }

  private async request<T>(
    path: string,
    query: Record<string, QueryValue> | undefined,
    options: RequestOptions | undefined,
  ): Promise<T> {
    const url = new URL(`${this.baseUrl}${path}`);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }

    const headers = new Headers(this.defaultHeaders);
    headers.set("accept", "application/json");
    for (const [key, value] of new Headers(options?.headers)) {
      headers.set(key, value);
    }
    const timeoutMs = validateTimeout(options?.timeoutMs ?? this.timeoutMs);
    const controller = new AbortController();
    let timedOut = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const abortFromCaller = () => controller.abort(options?.signal?.reason);

    if (options?.signal) {
      if (options.signal.aborted) {
        controller.abort(options.signal.reason);
      } else {
        options.signal.addEventListener("abort", abortFromCaller, { once: true });
      }
    }
    if (timeoutMs > 0) {
      timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs);
    }

    let response: Response;
    let body: unknown;
    try {
      response = await this.fetchImplementation(url, {
        method: "GET",
        headers,
        signal: controller.signal,
      });
      body = await parseBody(response);
    } catch (cause) {
      if (timedOut) {
        throw new TrainTrackTimeoutError(timeoutMs, { cause });
      }
      if (options?.signal?.aborted) {
        throw new TrainTrackAbortError({ cause });
      }
      throw new TrainTrackNetworkError("Unable to reach the TrainTrack API", {
        cause,
      });
    } finally {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
      options?.signal?.removeEventListener("abort", abortFromCaller);
    }

    if (!response.ok) {
      throw new TrainTrackApiError(
        extractErrorMessage(body, response.status),
        response.status,
        response.statusText,
        body,
      );
    }

    if (typeof body === "string" || body === undefined) {
      throw new TrainTrackNetworkError(
        "TrainTrack API returned an invalid JSON response",
      );
    }
    return body as T;
  }
}
