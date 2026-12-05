# ergo0o · Minecraft
First functional starter portal for ThemStevez – Winter26.

## Publish
GitHub Settings > Pages > Deploy from a branch > main > /(root). No build required.
Local preview: run a static HTTP server in the repository root.

## Configuration
Set the Supabase project URL, publishable key, Java server address, BlueMap URL and dedicated community Auth email in config.js. The publishable key is public by design; never commit a service-role key, database password or community password.

In Supabase, disable public signups, create a dedicated community Auth user with a strong shared password, and replace community@example.invalid in both config.js and schema.sql with the same dedicated email. Run supabase/schema.sql in the SQL Editor. The RLS policies restrict reads and inserts to that account. Sessions are held only in memory; refreshing requires login. A shared login does not support individual attribution or individual revocation.

## Scope
Public landing page, winter project, on-demand Java status (third-party mcsrvstat.us API), on-demand BlueMap link, password-protected shared text entries in all ten project categories. Discord disabled. No fake server data.
Current limitations: categories share a generic text-entry model; checklist toggles, dedicated profiles/rankings, archive/edit/delete workflows, real image uploads, administrative roles, and original logo/character artwork are not yet implemented. No production configuration or live test yet. Emoji are temporary visual placeholders.
