import {
  ActionIcon,
  Button,
  Group,
  Modal,
  Stack,
  TextInput,
  Tooltip,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { IconFolderPlus } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { useFetcher } from "react-router";
import { useTranslations } from "use-intl";
import { routes } from "@/app/_helpers/routes";
import { Form } from "@/components/form";
import { folderNameLength } from "@/domain/folder";

export function NewFolderButton() {
  const translate = useTranslations();
  const [opened, { open, close }] = useDisclosure();
  return (
    <>
      <Tooltip label={translate("navigation.addFolder")}>
        <ActionIcon
          variant="subtle"
          color="gray"
          size="sm"
          aria-label={translate("navigation.addFolder")}
          onClick={open}
        >
          <IconFolderPlus size={15} />
        </ActionIcon>
      </Tooltip>
      <Modal
        opened={opened}
        onClose={close}
        title={translate("navigation.addFolder")}
      >
        <NewFolderForm onDone={close} />
      </Modal>
    </>
  );
}

// Makes a folder, with the feed in it where one is given.
export function NewFolderForm(props: { feedId?: string; onDone: () => void }) {
  const translate = useTranslations();
  const fetcher = useFetcher<{ ok: boolean }>();
  const [name, setName] = useState("");
  const { onDone } = props;
  const done = fetcher.state === "idle" && fetcher.data?.ok === true;
  useEffect(() => {
    if (done) {
      onDone();
    }
  }, [done, onDone]);
  return (
    <Form
      onSubmit={(event) => {
        event.preventDefault();
        if (name.trim() === "") {
          return;
        }
        void fetcher.submit(
          {
            intent: "create",
            name,
            ...(props.feedId == null ? {} : { feedId: props.feedId }),
          },
          { method: "post", action: routes.folders.manage },
        );
      }}
    >
      <Stack gap="md">
        <TextInput
          data-autofocus
          label={translate("models.folder.fields.name")}
          maxLength={folderNameLength.max}
          value={name}
          onChange={(event) => setName(event.currentTarget.value)}
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={onDone}>
            {translate("actions.cancel")}
          </Button>
          <Button type="submit" loading={fetcher.state !== "idle"}>
            {translate("actions.create")}
          </Button>
        </Group>
      </Stack>
    </Form>
  );
}
