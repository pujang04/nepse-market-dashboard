// ===== DATA (clearly labelled demo data, not live NEPSE prices) =====
const fallbackStocks = [
    { symbol: "NABIL", company: "Nabil Bank",              sector: "Banking",       price: 520.50, change: 2.45 },
    { symbol: "NICA",  company: "NIC Asia Bank",           sector: "Banking",       price: 410.00, change: -1.20 },
    { symbol: "SCB",   company: "Standard Chartered Bank", sector: "Banking",       price: 650.00, change: 0.85 },
    { symbol: "GBIME", company: "Global IME Bank",         sector: "Banking",       price: 245.00, change: 1.10 },
    { symbol: "NLIC",  company: "Nepal Life Insurance",    sector: "Insurance",     price: 690.00, change: -0.40 },
    { symbol: "LICN",  company: "Life Insurance Corp",     sector: "Insurance",     price: 720.00, change: 1.75 },
    { symbol: "NHPC",  company: "Nepal Hydro Power",       sector: "Hydropower",    price: 310.00, change: 3.10 },
    { symbol: "CHCL",  company: "Chilime Hydropower",      sector: "Hydropower",    price: 505.00, change: -2.05 },
    { symbol: "UPPER", company: "Upper Tamakoshi",         sector: "Hydropower",    price: 395.00, change: 0.30 },
    { symbol: "SHIVM", company: "Shivam Cements",          sector: "Manufacturing", price: 480.00, change: -0.65 },
    { symbol: "HDL",   company: "Himalayan Distillery",    sector: "Manufacturing", price: 1850.00, change: 1.40 },
    { symbol: "NTC",   company: "Nepal Telecom",           sector: "Telecom",       price: 880.00, change: 0.55 }
];

const INDEX = { value: 2650.00, change: 1.25 };
let stocks = [];
const API_URL = "http://localhost:5236/api";

async function loadStocks() {
    const badge = document.querySelector(".data-status");
    try {
        const response = await fetch(`${API_URL}/stocks`);
        if (!response.ok) throw new Error("API error " + response.status);
        stocks = await response.json();
        badge.textContent = "DEMO DATA · LIVE FROM API";
    } catch (error) {
        console.error(error);
        stocks = fallbackStocks;
        badge.textContent = "DEMO DATA · OFFLINE";
    }
}

// ===== HELPERS =====
const $ = id => document.getElementById(id);
const money = n => "Rs. " + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = n => (n > 0 ? "+" : "") + n.toFixed(2) + "%";
const moveClass = n => (n >= 0 ? "positive" : "negative");

function load(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
}
function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
}

// Deterministic fake price history so charts look the same on every reload
function makeHistory(endValue, seedText, days = 30, volatility = 0.015) {
    let seed = [...seedText].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483646, 7) + 1;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const values = [endValue];
    for (let i = 1; i < days; i++) {
        values.unshift(values[0] / (1 + (rnd() - 0.5) * 2 * volatility));
    }
    return values.map(v => +v.toFixed(2));
}
const historyLabels = (days = 30) =>
    Array.from({ length: days }, (_, i) => (i === days - 1 ? "Today" : `-${days - 1 - i}d`));

// ===== STATE =====
let watchlist = load("nepse_watchlist", []);
let portfolio = load("nepse_portfolio", []);   // [{symbol, qty, buyPrice}]
let selectedSymbol = null;
const charts = {};

// ===== ELEMENTS =====
const stockList = $("stock-list");
const searchInput = $("stock-search");
const sortSelect = $("stock-sort");
const sectorFilter = $("sector-filter");
const stockDetails = $("stock-details");

// ===== CHARTS =====
if (typeof Chart !== "undefined") {
    Chart.defaults.color = "#94A3B8";
    Chart.defaults.borderColor = "#263449";
}

