# Cover Stories: New Yorker Cover Search

A small public-facing experiment for searching a collection of 12 *The New Yorker* cover illustrations by subject, theme, mood, or concept.

## What works

- **Local search works without an API key.** It searches the cover captions, descriptions, and themes, and includes a small set of synonym expansions.
- Browse all 12 covers, sort by date or caption, and open a detail view.
- Optional **Groq-assisted search** asks a language model to rank the cover descriptions for conceptual relevance. The Groq key stays on the server, not in browser JavaScript.

Local keyword matching is a lightweight fallback, not true embedding-based semantic search. Groq-assisted ranking can connect related ideas, but it is still a model judgment and results should be checked against the descriptions.

## Run locally in GitHub Codespaces

This project uses only HTML, CSS, and browser JavaScript for the front end. The optional API connection uses a small Node.js server and no additional npm packages.

1. Upload/extract the project files into your repository, keeping the `covers/` folder and `covers.json` together with `index.html`.
2. In the Codespaces terminal, run:

   ```bash
   node server.js
   ```

3. Open the forwarded port 3000 when Codespaces prompts you. The local search should work immediately.

### Enable Groq-assisted search (optional)

1. Create an API key in the [Groq Console](https://console.groq.com/keys).
2. In the Codespaces terminal, set the key for this terminal session:

   ```bash
   export GROQ_API_KEY="paste-your-key-here"
   ```

3. Start or restart the server:

   ```bash
   node server.js
   ```

4. Click **Try AI-assisted search** on the website and search a concept such as `a sense of isolation` or `people sharing public space`.

Never put a real key in `script.js`, `index.html`, `covers.json`, or a public GitHub commit. If a key has already been committed, revoke it and create a replacement. For persistent Codespaces use, add `GROQ_API_KEY` under the repository's Codespaces secrets settings; restart the Codespace/server after setting it.

## Files

- `index.html` — page structure
- `styles.css` — responsive visual design
- `script.js` — local search, result cards, sorting, and optional AI-search request
- `server.js` — serves the site and proxies Groq requests without exposing the key
- `covers.json` — descriptions and themes for all 12 images
- `covers/` — image files

## Troubleshooting

- If `fetch("covers.json")` fails, don't open `index.html` as a file. Start `node server.js` and open the forwarded port.
- If local search works but AI search reports that it is not configured, set `GROQ_API_KEY` in the terminal and restart `node server.js`.
- If Groq returns an error, check the Codespaces terminal. The model name can be changed with `GROQ_MODEL` if needed.
- If the website is deployed as a static GitHub Pages site, local search works, but the Groq feature will not work unless the backend is separately hosted. Never put the key in the public front end.

## Project note

This is an educational prototype built around a small, AI-described image set. The descriptions and model rankings can be incomplete or mistaken; verify claims about the illustrations rather than treating AI output as authoritative. The project is not affiliated with *The New Yorker*. Cover art remains the property of its respective rights holders.
