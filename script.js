const state = { covers: [], query: "", rankedIds: null, useAI: false };
const grid = document.querySelector("#cover-grid");
const form = document.querySelector("#search-form");
const input = document.querySelector("#search-input");
const statusMessage = document.querySelector("#status-message");
const count = document.querySelector("#result-count");
const modeLabel = document.querySelector("#search-mode");
const sortSelect = document.querySelector("#sort-select");
const emptyState = document.querySelector("#empty-state");
const dialog = document.querySelector("#cover-dialog");

async function loadCovers() {
  try {
    const response = await fetch("covers.json");
    if (!response.ok) throw new Error("Could not load covers.json");
    state.covers = await response.json();
    render();
  } catch (error) {
    statusMessage.textContent = "Could not load the cover catalog. Run this site through a local web server rather than opening index.html directly.";
    console.error(error);
  }
}

function searchableText(cover) {
  return [cover.caption, cover.description, cover.date, cover.artist, ...(cover.themes || []), ...(cover.keywords || [])]
    .filter(Boolean).join(" ").toLowerCase();
}

function tokenize(text) {
  return text.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, " ").split(/\s+/).filter(Boolean);
}

function localSearch(query) {
  if (!query.trim()) return [...state.covers];
  const terms = tokenize(query);
  const expanded = {
    lonely: ["solitude", "isolation", "alone"], loneliness: ["solitude", "isolation", "alone"],
    alone: ["solitude", "isolation", "lonely"], city: ["urban", "new york", "skyline"],
    urban: ["city", "street", "subway"], wildlife: ["animals", "nature", "bear", "deer", "cats"],
    animals: ["wildlife", "cats", "deer", "bear"], people: ["person", "family", "community", "woman", "man"],
    outdoors: ["nature", "garden", "water", "woods"], work: ["worker", "baker", "craft", "shop"],
    technology: ["phone", "headphones", "earbuds"], tech: ["phone", "headphones", "earbuds"],
    happy: ["celebration", "leisure", "community"], sad: ["solitude", "isolation"],
    water: ["diving", "dock", "summer"], crowded: ["subway", "commuters", "people"]
  };
  const expandedTerms = [...new Set(terms.flatMap(t => [t, ...(expanded[t] || [])]))];
  const scored = state.covers.map(cover => {
    const title = (cover.caption || "").toLowerCase();
    const themes = (cover.themes || []).join(" ").toLowerCase();
    const description = (cover.description || "").toLowerCase();
    let score = 0;
    for (const term of expandedTerms) {
      if (title.includes(term)) score += 5;
      if (themes.includes(term)) score += 4;
      if (description.includes(term)) score += 1;
    }
    // Give phrase matches a modest boost.
    if (title.includes(query.toLowerCase())) score += 4;
    if (description.includes(query.toLowerCase())) score += 2;
    return { cover, score };
  });
  return scored.filter(item => item.score > 0).sort((a,b) => b.score - a.score).map(item => item.cover);
}

async function aiSearch(query) {
  const response = await fetch("/api/search", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query })
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || `AI search failed (${response.status})`);
  }
  const data = await response.json();
  const byId = new Map(state.covers.map(cover => [cover.id, cover]));
  return (data.ids || []).map(id => byId.get(id)).filter(Boolean);
}

async function runSearch(query) {
  state.query = query.trim();
  state.rankedIds = null;
  if (!state.query) {
    statusMessage.textContent = "Browse the collection or enter a search above.";
    render();
    return;
  }
  if (state.useAI) {
    statusMessage.textContent = "Asking the AI to find conceptually related covers…";
    try {
      const results = await aiSearch(state.query);
      state.rankedIds = results.map(cover => cover.id);
      statusMessage.textContent = results.length
        ? `AI-assisted results for “${state.query}.” Check the descriptions to judge relevance.`
        : "The AI did not return a match. Try local search or a broader query.";
      render();
      return;
    } catch (error) {
      statusMessage.textContent = `${error.message} Showing local keyword results instead.`;
      console.warn(error);
    }
  }
  const results = localSearch(state.query);
  state.rankedIds = results.map(cover => cover.id);
  statusMessage.textContent = results.length
    ? `Showing ${results.length} local match${results.length === 1 ? "" : "es"} for “${state.query}.”`
    : `No local matches for “${state.query}.” Try related words or AI-assisted search.`;
  render();
}

