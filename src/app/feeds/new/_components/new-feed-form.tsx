import { zodResolver } from "@hookform/resolvers/zod";
import { Group, Stack, Switch, Text, TextInput } from "@mantine/core";
import { IconRss } from "@tabler/icons-react";
import { Controller, useForm } from "react-hook-form";
import { useSubmit } from "react-router";
import { useTranslations } from "use-intl";
import { FormError } from "@/app/_components/form/form-error";
import { SubmitButton } from "@/app/_components/form/submit-button";
import { useTranslationLanguageName } from "@/app/_helpers/use-content-language";
import { Form } from "@/components/form";
import { feedUrlLength } from "@/domain/feed";
import {
  createFeedFormSchema,
  type FeedFormValues,
} from "../_helpers/form-schema";

type Props = {
  error: string | undefined;
  // What the switches start as: the reader's settings for new feeds.
  automation: { autoTranslate: boolean; autoSummarize: boolean };
};

export function NewFeedForm({ error, automation }: Props) {
  const translate = useTranslations();
  const language = useTranslationLanguageName();
  const submit = useSubmit();
  const form = useForm<FeedFormValues>({
    resolver: zodResolver(
      createFeedFormSchema({
        required: translate("validation.required"),
        invalidUrl: translate("validation.invalidUrl"),
        maxLength: translate("validation.maxLength", feedUrlLength),
      }),
    ),
    defaultValues: { url: "", ...automation },
  });
  return (
    <Form
      noValidate
      onSubmit={form.handleSubmit((values) =>
        submit(values, { method: "post" }),
      )}
    >
      <Stack gap="md">
        <Controller
          control={form.control}
          name="url"
          render={({ field, fieldState }) => (
            <TextInput
              {...field}
              size="md"
              type="url"
              leftSection={<IconRss size={18} />}
              inputMode="url"
              autoComplete="off"
              label={translate("models.feed.fields.url")}
              placeholder="https://example.com"
              required
              error={fieldState.error?.message}
            />
          )}
        />
        <Stack gap="xs">
          <Text size="sm" fw={500}>
            {translate("pages.feeds.new.automation.title")}
          </Text>
          <Switch
            {...form.register("autoTranslate")}
            label={translate("pages.feeds.new.automation.translate", {
              language,
            })}
          />
          <Switch
            {...form.register("autoSummarize")}
            label={translate("pages.feeds.new.automation.summarize")}
          />
          <Text size="xs" c="dimmed">
            {translate("pages.feeds.new.automation.description")}
          </Text>
        </Stack>
        <FormError message={error} />
        <Group justify="flex-end">
          <SubmitButton>{translate("actions.add")}</SubmitButton>
        </Group>
      </Stack>
    </Form>
  );
}
