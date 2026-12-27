import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiGet, apiHandlers } from "@/lib/api-route";
import { admin, blockedBy } from "@/lib/rede.server";

export const Route = createFileRoute("/api/public/rede/bloqueios")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getBlockedCount",
        summary: "How many people the caller blocked. Their names are not shown: the Starbook has no profiles, and some of them are anonymous.",
        output: z.object({ count: z.number() }),
        handler: async ({ userId }) => ({ count: (await blockedBy(userId)).size }),
      }),
      apiDelete({
        name: "unblockAll",
        summary: "Unblocks everyone the caller blocked.",
        output: z.object({ count: z.number() }),
        handler: async ({ userId }) => {
          const count = (await blockedBy(userId)).size;
          const { error } = await (await admin()).from("bloqueios").delete().eq("bloqueador", userId);
          if (error) throw error;
          return { count };
        },
      }),
    ),
  },
});
