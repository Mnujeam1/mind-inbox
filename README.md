# Mind Inbox

**Catch the thought. Find it in either language.**

[**Try the live demo**](https://mind-inbox.mnujeam.chatgpt.site/?demo=1) · Three fictional Memory Trails. No account needed.

Mind Inbox is an experimental thought inbox for people who switch between Arabic and English. Write a note without picking a folder. Later, search in the other language and see the original note and the words that matched.

![Personal Memory Map centered on a notebook thought, with interactive links to nearby notes](docs/personal-memory-map.png)

## Try the local notebook

No account, database, API key, or package installation. Serve the static files with Python 3:

```sh
git clone https://github.com/Mnujeam1/mind-inbox.git
cd mind-inbox
python3 -m http.server 8080 --bind 127.0.0.1 --directory client/public
```

Open [the fictional Memory Trails demo](http://127.0.0.1:8080/local/?demo=1). Tap **تذكرة القطار**: an Arabic clue surfaces an English note about a train ticket. Tap **Follow a connection** to see another note linked by a shared topic. Or try **Lemon recipe** to find an Arabic recipe. The demo does not open your personal notebook until you explicitly exit sample mode.

- **Capture:** Arabic and English text, stored in this browser profile. Delete a single note with confirmation.
- **Recall:** Arabic spelling normalization, a small bilingual concept dictionary, and explainable keyword ranking. It is not an LLM, translator, or full semantic search.
- **Take it with you:** Export your notes to Markdown with internal links between notes sharing supported topics. No lock-in.
- **Memory Trails:** Three guided fictional searches show how a clue matches exact words in another language. Expand an original note to explore related thoughts, based on shared dictionary topics. No invented connections.

Local Recall does not send your notes anywhere unless you explicitly use the optional Ask AI send action. It does not encrypt them, sync them, or back them up. Clearing browser data or changing origin can make saved notes unavailable; export first. For now the local notebook is text-only.

## Your personal notebook

- **Memory Map:** choose any saved note as the center. Follow links based on shared bilingual concepts, distinctive words or a deliberate `#tag`. Every connection shows its reasons.
- **Capture and review:** edit or pin notes, then resurface older notes and mark them reviewed. Sample mode never enters your notebook.
- **Files you own:** export linked Markdown or make a JSON backup and merge it on another device. Import does not overwrite existing notes. There is no automatic sync.
- **Ask AI:** choose the notes and inspect the exact question and note text before sending to your own OpenAI-compatible gateway. [Set up a local or compatible gateway](AI-GATEWAY.md); model keys stay at the gateway.

## Repository layout

| Path | Purpose |
| --- | --- |
| `client/public/local/` | Standalone notebook: HTML, CSS and JavaScript modules |
| `test/local-recall.test.mjs` | Local recall, storage and Markdown tests |
| `client/src/`, `server/`, `drizzle/` | Separate, original React/tRPC/MySQL experiment with managed sign-in and provider-backed features |

The original server experiment is **not** needed for Local Recall and does **not** make the same local-only privacy promise. Its provider integrations are not part of the supported quickstart.

```sh
node --test test/*.test.mjs
```

## Contribute

Start with [CONTRIBUTING.md](CONTRIBUTING.md). A good first contribution is a fictional Arabic/English search example that fails today and a focused regression test. Please do not attach your real notes, voice recordings, or credentials to an issue.

The project is early: we do not claim adoption or production readiness. See [ROADMAP.md](ROADMAP.md) for the release scope and what we want to measure next.

## License

[MIT](LICENSE) for project-owned code. Third-party libraries, assets and imported code remain subject to their applicable licenses.
