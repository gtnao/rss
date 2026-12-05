import { IconCheck } from "@tabler/icons-react";
import { useFetcher } from "react-router";
import { useTranslations } from "use-intl";
import type { FontDefinition } from "@/app/_helpers/fonts/definitions";
import { Form } from "@/components/form";
import classes from "./font-picker.module.css";

type Props = { fonts: FontDefinition[]; chosen: string };

export function FontPicker({ fonts, chosen }: Props) {
  const translate = useTranslations("pages.settings.fonts");
  const fetcher = useFetcher();
  // Shown as chosen from the click, before the server has answered.
  const pending = fetcher.formData?.get("font");
  const shown = typeof pending === "string" ? pending : chosen;
  return (
    <Form
      className={classes.grid}
      onSubmit={(event) => {
        event.preventDefault();
        const button = (event.nativeEvent as SubmitEvent).submitter;
        if (button instanceof HTMLButtonElement) {
          void fetcher.submit(
            { intent: "font", font: button.value },
            { method: "post" },
          );
        }
      }}
    >
      {/* Every font is described here, so that each card is written in its
          own. Only the letters of the samples are loaded. */}
      {fonts
        .flatMap((font) => font.stylesheets)
        .map((href) => (
          <link key={href} rel="stylesheet" href={href} precedence="default" />
        ))}
      {fonts.map((font) => (
        <button
          key={font.name}
          type="submit"
          name="font"
          value={font.name}
          className={classes.card}
          aria-pressed={font.name === shown}
        >
          <span
            className={classes.sample}
            style={{ fontFamily: font.family }}
            aria-hidden
          >
            <span className={classes.heading}>{translate("sampleTitle")}</span>
            <span className={classes.body}>{translate("sampleBody")}</span>
          </span>
          <span className={classes.label}>
            {font.label ?? translate("system")}
            {font.name === shown && <IconCheck size={16} stroke={2.4} />}
          </span>
        </button>
      ))}
    </Form>
  );
}
