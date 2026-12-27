import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { admin } from "@/lib/rede.server";

// Nobody is signed in yet when this is asked, so it is open to everyone: a limit per address keeps it from being
// used to go through all the numbers of Angola. (A server that restarts forgets the count, which is enough here.)
const WINDOW_MS = 10 * 60 * 1000;
const MAX_ASKS = 20;
const asks = new Map<string, number[]>();

function tooMany(request: Request) {
  const who = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("cf-connecting-ip") || "unknown";
  const now = Date.now();
  const recent = (asks.get(who) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  asks.set(who, recent);
  if (asks.size > 5000) for (const [key, times] of asks) if (times.every((t) => now - t >= WINDOW_MS)) asks.delete(key);
  return recent.length > MAX_ASKS;
}

export const Route = createFileRoute("/api/public/conta/telefone")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "checkPhone",
        summary: "Whether an Angolan phone number (9 digits starting with 9) already has an account. Open to anyone, with a limit per address; it only answers yes or no.",
        public: true,
        input: z.object({ phone: z.string().max(20) }),
        output: z.object({ exists: z.boolean() }),
        handler: async ({ input, request }) => {
          const digits = input.phone.replace(/\D/g, "").replace(/^(00)?244(?=\d{9}$)/, "");
          if (!/^9\d{8}$/.test(digits)) throw apiError(400, "O número tem 9 algarismos e começa por 9.");
          if (tooMany(request)) throw apiError(429, "Demasiados pedidos. Tenta de novo daqui a uns minutos.");
          const { data, error } = await (await admin()).from("perfis").select("id").in("telefone", [`244${digits}`, digits]).limit(1);
          if (error) throw error;
          return { exists: (data ?? []).length > 0 };
        },
      }),
    ),
  },
});
