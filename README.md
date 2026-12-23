# myphrasalverbs.cc

"Under construction" page for My Phrasal Verbs, with an email sign-up. Built with
Astro and Tailwind CSS, hosted on Cloudflare Pages.

    npm install
    npm run dev      # page only, http://localhost:4321
    npm run build    # type-check, then build to dist/
    npm test         # build, then check the pages and the sign-up function (local database)
    npm run deploy   # tests, then the production build; Cloudflare runs this
    npm run lint     # ESLint; lint:fix also fixes what it can
    npm run format   # Prettier; format:check only reports

## Sign-up form

The form posts to `functions/api/subscribe.ts`, which saves addresses in the
Cloudflare D1 database `myphrasalverbs` (EU jurisdiction, Finite Timespace account).
`wrangler.toml` binds it to the Pages project as `DB`.
Preview deployments use a separate database, `myphrasalverbs-preview`.

The commands below use the [Cloudflare CLI](https://developers.cloudflare.com/cf/).
Sign in once with `cf auth login` and pick the Finite Timespace account.

Read the list:

    cf d1 query 08ee605f-9539-489a-983a-f4a8092a5e83 --sql "SELECT * FROM subscribers ORDER BY created_at"

Remove someone:

    cf d1 query 08ee605f-9539-489a-983a-f4a8092a5e83 --sql "DELETE FROM subscribers WHERE email = 'name@example.com'"

Undo a mistake, such as a `DELETE` without `WHERE`. This puts the whole database back to
that time (UTC), so sign-ups after it are lost; save the current list first. Cloudflare
keeps the history for a limited number of days:

    cf d1 time-travel restore 08ee605f-9539-489a-983a-f4a8092a5e83 --timestamp "2026-12-31T12:00:00Z"

Apply `schema.sql` (safe to repeat, it only creates a missing table):

    cf d1 query 08ee605f-9539-489a-983a-f4a8092a5e83 --sql "$(cat schema.sql)"

Cloudflare Pages deploys every push to `main` (build command `npm run deploy`, output `dist`).
A failed test stops the deployment.
GitHub Actions checks the format, lint, build and tests on pull requests.
