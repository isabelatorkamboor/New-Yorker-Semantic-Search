// Optional Groq-powered semantic ranking endpoint.
// The API key stays on the server and is never sent to the browser.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname);
const PORT = Number(process.env.PORT || 3000);
const KEY = process.env.GROQ_API_KEY;
const MODEL = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";
const MIME = {
  ".html":"text/html; charset=utf-8", ".css":"text/css; charset=utf-8",
  ".js":"text/javascript; charset=utf-8", ".json":"application/json; charset=utf-8",
  ".jpg":"image/jpeg", ".jpeg":"image/jpeg", ".png":"image/png", ".webp":"image/webp",
  ".svg":"image/svg+xml", ".ico":"image/x-icon"
};
const send = (res, status, data, type = "application/json; charset=utf-8") => {
  res.writeHead(status, { "Content-Type": type, "X-Content-Type-Options":"nosniff" });
  res.end(typeof data === "string" ? data : JSON.stringify(data));
};
const readBody = req => new Promise((resolve, reject) => {
  let body = "";
  req.on("data", chunk => { body += chunk; if (body.length > 100_000) reject(new Error("Request too large")); });
  req.on("end", () => { try { resolve(JSON.parse(body || "{}")); } catch { reject(new Error("Invalid JSON")); } });
  req.on("error", reject);
});
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, "covers.json"), "utf8"));

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  if (req.method === "POST" && url.pathname === "/api/search") {
    if (!KEY) return send(res, 503, { error: "AI search is not configured. Set GROQ_API_KEY in the terminal; local search still works." });
    try {
      const { query } = await readBody(req);
      if (typeof query !== "string" || !query.trim()) return send(res, 400, { error: "Enter a search query." });
      const compactCatalog = catalog.map(c => ({
        id: c.id, caption: c.caption, description: c.description, themes: c.themes || [], date: c.date
      }));
      const groqResponse = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "Authorization": `Bearer ${KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: MODEL,
          temperature: 0.1,
          messages: [
            { role: "system", content: "You rank a fixed catalog of illustrated magazine covers for a visual archive search. Match the user's idea to the most relevant descriptions, including conceptual relationships and mood, not just exact words. Use only IDs from the provided catalog. Return strict JSON with one key, ids, containing up to 6 IDs ordered by relevance. If nothing fits, return an empty array. Do not invent details." },
            { role: "user", content: JSON.stringify({ query: query.trim(), catalog: compactCatalog }) }
          ],
          response_format: { type: "json_object" }
        })
      });
      const payload = await groqResponse.json();
      if (!groqResponse.ok) {
        const message = payload?.error?.message || `Groq API returned ${groqResponse.status}`;
        return send(res, 502, { error: message });
      }
      const content = payload?.choices?.[0]?.message?.content || "{}";
      const parsed = JSON.parse(content);
      const allowed = new Set(catalog.map(c => c.id));
      const ids = Array.isArray(parsed.ids) ? parsed.ids.filter(id => allowed.has(id)).slice(0, 6) : [];
      return send(res, 200, { ids });
    } catch (error) {
      console.error("Search error:", error.message);
      return send(res, 500, { error: "The AI search request failed. Check the server terminal for details." });
    }
  }

  if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, { error: "Method not allowed" });
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === "/") pathname = "/index.html";
  const filePath = path.resolve(ROOT, "." + pathname);
  if (!filePath.startsWith(ROOT + path.sep) && filePath !== ROOT) return send(res, 403, "Forbidden", "text/plain");
  fs.readFile(filePath, (err, data) => {
    if (err) return send(res, 404, "Not found", "text/plain; charset=utf-8");
    res.writeHead(200, { "Content-Type": MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream", "X-Content-Type-Options":"nosniff" });
    if (req.method === "HEAD") return res.end();
    res.end(data);
  });
});
server.listen(PORT, "0.0.0.0", () => console.log(`Cover Stories running at http://localhost:${PORT}`));