function drawChart(canvasId, config) {
    const canvas = $(canvasId);
    if (!canvas || typeof Chart === "undefined") return;
    if (charts[canvasId]) charts[canvasId].destroy();
    config.options = { responsive: true, maintainAspectRatio: false, ...config.options };
    charts[canvasId] = new Chart(canvas, config);
}

function lineChart(canvasId, labels, data, up) {
    const color = up ? "#22C55E" : "#EF4444";
    drawChart(canvasId, {
        type: "line",
        data: {
            labels,
            datasets: [{ data, borderColor: color, backgroundColor: color + "22", fill: true, tension: 0.3, pointRadius: 0, borderWidth: 2 }]
        },
        options: { plugins: { legend: { display: false } }, scales: { x: { ticks: { maxTicksLimit: 6 } } } }
    });
}

// ===== NAVIGATION =====
const titles = {
    dashboard: ["Market Overview", "Welcome to your market dashboard."],
    stocks:    ["Stocks", "Search, filter and explore listed companies."],
    watchlist: ["Watchlist", "Stocks you are keeping an eye on."],
    portfolio: ["Portfolio", "Track your holdings and profit or loss."],
    sectors:   ["Sectors", "See which parts of the market are moving."]
};

function showView(name) {
    document.querySelectorAll(".view").forEach(v => (v.hidden = v.id !== "view-" + name));
    document.querySelectorAll(".sidebar nav a").forEach(a =>
        a.classList.toggle("active", a.dataset.view === name));
    $("page-title").textContent = titles[name][0];
    $("page-subtitle").textContent = titles[name][1];

    if (name === "dashboard") renderDashboard();
    if (name === "stocks") updateStockDisplay();
    if (name === "watchlist") renderWatchlist();
    if (name === "portfolio") renderPortfolio();
    if (name === "sectors") renderSectors();
}

document.querySelectorAll(".sidebar nav a").forEach(link => {
    link.addEventListener("click", event => {
        event.preventDefault();
        showView(link.dataset.view);
    });
});

// ===== SEARCH + SORT =====
function searchStocks(searchTerm, sector = "all") {
    const query = searchTerm.trim().toLowerCase();
    return stocks.filter(stock =>
        (sector === "all" || stock.sector === sector) &&
        (stock.symbol.toLowerCase().includes(query) ||
         stock.company.toLowerCase().includes(query))
    );
}

function sortStocks(stockData, sortOption) {
    const sorted = [...stockData];
    switch (sortOption) {
        case "price-high":  return sorted.sort((a, b) => b.price - a.price);
        case "price-low":   return sorted.sort((a, b) => a.price - b.price);
        case "change-high": return sorted.sort((a, b) => b.change - a.change);
        case "change-low":  return sorted.sort((a, b) => a.change - b.change);
        default:            return sorted;
    }
}

// ===== RENDER STOCK ROWS =====
function renderStocks(stockData, container = stockList, emptyMessage = "No stocks match your search.") {
    container.innerHTML = "";

    if (stockData.length === 0) {
        container.innerHTML = `<p class="empty">${emptyMessage}</p>`;
        return;
    }

    stockData.forEach(stock => {
        const row = document.createElement("div");
        row.className = "stock-row";
        const watched = watchlist.includes(stock.symbol);

        row.innerHTML = `
            <button class="star ${watched ? "on" : ""}" title="${watched ? "Remove from" : "Add to"} watchlist">${watched ? "★" : "☆"}</button>
            <strong>${stock.symbol}</strong>
            <span>${stock.company}</span>
            <span>${money(stock.price)}</span>
            <span class="${moveClass(stock.change)}">${pct(stock.change)}</span>
        `;

        row.querySelector(".star").addEventListener("click", event => {
            event.stopPropagation();
            toggleWatchlist(stock.symbol);
        });

        row.addEventListener("click", () => {
            showView("stocks");
            showStockDetails(stock.symbol);
        });

        container.appendChild(row);
    });
}

