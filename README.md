# myphrasalverbs.cc

"Under construction" page for My Phrasal Verbs, with an email sign-up. Built with
Astro and Tailwind CSS, hosted on Cloudflare Pages.

    npm install
    npm run dev      # page only, http://localhost:4321
    npm run build    # type-check, then build to dist/

## Sign-up form

The form posts to `functions/api/subscribe.ts`, which saves addresses in a
Cloudflare D1 database. The Pages project needs a D1 binding named `DB`.

    npx wrangler d1 create myphrasalverbs
    npx wrangler d1 execute myphrasalverbs --remote --file=schema.sql

Read the list:

    npx wrangler d1 execute myphrasalverbs --remote --command "SELECT * FROM subscribers ORDER BY created_at"

Remove someone:

    npx wrangler d1 execute myphrasalverbs --remote --command "DELETE FROM subscribers WHERE email = 'name@example.com'"

Cloudflare Pages deploys every push to `main` (build command `npm run build`, output `dist`).
