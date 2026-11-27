// main.js — routing and rendering for ホンモノBF.
// Two views: the searchable deal list (#/) and one deal's detail (#/deal/<id>).
// All data is local (data.js); the only external links are the store links.

import { DEALS, CHECKED } from "./data.js";

const app = document.getElementById("app");
document.getElementById("checked-date").textContent = CHECKED;

const yen = (n) => "¥" + n.toLocaleString("ja-JP");
const pct = (d) => Math.round((1 - d.price / d.usual) * 100);
const saved = (d) => d.usual - d.price;

const VERDICTS = {
  real: { label: "本物", cls: "badge-real" },
  fair: { label: "普通", cls: "badge-fair" },
  caution: { label: "要注意", cls: "badge-caution" },
};
const badge = (d) => {
  const v = VERDICTS[d.verdict];
  return `<span class="badge ${v.cls}">${v.label}</span>`;
};

// List state lives in the URL hash query so screenshots and links can point
// at a filtered list: #/?q=...&cat=...&store=...&min=20&verdict=real&sort=pct
function readState() {
  const h = location.hash || "#/";
  const q = new URLSearchParams(h.includes("?") ? h.slice(h.indexOf("?") + 1) : "");
  return {
    q: q.get("q") || "",
    cat: q.get("cat") || "",
    store: q.get("store") || "",
    min: Number(q.get("min") || 0),
    verdict: q.get("verdict") || "",
    sort: q.get("sort") || "pct",
  };
}
function writeState(s) {
  const q = new URLSearchParams();
  if (s.q) q.set("q", s.q);
  if (s.cat) q.set("cat", s.cat);
  if (s.store) q.set("store", s.store);
  if (s.min) q.set("min", String(s.min));
  if (s.verdict) q.set("verdict", s.verdict);
  if (s.sort && s.sort !== "pct") q.set("sort", s.sort);
  const qs = q.toString();
  history.replaceState(null, "", "#/" + (qs ? "?" + qs : ""));
}

function filteredDeals(s) {
  let list = DEALS.filter((d) => {
    if (s.q) {
      const hay = (d.name + " " + d.maker + " " + d.store + " " + d.category).toLowerCase();
      if (!hay.includes(s.q.toLowerCase())) return false;
    }
    if (s.cat && d.category !== s.cat) return false;
    if (s.store && d.store !== s.store) return false;
    if (s.min && pct(d) < s.min) return false;
    if (s.verdict && d.verdict !== s.verdict) return false;
    return true;
  });
  const by = {
    pct: (a, b) => pct(b) - pct(a),
    saved: (a, b) => saved(b) - saved(a),
    cheap: (a, b) => a.price - b.price,
    pricey: (a, b) => b.price - a.price,
  }[s.sort] || ((a, b) => pct(b) - pct(a));
  return list.sort(by);
}

function dealCard(d) {
  return `
  <article class="card verdict-${d.verdict}">
    <div class="card-top">
      <span class="cat">${d.category}</span>
      ${badge(d)}
    </div>
    <h3 class="card-name"><a href="#/deal/${d.id}">${d.name}</a></h3>
    <p class="card-store">${d.store} ・ ${d.maker}</p>
    <p class="card-price">
      <span class="now">${yen(d.price)}</span>
      <span class="was">${yen(d.usual)}</span>
      <span class="off">-${pct(d)}%</span>
    </p>
    <p class="card-why">${d.why}</p>
    <div class="card-foot">
      <span class="checked">${d.checked} 確認</span>
      <a class="go" href="#/deal/${d.id}">判定の根拠を見る</a>
    </div>
  </article>`;
}

