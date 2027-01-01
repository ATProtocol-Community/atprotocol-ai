# atprotocol.ai

The website for AI on atproto, an open community exploring AI on the AT Protocol.

Everything in `public/` gets published. It's plain HTML and CSS with no scripts. To preview it, with Node 22.19 or later:

```sh
npm ci --ignore-scripts
npm run preview
```

Then open http://127.0.0.1:4390.

## Docs

The docs pages come from the Markdown files in `docs/`. Don't edit these by hand, because the build writes them: `public/docs/`, `public/llms.txt`, `public/llms-full.txt` and `public/sitemap.xml`.

1. Edit a page in `docs/`. To add one, also give it a place in `docs/nav.json`, which makes the menu.
2. Run `npm run build`.
3. Run `npm run check-pages`. It checks that the built files are up to date, every link on the site works, and each Markdown copy matches its page.
4. Open a pull request with both the Markdown and the built files.

The build handles only the Markdown these pages use, and stops with an error at anything else. `docs/llms.txt` has the parts of `llms.txt` that aren't page descriptions.

To check links to other sites too, run `node scripts/check-pages.mjs --external`.

## Skill downloads

Each `public/*.skill` file is a zip of the skill's published `ai.atprotocol.skill` record. To check that they match, with Node 22.19 or later and `unzip`:

```sh
npm run check-skills
```

When someone updates a skill, update both together:

1. Publish the new version of the record.
2. Zip that same folder, so it unzips to a folder with the skill's name. For example, `zip -r -X find-a-skill.skill find-a-skill`. Leave out hidden files and `node_modules`.
3. Replace the file in `public/`, run the check, and open a pull request.

Between those steps the site offers the older version. The publish workflow shows a warning when a download doesn't match, but doesn't stop, so you can still go back to an earlier version of the site.

## Publishing

Merging doesn't publish anything. To publish:

1. Copy the full SHA of a commit on `main`.
2. Go to **Actions > Publish the site > Run workflow**, keep the branch on `main`, and paste the SHA.
3. The workflow checks that version, then waits for approval.
4. After approval, it publishes `public/` to Cloudflare and checks the live site.

To go back a version, do the same with the last good commit.

The workflow only runs while this repository is public. It needs a `production` environment with required reviewers, limited to `main`, and these environment secrets:

- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN`: a token with the Editor role on the `atprotocol-ai` Worker only.

When the token expires, make a new one with the same access, replace the secret, and delete the old token.

To run the same checks locally, start `npm run preview`. Then, in another terminal:

```sh
npm run check -- http://127.0.0.1:4390
```

## License

[MIT](LICENSE)
