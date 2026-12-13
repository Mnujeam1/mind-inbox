# Ask your notebook with your own AI

Mind Inbox works without an AI connection. **Ask AI** sends only notes you check, along with your question, after a request preview and a separate Send click. It does not synchronize your notebook or remember the model's output. The UI does not store your connection or token. Do not paste your model provider's key into the page. If you run a cloud provider, keep its key on the gateway and its privacy terms and costs still apply.

The gateway uses the **OpenAI-compatible Chat Completions** JSON shape. Compatible servers (for example Ollama or an OpenAI-compatible provider through your own relay) can work. This is not direct support for every proprietary API protocol: native Anthropic Messages, Gemini GenerateContent and others need a compatibility gateway. The gateway you control must allow the exact website origin; it must not redirect requests or log sensitive text.

## Start with Ollama on your own computer

1. Start your local Ollama service and make sure you've installed a model. Identify the model ID by running `ollama list` on that computer.
2. Run the Mind Inbox notebook there following the [README](README.md), for example at `http://127.0.0.1:8080/local/`.
3. In a second terminal, run `python3 scripts/local-ai-gateway.py`. It binds to 127.0.0.1 and prints a short-lived gateway access token (valid until it stops). It defaults to Ollama on 127.0.0.1:11434; no provider key is needed.
4. Open **Ask AI**, enter the printed gateway endpoint and token, and the exact model ID. Ask a question, select the notes, review the preview, and send.

For the public Mind Inbox website on the **same computer as your gateway**, start the gateway with `MIND_AI_ORIGIN=https://mind-inbox.mnujeam.chatgpt.site python3 scripts/local-ai-gateway.py`. Browser security or device permissions may block a public HTTPS page from calling localhost; if so use the local notebook above. On iPhone, localhost means the iPhone, not your Mac. To use a remote gateway from iPhone, use your own trusted HTTPS gateway, with correct CORS and access control. The supplied script is intentionally loopback-only and is not intended to be exposed to the Internet.

## Use an OpenAI-compatible cloud provider

Set `MIND_AI_UPSTREAM` to the provider's full HTTPS Chat Completions URL and provide `MIND_AI_PROVIDER_KEY` to the gateway process using your own secret injection or a non-echoing terminal prompt. Then run the script as above. Do not put provider keys in command history, the repository, or notebook text. The browser only gets the temporary gateway token. The local or remote model sees the text you choose to send.

The gateway has a fixed upstream chosen when it starts, no request logging, exact-origin and token checks, and no redirects. Other endpoints require a compatible relay. Ask AI does not invoke tools, edit notes or transmit in the background.
