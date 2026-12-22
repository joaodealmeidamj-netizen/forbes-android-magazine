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
- Phone code imports the server client from `expo/lib/supabase.ts`, which re-exports the generated `expo/integrations/supabase/client.ts`. Why: the generated file is rewritten by Lovable.
- Cloud accounts are phone + password through an internal email (see `expo/lib/contaNuvem.ts`), with email auto-confirm on. Why: no SMS; the internal address cannot receive mail.
- New public tables must `REVOKE ALL ... FROM anon, authenticated` before their tuned `GRANT`s. Why: this database grants ALL by default, which defeats column-level grants.
- `expo/lib/account.ts` and `expo/lib/cloud.ts` still keep accounts and cloud files on the phone until the user asks to wire them to the server.
