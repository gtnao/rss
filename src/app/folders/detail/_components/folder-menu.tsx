import {
  ActionIcon,
  Button,
  Group,
  Menu,
  Modal,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { IconDots, IconPencil, IconTrash } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { useFetcher } from "react-router";
import { useTranslations } from "use-intl";
import { Form } from "@/components/form";
import { folderNameLength } from "@/domain/folder";

type Props = { folder: { name: string } };

export function FolderMenu({ folder }: Props) {
  const translate = useTranslations("pages.folders.detail.menu");
  const [renaming, rename] = useDisclosure();
  const [deleting, confirmDelete] = useDisclosure();
  return (
    <>
      <Menu position="bottom-end" width={200}>
        <Menu.Target>
          <ActionIcon
            variant="default"
            size="lg"
            aria-label={translate("open")}
          >
            <IconDots size={17} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item
            leftSection={<IconPencil size={16} />}
            onClick={rename.open}
          >
            {translate("rename")}
          </Menu.Item>
          <Menu.Divider />
          <Menu.Item
            color="red"
            leftSection={<IconTrash size={16} />}
            onClick={confirmDelete.open}
          >
            {translate("delete")}
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
      <Modal
        opened={renaming}
        onClose={rename.close}
        title={translate("rename")}
      >
        <RenameForm name={folder.name} onDone={rename.close} />
      </Modal>
      <Modal
        opened={deleting}
        onClose={confirmDelete.close}
        title={translate("deleteTitle")}
      >
        <DeleteConfirmation onCancel={confirmDelete.close} />
      </Modal>
    </>
  );
}

function RenameForm(props: { name: string; onDone: () => void }) {
  const translate = useTranslations();
  const fetcher = useFetcher<{ ok: boolean }>();
  const [name, setName] = useState(props.name);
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
        if (name.trim() !== "") {
          void fetcher.submit({ intent: "rename", name }, { method: "post" });
        }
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
            {translate("actions.save")}
          </Button>
        </Group>
      </Stack>
    </Form>
  );
}

function DeleteConfirmation(props: { onCancel: () => void }) {
  const translate = useTranslations();
  const fetcher = useFetcher();
  return (
    <Stack gap="md">
      <Text size="sm">
        {translate("pages.folders.detail.menu.deleteDescription")}
      </Text>
      <Group justify="flex-end">
        <Button variant="default" onClick={props.onCancel}>
          {translate("actions.cancel")}
        </Button>
        <Button
          color="red"
          loading={fetcher.state !== "idle"}
          onClick={() =>
            void fetcher.submit({ intent: "delete" }, { method: "post" })
          }
        >
          {translate("actions.delete")}
        </Button>
      </Group>
    </Stack>
  );
}
