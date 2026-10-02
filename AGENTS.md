<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

# Project rules
- Data access uses the browser client with RLS; admin rights come from the user_roles table via has_role. Why: simple, secure per-user access without server functions.
- Room photos are resized client-side and stored as JPEG data URLs on the projects row. Why: avoids storage bucket setup; keeps a project self-contained.
- Wall selections are stored as JSON regions in image-pixel coordinates and rendered by src/lib/paint.ts. Why: editable selections independent of display size.
- The first registered account is auto-granted admin by the signup trigger. Why: bootstrap an admin without manual SQL.
