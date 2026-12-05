import {
  ActionIcon,
  Box,
  Tooltip,
  useComputedColorScheme,
  useMantineColorScheme,
} from "@mantine/core";
import { IconMoon, IconSun } from "@tabler/icons-react";
import { useTranslations } from "use-intl";

export function ColorSchemeToggle() {
  const translate = useTranslations();
  const { setColorScheme } = useMantineColorScheme();
  const shown = useComputedColorScheme("light", {
    getInitialValueInEffect: true,
  });
  const label = translate("navigation.toggleColorScheme");
  return (
    <Tooltip label={label}>
      <ActionIcon
        variant="subtle"
        color="gray"
        size="lg"
        aria-label={label}
        onClick={() => setColorScheme(shown === "dark" ? "light" : "dark")}
      >
        {/* Both are rendered and one is hidden by the scheme, which the
            server does not know. */}
        <Box component="span" lightHidden lh={0}>
          <IconSun size={18} />
        </Box>
        <Box component="span" darkHidden lh={0}>
          <IconMoon size={18} />
        </Box>
      </ActionIcon>
    </Tooltip>
  );
}
