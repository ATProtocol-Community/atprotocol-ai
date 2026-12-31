# atprotocol.ai

The website for AI on atproto, an open community exploring AI on the AT Protocol.

It's plain HTML and CSS, with no build step. Everything in `public/` gets published. To preview it, run:

```sh
python3 -m http.server 8000 --directory public
```

Then open http://localhost:8000.

`public/skills.md` is a plain-text copy of the guide in `public/skills.html`. When you change one, change the other.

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

To run the same checks locally, use Node 22.19 or later:

```sh
npm ci --ignore-scripts
npm run preview
```

Then, in another terminal:

```sh
npm run check -- http://127.0.0.1:4390
```

## License

[MIT](LICENSE)
