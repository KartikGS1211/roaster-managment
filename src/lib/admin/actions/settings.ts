"use server";

import { prisma } from "@/lib/db";
import { mutate } from "../mutate";
import { settingsFormSchema } from "../schemas";

export async function saveSettings(input: unknown) {
  return mutate(settingsFormSchema, input, async (data) => {
    await prisma.$transaction(
      Object.entries(data).map(([key, value]) =>
        prisma.setting.upsert({ where: { key }, create: { key, value }, update: { value } }),
      ),
    );
    return "Settings saved. They apply the next time a roster is generated or validated.";
  });
}
