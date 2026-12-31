# atprotocol.ai

The website for AI on atproto, an open community exploring AI on the AT Protocol.

It's plain HTML and CSS, with no build step. Everything in `public/` gets published. To preview it, run:

```sh
python3 -m http.server 8000 --directory public
```

Then open http://localhost:8000.

`public/skills.md` is a plain-text copy of the guide in `public/skills.html`. When you change one, change the other.

## License

[MIT](LICENSE)
