import { getPrisma } from "@/prisma/client";

type Args = { input: { chatId: string } };

// Removes the conversation with all that was said in it. One already gone is
// left so.
export async function deleteChat({ input }: Args): Promise<void> {
  await getPrisma().chat.deleteMany({ where: { id: input.chatId } });
}
