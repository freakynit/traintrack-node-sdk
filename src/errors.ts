export class TrainTrackError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "TrainTrackError";
  }
}

export class TrainTrackApiError extends TrainTrackError {
  readonly status: number;
  readonly statusText: string;
  readonly body: unknown;

  constructor(
    message: string,
    status: number,
    statusText: string,
    body: unknown,
  ) {
    super(message);
    this.name = "TrainTrackApiError";
    this.status = status;
    this.statusText = statusText;
    this.body = body;
  }
}

export class TrainTrackNetworkError extends TrainTrackError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "TrainTrackNetworkError";
  }
}

export class TrainTrackTimeoutError extends TrainTrackNetworkError {
  readonly timeoutMs: number;

  constructor(timeoutMs: number, options?: ErrorOptions) {
    super(`TrainTrack request timed out after ${timeoutMs}ms`, options);
    this.name = "TrainTrackTimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

export class TrainTrackAbortError extends TrainTrackNetworkError {
  constructor(options?: ErrorOptions) {
    super("TrainTrack request was aborted", options);
    this.name = "TrainTrackAbortError";
  }
}
