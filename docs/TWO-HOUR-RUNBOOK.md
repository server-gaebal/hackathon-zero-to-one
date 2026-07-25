# Two-Hour Demo Runbook

Use this schedule to protect the one demo moment that matters. Keep a local preview open until the hosted deployment has been rehearsed.

| Time | Outcome |
| --- | --- |
| 00–15 | Frame one demo moment and create hosted Supabase project. |
| 15–30 | Bootstrap, connect, dry-run, push migration, generate types. |
| 30–85 | Replace copy/data and finish the critical interaction. |
| 85–105 | Run test/lint/build and configure Pages. |
| 105–120 | Rehearse the exact path, keep a local preview fallback. |

## Commands at the 15–30 minute mark

```bash
./scripts/init.sh
./scripts/connect-supabase.sh \
  --project-ref YOUR_20_CHARACTER_PROJECT_REF \
  --publishable-key sb_publishable_YOUR_BROWSER_KEY
npm run db:push:dry
npm run db:push
npm run db:types
```

## Commands at the 85–105 minute mark

```bash
npm test
npm run lint
npm run build
gh auth login
./scripts/configure-pages.sh
git push origin main
```

Do not make a privileged key browser-visible. Before rehearsal, confirm the live project relies on publishable-key access and that the relevant Supabase RLS policies are in place.

If GitHub Pages has not propagated by rehearsal time, use the local fallback:

```bash
npm run preview
```