function getVisibleCovers() {
  let covers = state.rankedIds === null ? [...state.covers] :
    state.rankedIds.map(id => state.covers.find(c => c.id === id)).filter(Boolean);
  const sort = sortSelect.value;
  if (sort === "newest") covers.sort((a,b) => (b.date || "").localeCompare(a.date || ""));
  if (sort === "oldest") covers.sort((a,b) => (a.date || "").localeCompare(b.date || ""));
  if (sort === "title") covers.sort((a,b) => (a.caption || "").localeCompare(b.caption || ""));
  return covers;
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[char]);
}

function render() {
  const covers = getVisibleCovers();
  count.textContent = covers.length;
  grid.innerHTML = covers.map(cover => `
    <article class="cover-card" tabindex="0" role="button" aria-label="View details for ${escapeHTML(cover.caption)}" data-id="${escapeHTML(cover.id)}">
      <div class="cover-image-wrap"><img class="cover-image" src="${escapeHTML(cover.image)}" alt="${escapeHTML(cover.caption)}" loading="lazy"></div>
      <div class="card-meta"><span>${escapeHTML(cover.date || "Date unknown")}</span><span>${escapeHTML(cover.id.replace("cover-", "#"))}</span></div>
      <h3>${escapeHTML(cover.caption || "Untitled cover")}</h3>
      <p class="card-description">${escapeHTML(cover.description || "")}</p>
      <div class="theme-list">${(cover.themes || []).slice(0,4).map(theme => `<span class="theme">${escapeHTML(theme)}</span>`).join("")}</div>
    </article>`).join("");
  emptyState.hidden = covers.length > 0;
  grid.hidden = covers.length === 0;
  grid.querySelectorAll(".cover-card").forEach(card => {
    const open = () => showDetails(card.dataset.id);
    card.addEventListener("click", open);
    card.addEventListener("keydown", event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); open(); } });
  });
}

function showDetails(id) {
  const cover = state.covers.find(item => item.id === id);
  if (!cover) return;
  document.querySelector("#dialog-content").innerHTML = `
    <div class="dialog-layout">
      <img src="${escapeHTML(cover.image)}" alt="${escapeHTML(cover.caption)}">
      <div>
        <p class="eyebrow">${escapeHTML(cover.date || "Date unknown")} · ${escapeHTML(cover.id)}</p>
        <h2>${escapeHTML(cover.caption || "Untitled cover")}</h2>
        <p>${escapeHTML(cover.description || "")}</p>
        <div class="theme-list">${(cover.themes || []).map(theme => `<span class="theme">${escapeHTML(theme)}</span>`).join("")}</div>
        ${cover.artist ? `<p><strong>Artist:</strong> ${escapeHTML(cover.artist)}</p>` : ""}
      </div>
    </div>`;
  dialog.showModal();
}

form.addEventListener("submit", event => { event.preventDefault(); runSearch(input.value); });
document.querySelectorAll("[data-query]").forEach(button => button.addEventListener("click", () => {
  input.value = button.dataset.query; runSearch(input.value);
}));
sortSelect.addEventListener("change", render);
document.querySelector("#semantic-toggle").addEventListener("click", () => {
  state.useAI = !state.useAI;
  modeLabel.textContent = state.useAI ? "AI-ASSISTED SEARCH · BACKEND REQUIRED" : "LOCAL SEARCH · NO API KEY NEEDED";
  document.querySelector("#semantic-toggle").textContent = state.useAI ? "Use local search instead" : "Try AI-assisted search";
  if (state.query) runSearch(state.query);
});
document.querySelector("#reset-search").addEventListener("click", () => {
  input.value = ""; state.query = ""; state.rankedIds = null;
  statusMessage.textContent = "Browsing all covers."; render();
});
document.querySelector("#close-dialog").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
loadCovers();
