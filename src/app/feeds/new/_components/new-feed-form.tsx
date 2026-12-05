import { zodResolver } from "@hookform/resolvers/zod";
import { Group, Stack, TextInput } from "@mantine/core";
import { IconRss } from "@tabler/icons-react";
import { Controller, useForm } from "react-hook-form";
import { useSubmit } from "react-router";
import { useTranslations } from "use-intl";
import { FormError } from "@/app/_components/form/form-error";
import { SubmitButton } from "@/app/_components/form/submit-button";
import { Form } from "@/components/form";
import { feedUrlLength } from "@/domain/feed";
import {
  createFeedFormSchema,
  type FeedFormValues,
} from "../_helpers/form-schema";

type Props = { error: string | undefined };

export function NewFeedForm({ error }: Props) {
  const translate = useTranslations();
  const submit = useSubmit();
  const form = useForm<FeedFormValues>({
    resolver: zodResolver(
      createFeedFormSchema({
        required: translate("validation.required"),
        invalidUrl: translate("validation.invalidUrl"),
        maxLength: translate("validation.maxLength", feedUrlLength),
      }),
    ),
    defaultValues: { url: "" },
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
              placeholder="https://example.com/feed.xml"
              required
              error={fieldState.error?.message}
            />
          )}
        />
        <FormError message={error} />
        <Group justify="flex-end">
          <SubmitButton>{translate("actions.add")}</SubmitButton>
        </Group>
      </Stack>
    </Form>
  );
}
