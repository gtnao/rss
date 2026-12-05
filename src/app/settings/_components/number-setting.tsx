import { NumberInput } from "@mantine/core";
import { useFetcher } from "react-router";
import type { Settings } from "@/domain/settings";

type NumberKey = {
  [Key in keyof Settings]: Settings[Key] extends number ? Key : never;
}[keyof Settings];

type Props = {
  name: NumberKey;
  value: number;
  range: { min: number; max: number; step?: number };
  label: string;
  description?: string;
  suffix?: string;
};

// One of the settings that is a number, kept once its field is left with a
// number that is allowed.
export function NumberSetting({
  name,
  value,
  range,
  label,
  description,
  suffix,
}: Props) {
  const fetcher = useFetcher();
  const step = range.step ?? 1;
  return (
    <NumberInput
      label={label}
      description={description}
      suffix={suffix}
      min={range.min}
      max={range.max}
      step={step}
      allowDecimal={false}
      defaultValue={value}
      onBlur={(event) => {
        const entered = Number.parseInt(event.currentTarget.value, 10);
        if (
          Number.isInteger(entered) &&
          entered >= range.min &&
          entered <= range.max &&
          entered % step === 0 &&
          entered !== value
        ) {
          void fetcher.submit(
            {
              intent: "settings",
              settings: JSON.stringify({ [name]: entered }),
            },
            { method: "post" },
          );
        }
      }}
      w={220}
    />
  );
}
