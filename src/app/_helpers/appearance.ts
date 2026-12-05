// The theme and font of the request being answered, by name. Set by the
// Worker, which reads the settings once for each request: the root does not
// read them again.
export type Appearance = { theme: string; font: string };

let requestAppearance: () => Appearance | undefined = () => undefined;

export function setRequestAppearance(read: () => Appearance | undefined): void {
  requestAppearance = read;
}

export function currentAppearance(): Appearance | undefined {
  return requestAppearance();
}
