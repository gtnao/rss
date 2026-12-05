import { ActionIcon, Group, NumberInput, Text, Tooltip } from "@mantine/core";
import { IconRestore } from "@tabler/icons-react";
import { useTranslations } from "use-intl";
import {
  listedTranslationPrice,
  type ModelPrice,
  modelPriceOf,
} from "@/domain/ai-price";
import { useSaveSettings } from "./setting-fields";
import { SettingRow } from "./setting-layout";

type Props = {
  // The models whose prices are shown, as named in the settings.
  models: string[];
  // The prices the reader set, by model.
  prices: Record<string, ModelPrice>;
  translationPrice: number;
};

const parts = ["input", "cachedInput", "output"] as const;

// What each model and the translation service are taken to charge, for the
// estimate of what was spent: as listed, until the reader says otherwise.
export function PriceSettings({ models, prices, translationPrice }: Props) {
  const translate = useTranslations("pages.settings.prices");
  const save = useSaveSettings();
  return (
    <>
      {models.map((model) => {
        const set = prices[model];
        const listed = modelPriceOf(model, {});
        const shown = set ?? listed;
        return (
          <SettingRow
            key={model}
            label={model.slice(model.indexOf(":") + 1)}
            description={translate(
              set != null ? "yours" : listed != null ? "listed" : "unknown",
            )}
          >
            <Group gap="xs" wrap="nowrap" align="flex-end">
              {parts.map((part) => (
                <NumberInput
                  // Starts over when the price is put back as listed.
                  key={`${part}:${shown?.[part] ?? ""}`}
                  label={translate(part)}
                  size="xs"
                  w={92}
                  min={0}
                  max={10_000}
                  decimalScale={4}
                  prefix="$"
                  hideControls
                  defaultValue={shown?.[part]}
                  onBlur={(event) => {
                    const entered = Number.parseFloat(
                      event.currentTarget.value.replace("$", ""),
                    );
                    if (
                      Number.isFinite(entered) &&
                      entered >= 0 &&
                      entered !== shown?.[part]
                    ) {
                      save(
                        {
                          modelPrices: {
                            ...prices,
                            [model]: {
                              input: 0,
                              cachedInput: 0,
                              output: 0,
                              ...shown,
                              [part]: entered,
                            },
                          },
                        },
                        { announce: true },
                      );
                    }
                  }}
                />
              ))}
              <Tooltip label={translate("reset")}>
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  aria-label={translate("reset")}
                  disabled={set == null}
                  onClick={() =>
                    save({
                      modelPrices: Object.fromEntries(
                        Object.entries(prices).filter(
                          ([name]) => name !== model,
                        ),
                      ),
                    })
                  }
                >
                  <IconRestore size={16} />
                </ActionIcon>
              </Tooltip>
            </Group>
          </SettingRow>
        );
      })}
      <SettingRow
        label={translate("translation")}
        description={translate("translationDescription", {
          listed: listedTranslationPrice,
        })}
      >
        <NumberInput
          aria-label={translate("translation")}
          w={140}
          min={0}
          max={10_000}
          decimalScale={2}
          prefix="$"
          hideControls
          defaultValue={translationPrice}
          onBlur={(event) => {
            const entered = Number.parseFloat(
              event.currentTarget.value.replace("$", ""),
            );
            if (
              Number.isFinite(entered) &&
              entered >= 0 &&
              entered !== translationPrice
            ) {
              save({ translationPrice: entered }, { announce: true });
            }
          }}
        />
      </SettingRow>
      {models.length === 0 && (
        <SettingRow stacked>
          <Text size="sm" c="dimmed">
            {translate("noModels")}
          </Text>
        </SettingRow>
      )}
    </>
  );
}