function updateStockDisplay() {
    const filtered = searchStocks(searchInput.value, sectorFilter.value);
    renderStocks(sortStocks(filtered, sortSelect.value));
}

// ===== STOCK DETAILS =====
function showStockDetails(symbol) {
    const stock = stocks.find(item => item.symbol === symbol);
    if (!stock) return;
    selectedSymbol = symbol;

    const watched = watchlist.includes(symbol);

    stockDetails.innerHTML = `
        <h2>${stock.company}</h2>
        <p>Symbol: ${stock.symbol} &nbsp;|&nbsp; Sector: ${stock.sector}</p>
        <h3>${money(stock.price)}</h3>
        <p class="${moveClass(stock.change)}">${pct(stock.change)}</p>
        <div class="details-actions">
            <button class="btn secondary" id="detail-watch">${watched ? "★ Remove from watchlist" : "☆ Add to watchlist"}</button>
            <button class="btn" id="detail-portfolio">Add to portfolio</button>
        </div>
        <div class="chart-box"><canvas id="stock-chart"></canvas></div>
        <p>Market status: Demo data (price history is simulated)</p>
    `;

    const history = makeHistory(stock.price, stock.symbol);
    lineChart("stock-chart", historyLabels(), history, stock.change >= 0);

    $("detail-watch").addEventListener("click", () => toggleWatchlist(symbol));
    $("detail-portfolio").addEventListener("click", () => {
        showView("portfolio");
        $("pf-symbol").value = symbol;
        $("pf-price").value = stock.price;
        $("pf-qty").focus();
    });

    stockDetails.scrollIntoView({ behavior: "smooth", block: "start" });
}

// ===== WATCHLIST =====
function toggleWatchlist(symbol) {
    watchlist = watchlist.includes(symbol)
        ? watchlist.filter(s => s !== symbol)
        : [...watchlist, symbol];
    save("nepse_watchlist", watchlist);

    updateStockDisplay();
    renderWatchlist();
    renderDashboard(false);
    if (selectedSymbol === symbol) showStockDetails(symbol);
}

function renderWatchlist() {
    const watched = stocks.filter(s => watchlist.includes(s.symbol));
    renderStocks(watched, $("watchlist-list"), "Your watchlist is empty. Click the ☆ next to a stock to add it.");
}

// ===== DASHBOARD =====
function renderDashboard(withChart = true) {
    const up = stocks.filter(s => s.change > 0).length;
    const down = stocks.filter(s => s.change < 0).length;

    $("breadth").innerHTML = `<span class="positive">${up}↑</span> / <span class="negative">${down}↓</span>`;
    $("listed-count").textContent = stocks.length;

    renderStocks(sortStocks(stocks, "change-high").slice(0, 3), $("top-gainers"));
    renderStocks(sortStocks(stocks, "change-low").slice(0, 3), $("top-losers"));

    if (withChart && !$("view-dashboard").hidden) {
        lineChart("index-chart", historyLabels(), makeHistory(INDEX.value, "NEPSE-INDEX", 30, 0.008), INDEX.change >= 0);
    }
}

// ===== PORTFOLIO =====
function populateSelects() {
    $("pf-symbol").innerHTML = stocks
        .map(s => `<option value="${s.symbol}">${s.symbol} - ${s.company}</option>`).join("");

    const sectors = [...new Set(stocks.map(s => s.sector))];
    sectorFilter.innerHTML = `<option value="all">All sectors</option>` +
        sectors.map(sec => `<option value="${sec}">${sec}</option>`).join("");
}

