export interface RequestOptions {
  /** Abort this request. This is independent of the SDK timeout. */
  signal?: AbortSignal;
  /** Override the client-wide timeout for this request. Use 0 to disable it. */
  timeoutMs?: number;
  /** Additional headers for this request. */
  headers?: HeadersInit;
}

export interface TrainTrackClientOptions {
  /** TrainTrack origin, without `/api`. Defaults to http://localhost:8000. */
  baseUrl?: string;
  /** Default request timeout in milliseconds. Defaults to 30 seconds. */
  timeoutMs?: number;
  /** Headers sent with every request. */
  headers?: HeadersInit;
  /** Custom Fetch implementation, useful for instrumentation or testing. */
  fetch?: typeof fetch;
}

export interface Coordinates {
  lat: number;
  lon: number;
}

export interface CachedResponse {
  cached: boolean;
}

export interface HealthResponse {
  status: string;
  time: string;
  version: string;
  cache_entries: number;
  singleflight_active: number;
}

export interface StationSummary {
  code: string | null;
  name: string | null;
}

export interface TrainSearchResult {
  number: string | null;
  name: string | null;
  source: StationSummary;
  destination: StationSummary;
}

export interface SearchTrainsResponse extends CachedResponse {
  query: string;
  count: number;
  trains: TrainSearchResult[];
}

export interface TrainInstance {
  position: string | null;
  start_date: string | null;
  status: number | string | null;
}

export interface TrainInfoResponse extends CachedResponse {
  number: string;
  name: string | null;
  source: string | null;
  destination: string | null;
  instances: TrainInstance[];
}

export interface ScheduleStop {
  code: string;
  name: string;
  arrival: string;
  departure: string;
  distance_km: string | number;
  day: string | number;
  coordinates?: Coordinates;
}

export interface TrainScheduleResponse extends CachedResponse {
  number: string;
  travel_time: string | null;
  days_of_run: string | null;
  stops: ScheduleStop[];
}

export interface LiveStop {
  code: string;
  name: string;
  scheduled_arrival: string;
  scheduled_departure: string;
  actual_arrival: string;
  actual_departure: string;
  delay_arrival: string;
  delay_departure: string;
  platform: string;
  distance_km: string | number;
  status: "departed" | "upcoming";
  coordinates?: Coordinates;
}

export interface CurrentPosition {
  code: string;
  name: string;
  status: "departed";
  delay: string;
  platform: string;
  coordinates?: Coordinates;
}

export interface RouteGeometry {
  type: "LineString";
  /** GeoJSON coordinate order: [longitude, latitude]. */
  coordinates: [number, number][];
  distance_km: string | number;
}

export interface LiveTrainStatus {
  number: string;
  name: string;
  date: string;
  total_stops: number;
  stops: LiveStop[];
  current_position?: CurrentPosition;
  route_geometry?: RouteGeometry;
}

export interface LiveTrainStatusResponse extends LiveTrainStatus, CachedResponse {}

export type TrainSort = "fastest" | "earliest";

export interface BetweenStationsTrain {
  number: string | null;
  name: string | null;
  type: string | null;
  source: StationSummary;
  destination: StationSummary;
  departure: string | null;
  arrival: string | null;
  travel_time: string | null;
  days: string | null;
  classes: string | null;
}

export interface TrainsBetweenResponse extends CachedResponse {
  from: StationSummary;
  to: StationSummary;
  count: number;
  trains: BetweenStationsTrain[];
}

export interface TrainExceptionsResponse extends CachedResponse {
  number: string;
  has_exceptions: boolean;
  message: string;
}

export interface PnrTrain {
  number?: string | null;
  name?: string | null;
  source?: string | null;
  destination?: string | null;
  journey_date?: string | null;
}

export interface PnrPassenger {
  serial: string | number | null;
  booking_status: string | null;
  current_status: string | null;
}

export interface SuccessfulPnrResponse {
  pnr: string;
  success: true;
  train: PnrTrain;
  passengers: PnrPassenger[];
  chart_status: string | null;
}

export interface FailedPnrResponse {
  pnr: string;
  success: false;
  error: string;
}

export type PnrResponse = SuccessfulPnrResponse | FailedPnrResponse;

export interface StationCoordinates extends Coordinates {
  code: string;
  name: string;
}

export interface StationAutocompleteResult {
  code: string;
  name: string;
  state: string;
  zone: string;
  lat: number | null;
  lon: number | null;
}

export interface StationAutocompleteResponse {
  query: string;
  count: number;
  stations: StationAutocompleteResult[];
}

export interface TrackingError {
  number: string;
  error: string;
}

export type TrackingTrain = LiveTrainStatusResponse | TrackingError;

export interface MapTrackingResponse {
  count: number;
  refresh_seconds: number;
  trains: TrackingTrain[];
}

export interface DateParams {
  /** Service start date in DD-MMM-YYYY format, for example 26-Jul-2026. */
  date?: string;
}

export interface TrainsBetweenParams {
  sort?: TrainSort;
}

export interface StationAutocompleteParams {
  /** Maximum result count, from 1 to 20. Defaults to 8 on the server. */
  limit?: number;
}
