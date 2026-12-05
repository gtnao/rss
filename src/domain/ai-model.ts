// Who can be asked to write: each needs a key of its own, and a copy of the
// app has those whose key it was given.
export const aiProviders = ["openai", "anthropic"] as const;
export type AiProvider = (typeof aiProviders)[number];

// A model of a provider, as the provider names it.
export type AiModel = { provider: AiProvider; name: string };

// The model of each provider that is asked until the reader chooses one:
// its small, quick one.
const defaultModelNames: Record<AiProvider, string> = {
  openai: "gpt-5-mini",
  anthropic: "claude-haiku-5-5",
};

// As a model is kept in the settings: openai:gpt-5-mini.
export function formatAiModel(model: AiModel): string {
  return `${model.provider}:${model.name}`;
}

export function parseAiModel(value: string): AiModel | null {
  const at = value.indexOf(":");
  const provider = aiProviders.find((name) => name === value.slice(0, at));
  const name = value.slice(at + 1).trim();
  return at === -1 || provider == null || name === ""
    ? null
    : { provider, name };
}

export function defaultAiModel(provider: AiProvider): AiModel {
  return { provider, name: defaultModelNames[provider] };
}

// The model to ask: the one chosen, if its provider can be asked here, or
// else the default of the first provider that can. Null when none can.
export function resolveAiModel(
  chosen: string | null,
  available: AiProvider[],
): AiModel | null {
  const model = chosen == null ? null : parseAiModel(chosen);
  if (model != null && available.includes(model.provider)) {
    return model;
  }
  const provider = available[0];
  return provider == null ? null : defaultAiModel(provider);
}