function addHolding() {
    const symbol = $("pf-symbol").value;
    const qty = Number($("pf-qty").value);
    const buyPrice = Number($("pf-price").value);
    const error = $("pf-error");

    if (!Number.isInteger(qty) || qty < 1) { error.textContent = "Quantity must be a whole number of 1 or more."; return; }
    if (!(buyPrice > 0)) { error.textContent = "Buy price must be greater than 0."; return; }
    error.textContent = "";

    const existing = portfolio.find(h => h.symbol === symbol);
    if (existing) {
        // Merge into one holding using a weighted average buy price
        const totalQty = existing.qty + qty;
        existing.buyPrice = (existing.qty * existing.buyPrice + qty * buyPrice) / totalQty;
        existing.qty = totalQty;
    } else {
        portfolio.push({ symbol, qty, buyPrice });
    }

    save("nepse_portfolio", portfolio);
    $("pf-qty").value = "";
    $("pf-price").value = "";
    renderPortfolio();
}

function removeHolding(symbol) {
    portfolio = portfolio.filter(h => h.symbol !== symbol);
    save("nepse_portfolio", portfolio);
    renderPortfolio();
}

function renderPortfolio() {
    const list = $("portfolio-list");
    let invested = 0, value = 0;

    if (portfolio.length === 0) {
        list.innerHTML = `<p class="empty">No holdings yet. Add your first one above.</p>`;
    } else {
        list.innerHTML = `
            <div class="portfolio-row row-head">
                <span>Symbol</span><span>Qty</span><span>Avg buy</span><span>LTP</span><span>P/L</span><span></span>
            </div>`;
    }

    portfolio.forEach(h => {
        const stock = stocks.find(s => s.symbol === h.symbol);
        if (!stock) return;
        const cost = h.qty * h.buyPrice;
        const current = h.qty * stock.price;
        const pl = current - cost;
        invested += cost;
        value += current;

        const row = document.createElement("div");
        row.className = "portfolio-row";
        row.innerHTML = `
            <strong>${h.symbol}</strong>
            <span>${h.qty}</span>
            <span>${money(h.buyPrice)}</span>
            <span>${money(stock.price)}</span>
            <span class="${moveClass(pl)}">${money(pl)} (${pct((pl / cost) * 100)})</span>
            <button class="btn danger">Remove</button>
        `;
        row.querySelector("button").addEventListener("click", () => removeHolding(h.symbol));
        list.appendChild(row);
    });

    const totalPL = value - invested;
    $("pf-invested").textContent = money(invested);
    $("pf-value").textContent = money(value);
    $("pf-pl").textContent = money(totalPL);
    $("pf-pl").className = moveClass(totalPL);
}

// ===== SECTORS =====
function sectorSummary() {
    const groups = {};
    stocks.forEach(s => (groups[s.sector] ||= []).push(s));
    return Object.entries(groups).map(([sector, items]) => ({
        sector,
        count: items.length,
        avg: items.reduce((sum, s) => sum + s.change, 0) / items.length
    })).sort((a, b) => b.avg - a.avg);
}

function renderSectors() {
    const data = sectorSummary();

    drawChart("sector-chart", {
        type: "bar",
        data: {
            labels: data.map(d => d.sector),
            datasets: [{
                data: data.map(d => +d.avg.toFixed(2)),
                backgroundColor: data.map(d => (d.avg >= 0 ? "#22C55E" : "#EF4444")),
                borderRadius: 6
            }]
        },
        options: { plugins: { legend: { display: false } } }
    });

    $("sector-list").innerHTML =
        `<div class="sector-row row-head"><span>Sector</span><span>Stocks</span><span>Avg change</span></div>` +
        data.map(d => `
            <div class="sector-row">
                <strong>${d.sector}</strong>
                <span>${d.count}</span>
                <span class="${moveClass(d.avg)}">${pct(d.avg)}</span>
            </div>`).join("");
}

// ===== EVENTS + START =====
searchInput.addEventListener("input", updateStockDisplay);
sortSelect.addEventListener("change", updateStockDisplay);
sectorFilter.addEventListener("change", updateStockDisplay);
$("pf-add").addEventListener("click", addHolding);

loadStocks().then(() => {
    populateSelects();
    showView("dashboard");
});