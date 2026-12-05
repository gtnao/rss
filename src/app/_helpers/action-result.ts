export type ActionFailure = { ok: false; failure: { message: string } };

export function actionFailure(message: string): ActionFailure {
  return { ok: false, failure: { message } };
}
