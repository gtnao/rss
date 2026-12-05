import {
  NumberInput,
  Select,
  Switch,
  TagsInput,
  Textarea,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useEffect, useRef } from "react";
import { useFetcher } from "react-router";
import { useTranslations } from "use-intl";
import type { Settings } from "@/domain/settings";

type KeysOf<Value> = {
  [Key in keyof Settings]: Settings[Key] extends Value ? Key : never;
}[keyof Settings];

// Keeps settings as they are changed: only those named are written. Says
// so once kept, where asked to, for a change that shows nowhere else.
export function useSaveSettings() {
  const translate = useTranslations("pages.settings");
  const fetcher = useFetcher<{ ok: boolean }>();
  const announce = useRef(false);
  const done = fetcher.state === "idle" && fetcher.data?.ok === true;
  useEffect(() => {
    if (done && announce.current) {
      announce.current = false;
      notifications.show({ message: translate("saved") });
    }
  }, [done, translate]);
  return (changed: Partial<Settings>, options?: { announce?: boolean }) => {
    announce.current = options?.announce === true;
    void fetcher.submit(
      { intent: "settings", settings: JSON.stringify(changed) },
      { method: "post" },
    );
  };
}

// A setting that is on or off, kept as it is switched.
export function SettingSwitch(props: {
  name: KeysOf<boolean>;
  checked: boolean;
  label: string;
}) {
  const save = useSaveSettings();
  return (
    <Switch
      aria-label={props.label}
      defaultChecked={props.checked}
      onChange={(event) => save({ [props.name]: event.currentTarget.checked })}
    />
  );
}

// A setting that is a whole number, kept once its field is left with a
// number that is allowed.
export function SettingNumber(props: {
  name: KeysOf<number>;
  value: number;
  range: { min: number; max: number; step?: number };
  label: string;
  suffix?: string;
}) {
  const save = useSaveSettings();
  const { range, value } = props;
  const step = range.step ?? 1;
  return (
    <NumberInput
      aria-label={props.label}
      suffix={props.suffix}
      min={range.min}
      max={range.max}
      step={step}
      allowDecimal={false}
      defaultValue={value}
      w={140}
      onBlur={(event) => {
        const entered = Number.parseInt(event.currentTarget.value, 10);
        if (
          Number.isInteger(entered) &&
          entered >= range.min &&
          entered <= range.max &&
          entered % step === 0 &&
          entered !== value
        ) {
          save({ [props.name]: entered }, { announce: true });
        }
      }}
    />
  );
}

// A setting written in words, kept once its field is left changed.
export function SettingText(props: {
  name: KeysOf<string>;
  value: string;
  label: string;
  placeholder?: string;
  maxLength: number;
  minRows?: number;
}) {
  const save = useSaveSettings();
  return (
    <Textarea
      // Starts over with what is kept when that changes elsewhere.
      key={props.value}
      aria-label={props.label}
      placeholder={props.placeholder}
      autosize
      minRows={props.minRows ?? 2}
      maxRows={14}
      maxLength={props.maxLength}
      defaultValue={props.value}
      onBlur={(event) => {
        const written = event.currentTarget.value.trim();
        if (written !== props.value) {
          save({ [props.name]: written }, { announce: true });
        }
      }}
    />
  );
}

// A setting chosen from a list, kept as it is chosen. An empty choice,
// where there is one, keeps null.
export function SettingSelect<Value extends string>(props: {
  name: keyof Settings;
  value: Value | null;
  label: string;
  data: (
    | { value: Value; label: string }
    | { group: string; items: ({ value: Value; label: string } | Value)[] }
  )[];
  // What is shown while nothing is chosen. Without it something always is.
  placeholder?: string;
  searchable?: boolean;
  width?: number;
}) {
  const save = useSaveSettings();
  return (
    <Select
      aria-label={props.label}
      placeholder={props.placeholder}
      data={props.data}
      defaultValue={props.value}
      allowDeselect={false}
      clearable={props.placeholder != null}
      searchable={props.searchable}
      w={props.width ?? 260}
      maw="100%"
      onChange={(value) => {
        if (value != null || props.placeholder != null) {
          save({ [props.name]: value });
        }
      }}
    />
  );
}

// A setting that is a list of words, kept as words are added and removed.
export function SettingTags(props: {
  name: KeysOf<string[]>;
  value: string[];
  label: string;
  placeholder?: string;
  limit: { count: number; length: number };
}) {
  const save = useSaveSettings();
  return (
    <TagsInput
      aria-label={props.label}
      placeholder={props.placeholder}
      defaultValue={props.value}
      maxTags={props.limit.count}
      maxLength={props.limit.length}
      splitChars={[",", "、"]}
      onChange={(value) => save({ [props.name]: value })}
    />
  );
}
