<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Backend (Lovable Cloud)
- The web app at the root (`src/`) is only the phone app's backend; it has no pages of its own. Why: Lovable Cloud needs a web app, and the product is the Expo app.
- Phone code imports the Supabase client (sign-in only) from `expo/lib/supabase.ts`, which re-exports the generated `expo/integrations/supabase/client.ts`. Why: the generated file is rewritten by Lovable.
- Cloud accounts are phone + password through an internal email (see `expo/lib/contaNuvem.ts`), with email auto-confirm on. Why: no SMS; the internal address cannot receive mail.
- New public tables must `REVOKE ALL ... FROM anon, authenticated` before their tuned `GRANT`s. Why: this database grants ALL by default, which defeats column-level grants.
- The phone reads and writes server data only through operations declared under `src/routes/api/public/` (zod schemas in `src/lib/api-schemas/`) and called from the generated `expo/lib/api.gen.ts`; its Supabase client is for sign-in only. Why: installed builds depend on that contract, and the compatibility check cannot see direct table calls.
- File bytes never pass through an operation: `createCloudUpload` answers a signed address the phone sends the file to, and `finishCloudUpload` records it with the size storage really holds. Why: operations cap request bodies, and the size must not come from the phone.
- The per-account space limit lives in the database (`public.limite_nuvem()`), enforced by a trigger on `ficheiros_nuvem` and the storage upload policy; `expo/lib/quota.ts` mirrors it for display. Why: the phone's check alone can be bypassed.
- Who wrote a post or comment (`autor`) and the `bloqueios` table are readable only with the server key, through the lookups in `src/lib/rede.server.ts`; operations return authors through `authorOf`, which gives the chosen name and photo (or "Anónimo" with no photo) and a code made for that one post or comment, never a person's id. Why: accounts must not learn who wrote something anonymous, and nothing may tie two posts to one person.
- `expo/lib/account.ts` and `expo/lib/cloud.ts` keep only a cached copy of the server's profile and file list; cloud folders are the `pasta` name on each file, so an empty folder exists only on the phone.
