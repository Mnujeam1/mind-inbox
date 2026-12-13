# Mind Inbox

**Catch the thought. Find it in either language.**

Mind Inbox is an experimental thought inbox for people who switch between Arabic and English. Write a note without picking a folder. Later, search in the other language and see the original note and the words that matched.

![Sample mode: searching for approval of a receipt in Arabic finds the original English note](docs/local-recall-demo.png)

## Try the local notebook

No account, database, API key, or package installation. Serve the static files with Python 3:

```sh
git clone https://github.com/Mnujeam1/mind-inbox.git
cd mind-inbox
python3 -m http.server 8080 --bind 127.0.0.1 --directory client/public
```

Open [Local Recall](http://127.0.0.1:8080/local/). Select **Try sample notes**. The query `اعتماد الإيصال` finds a note containing “the receipt was approved.” Then try `pump maintenance` or search for a word from a note you added yourself.

- **Capture:** Arabic and English text, stored in this browser profile.
- **Recall:** Arabic spelling normalization, a small bilingual concept dictionary, and explainable keyword ranking. It is not an LLM, translator, or full semantic search.
- **Take it with you:** Export your notes to Markdown with internal links between notes sharing supported topics. No lock-in.
- **Sample mode:** Built-in fictional notes, kept separate from personal notes.

Local Recall does not send your notes to a server. It does not encrypt them, sync them, or back them up. Clearing browser data or changing origin can make saved notes unavailable; export first. For now the local notebook is text-only.

## Repository layout

| Path | Purpose |
| --- | --- |
| `client/public/local/` | Standalone notebook: HTML, CSS and JavaScript modules |
| `test/local-recall.test.mjs` | Local recall, storage and Markdown tests |
| `client/src/`, `server/`, `drizzle/` | Separate, original React/tRPC/MySQL experiment with managed sign-in and provider-backed features |

The original server experiment is **not** needed for Local Recall and does **not** make the same local-only privacy promise. Its provider integrations are not part of the supported quickstart.

```sh
node --test test/local-recall.test.mjs
```

## Contribute

Start with [CONTRIBUTING.md](CONTRIBUTING.md). A good first contribution is a fictional Arabic/English search example that fails today and a focused regression test. Please do not attach your real notes, voice recordings, or credentials to an issue.

The project is early: we do not claim adoption or production readiness. See [ROADMAP.md](ROADMAP.md) for the release scope and what we want to measure next.

## License

[MIT](LICENSE) for project-owned code. Third-party libraries, assets and imported code remain subject to their applicable licenses.
