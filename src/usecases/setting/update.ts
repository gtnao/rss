import type { Settings } from "@/domain/settings";
import { getPrisma } from "@/prisma/client";

type Args = {
  // The settings to change, already checked. Those left out stay.
  input: { settings: Partial<Settings> };
};

// Sets the app to do as given. Running it again changes nothing.
export async function updateSettings({ input }: Args): Promise<void> {
  const db = getPrisma();
  for (const [key, value] of Object.entries(input.settings)) {
    const data = { value: JSON.stringify(value) };
    await db.setting.upsert({
      where: { key },
      create: { key, ...data },
      update: data,
    });
  }
}
