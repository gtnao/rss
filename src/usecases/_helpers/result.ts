export type UsecaseResult<Failure, Value extends object = object> =
  | ({ ok: true } & Value)
  | { ok: false; failure: Failure };
