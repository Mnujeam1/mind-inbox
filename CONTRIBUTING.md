# Contributing to Mind Inbox

We welcome focused contributions to fast capture, better recall, clearer history and safe local operation. A new workflow should not require a login or send personal notes to a service for the local notebook.

1. Run the notebook using the README quickstart.
2. Reproduce a problem with fictional text only. For recall, include the exact query, a synthetic note, actual results and expected results.
3. Add a test in `test/local-recall.test.mjs` for the behavior you change.
4. Run `node --test test/local-recall.test.mjs` and include the result with your pull request. For UI changes, describe keyboard use and behavior at a narrow width.
5. Note any storage or export format change and how an existing user keeps their notes.

Please use small, reviewable pull requests. Use a private vulnerability reporting channel, if the repository exposes one, for reports involving personal data or credentials; don't publish those details in an issue.
