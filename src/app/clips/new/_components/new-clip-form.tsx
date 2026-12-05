import { zodResolver } from "@hookform/resolvers/zod";
import { Group, Stack, TextInput } from "@mantine/core";
import { IconLink } from "@tabler/icons-react";
import { Controller, useForm } from "react-hook-form";
import { useSubmit } from "react-router";
import { useTranslations } from "use-intl";
import { FormError } from "@/app/_components/form/form-error";
import { SubmitButton } from "@/app/_components/form/submit-button";
import { Form } from "@/components/form";
import { articleUrlLength } from "@/domain/article";
import {
  type ClipFormValues,
  createClipFormSchema,
} from "../_helpers/form-schema";

type Props = {
  // The address the form starts with: the page it was opened from.
  url: string;
  error: string | undefined;
};

export function NewClipForm({ url, error }: Props) {
  const translate = useTranslations();
  const submit = useSubmit();
  const form = useForm<ClipFormValues>({
    resolver: zodResolver(
      createClipFormSchema({
        required: translate("validation.required"),
        invalidUrl: translate("validation.invalidUrl"),
        maxLength: translate("validation.maxLength", articleUrlLength),
      }),
    ),
    defaultValues: { url },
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
              leftSection={<IconLink size={18} />}
              inputMode="url"
              autoComplete="off"
              autoFocus
              label={translate("models.article.fields.url")}
              placeholder="https://example.com/article"
              required
              error={fieldState.error?.message}
            />
          )}
        />
        <FormError message={error} />
        <Group justify="flex-end">
          <SubmitButton>{translate("pages.clips.new.submit")}</SubmitButton>
        </Group>
      </Stack>
    </Form>
  );
}
