import { getAiProviders } from "@/di/ai-providers";
import { getInterestAdvisor } from "@/di/interest-advisor";
import { getPrisma } from "@/prisma/client";
import { readSettings } from "@/queries/setting";
import { learnInterests } from "@/usecases/interest/learn";
import { recommendArticles } from "@/usecases/interest/recommend";

// Keeps up with the reader's interests, as far as they set the app to: makes
// them out anew when that is due (or at once, when forced), then judges the
// new articles against them.
export async function followInterests(input: {
  force: boolean;
}): Promise<void> {
  const db = getPrisma();
  const deps = {
    interestAdvisor: getInterestAdvisor(),
    aiProviders: getAiProviders(),
  };
  const now = new Date();
  const settings = await readSettings(db);
  if (settings.learnInterests) {
    await learnInterests({
      deps,
      input: {
        language: settings.language,
        settings,
        now,
        force: input.force,
      },
    });
  }
  if (settings.recommendArticles || settings.mutedTopics !== "") {
    await recommendArticles({
      deps,
      // Read again: the interests may just have been made out anew.
      input: {
        language: settings.language,
        settings: await readSettings(db),
        now,
        force: input.force,
      },
    });
  }
}