function renderList() {
  const s = readState();
  const cats = [...new Set(DEALS.map((d) => d.category))];
  const stores = [...new Set(DEALS.map((d) => d.store))];
  const list = filteredDeals(s);
  const totalSaved = list.reduce((a, d) => a + saved(d), 0);
  const realCount = list.filter((d) => d.verdict === "real").length;

  app.innerHTML = `
  <section class="hero">
    <h1>その「%オフ」、<span class="hl">本物</span>ですか？</h1>
    <p>日本のブラックフライデー2026から、実際に価格を確認した <strong>${DEALS.length}件</strong> のセールを集め、
    通常価格と過去のセール価格と比べて「本当にお得か」を判定しました。割引率の大きさではなく、根拠で選びます。</p>
    <div class="hero-stats">
      <div><strong>${list.length}</strong><span>表示中のセール</span></div>
      <div><strong>${realCount}</strong><span>「本物」判定</span></div>
      <div><strong>${yen(totalSaved)}</strong><span>表示分の合計値引き額</span></div>
    </div>
  </section>

  <section class="controls" aria-label="検索と絞り込み">
    <input id="f-q" type="search" placeholder="商品名・メーカー・店名で検索" value="${s.q.replace(/"/g, "&quot;")}">
    <div class="chip-row" role="group" aria-label="カテゴリ">
      <button class="chip ${s.cat === "" ? "on" : ""}" data-cat="">すべて</button>
      ${cats.map((c) => `<button class="chip ${s.cat === c ? "on" : ""}" data-cat="${c}">${c}</button>`).join("")}
    </div>
    <div class="control-row">
      <label>店
        <select id="f-store">
          <option value="">すべての店</option>
          ${stores.map((st) => `<option value="${st}" ${s.store === st ? "selected" : ""}>${st}</option>`).join("")}
        </select>
      </label>
      <label>割引率
        <select id="f-min">
          <option value="0" ${s.min === 0 ? "selected" : ""}>すべて</option>
          <option value="20" ${s.min === 20 ? "selected" : ""}>20%以上</option>
          <option value="40" ${s.min === 40 ? "selected" : ""}>40%以上</option>
        </select>
      </label>
      <label>判定
        <select id="f-verdict">
          <option value="">すべて</option>
          <option value="real" ${s.verdict === "real" ? "selected" : ""}>本物だけ</option>
          <option value="fair" ${s.verdict === "fair" ? "selected" : ""}>普通だけ</option>
          <option value="caution" ${s.verdict === "caution" ? "selected" : ""}>要注意だけ</option>
        </select>
      </label>
      <label>並び替え
        <select id="f-sort">
          <option value="pct" ${s.sort === "pct" ? "selected" : ""}>割引率が高い順</option>
          <option value="saved" ${s.sort === "saved" ? "selected" : ""}>値引き額が大きい順</option>
          <option value="cheap" ${s.sort === "cheap" ? "selected" : ""}>価格が安い順</option>
          <option value="pricey" ${s.sort === "pricey" ? "selected" : ""}>価格が高い順</option>
        </select>
      </label>
    </div>
  </section>

  <section class="grid" aria-label="セール一覧">
    ${list.length ? list.map(dealCard).join("") : `<p class="empty">条件に合うセールがありません。絞り込みをゆるめてみてください。</p>`}
  </section>`;

  const rerender = () => { writeState(s); renderListBody(s); };
  document.getElementById("f-q").addEventListener("input", (e) => { s.q = e.target.value; writeState(s); renderListBody(s); restoreFocus("f-q"); });
  app.querySelectorAll(".chip").forEach((ch) => ch.addEventListener("click", () => { s.cat = ch.dataset.cat; rerender(); }));
  document.getElementById("f-store").addEventListener("change", (e) => { s.store = e.target.value; rerender(); });
  document.getElementById("f-min").addEventListener("change", (e) => { s.min = Number(e.target.value); rerender(); });
  document.getElementById("f-verdict").addEventListener("change", (e) => { s.verdict = e.target.value; rerender(); });
  document.getElementById("f-sort").addEventListener("change", (e) => { s.sort = e.target.value; rerender(); });
}

function restoreFocus(id) {
  const el = document.getElementById(id);
  if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
}

// Re-render only the results area (keeps the search box state while typing).
function renderListBody(s) {
  const list = filteredDeals(s);
  const grid = app.querySelector(".grid");
  if (grid) grid.innerHTML = list.length ? list.map(dealCard).join("") : `<p class="empty">条件に合うセールがありません。絞り込みをゆるめてみてください。</p>`;
  const stats = app.querySelectorAll(".hero-stats div strong");
  if (stats.length === 3) {
    stats[0].textContent = String(list.length);
    stats[1].textContent = String(list.filter((d) => d.verdict === "real").length);
    stats[2].textContent = yen(list.reduce((a, d) => a + saved(d), 0));
  }
  app.querySelectorAll(".chip").forEach((ch) => ch.classList.toggle("on", ch.dataset.cat === s.cat));
}

function renderDetail(id) {
  const d = DEALS.find((x) => x.id === id);
  if (!d) { location.hash = "#/"; return; }
  const v = VERDICTS[d.verdict];
  const barW = Math.max(4, Math.round((d.price / d.usual) * 100));
  const others = DEALS.filter((x) => x.category === d.category && x.id !== d.id).slice(0, 3);
  app.innerHTML = `
  <p class="crumb"><a href="#/">← セール一覧に戻る</a></p>
  <article class="detail verdict-${d.verdict}">
    <div class="card-top"><span class="cat">${d.category}</span>${badge(d)}</div>
    <h1>${d.name}</h1>
    <p class="card-store">${d.store} ・ ${d.maker} ・ ${d.note}</p>
    <div class="price-box">
      <div class="price-main">
        <span class="now big">${yen(d.price)}</span>
        <span class="was">通常 ${yen(d.usual)}</span>
        <span class="off big">-${pct(d)}%（${yen(saved(d))}引き）</span>
      </div>
      <div class="bar" role="img" aria-label="通常価格に対するセール価格の割合">
        <div class="bar-fill" style="width:${barW}%"></div>
      </div>
      <p class="bar-note">バーは通常価格に対するセール価格の割合。短いほどお得です。</p>
    </div>
    <section class="verdict-box">
      <h2>判定：${v.label}</h2>
      <p>${d.why}</p>
    </section>
    <dl class="facts">
      <div><dt>販売店</dt><dd>${d.store}</dd></div>
      <div><dt>価格を確認した日時</dt><dd>${d.checked}（日本時間）</dd></div>
      <div><dt>確認元</dt><dd>${d.source}</dd></div>
      <div><dt>備考</dt><dd>${d.note}</dd></div>
    </dl>
    <p><a class="store-btn" href="${d.url}" target="_blank" rel="noopener">${d.store}でこのセールを見る →</a></p>
    <p class="fine">価格は確認時点のものです。在庫切れや価格変更がありえます。購入前に販売店のページで最新価格を確認してください。</p>
  </article>
  ${others.length ? `<section class="related"><h2>同じカテゴリのセール</h2><div class="grid">${others.map(dealCard).join("")}</div></section>` : ""}`;
  window.scrollTo(0, 0);
}

function route() {
  const h = location.hash || "#/";
  const m = h.match(/^#\/deal\/([\w-]+)/);
  if (m) renderDetail(m[1]);
  else renderList();
}
window.addEventListener("hashchange", route);
route();
