// Something that tells which models can be asked.
export interface ModelSource {
  // The names of the models that answer in text, newest first. Empty when
  // they could not be had.
  list(): Promise<string[]>;
}
