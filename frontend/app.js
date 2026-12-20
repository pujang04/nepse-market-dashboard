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
let watchlist = [];   // symbols, loaded from the API after sign-in
let portfolio = [];   // [{symbol, qty, buyPrice}], loaded from the API after sign-in
let authToken = load("nepse_token", null);
let currentUser = load("nepse_user", null);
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
        <p>Price chart: candlestick, 60 trading days (simulated)</p>
        <div class="chart-box" id="stock-candles" style="height:340px"></div>
        <p>Market status: Demo data (price history is simulated)</p>
    `;

    drawCandles($("stock-candles"), stock);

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
async function toggleWatchlist(symbol) {
    if (!authToken) { openAuth("Sign in to use your watchlist."); return; }

    const adding = !watchlist.includes(symbol);
    try {
        await api(`/watchlist/${symbol}`, { method: adding ? "PUT" : "DELETE" });
    } catch (error) {
        console.error(error);
        return;
    }
    watchlist = adding ? [...watchlist, symbol] : watchlist.filter(s => s !== symbol);

    updateStockDisplay();
    renderWatchlist();
    renderDashboard(false);
    if (selectedSymbol === symbol) showStockDetails(symbol);
}

function renderWatchlist() {
    const watched = stocks.filter(s => watchlist.includes(s.symbol));
    const message = authToken
        ? "Your watchlist is empty. Click the ☆ next to a stock to add it."
        : "Sign in to see and manage your watchlist.";
    renderStocks(watched, $("watchlist-list"), message);
}

// ===== AUTHENTICATION =====
let authMode = "login";

async function api(path, options = {}) {
    const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;

    const response = await fetch(`${API_URL}${path}`, { ...options, headers });

    if (response.status === 401 && authToken && !path.startsWith("/auth/")) {
        logout();
        openAuth("Your session expired. Please sign in again.");
        throw new Error("Session expired");
    }

    const text = await response.text();
    const data = text ? JSON.parse(text) : null;
    if (!response.ok) throw new Error((data && data.error) || `Request failed (${response.status})`);
    return data;
}

function updateAuthUI() {
    $("user-name").textContent = currentUser ? currentUser.name : "";
    $("auth-btn").textContent = currentUser ? "Sign out" : "Sign in";
}

function setSession(token, user) {
    authToken = token;
    currentUser = user;
    save("nepse_token", token);
    save("nepse_user", user);
    updateAuthUI();
}

function logout() {
    authToken = null;
    currentUser = null;
    watchlist = [];
    portfolio = [];
    save("nepse_token", null);
    save("nepse_user", null);
    updateAuthUI();
    refreshAfterAuthChange();
}

function refreshAfterAuthChange() {
    updateStockDisplay();
    renderWatchlist();
    renderPortfolio();
    renderDashboard(false);
    if (selectedSymbol) showStockDetails(selectedSymbol);
}

async function loadUserData() {
    if (!authToken) return;
    try {
        const [watch, holdings] = await Promise.all([api("/watchlist"), api("/portfolio")]);
        watchlist = watch;
        portfolio = holdings.map(h => ({ symbol: h.symbol, qty: h.quantity, buyPrice: h.buyPrice }));
        refreshAfterAuthChange();
    } catch (error) {
        console.error(error);
    }
}

function setAuthMode(mode) {
    authMode = mode;
    const register = mode === "register";
    $("auth-title").textContent = register ? "Create account" : "Sign in";
    $("auth-name-row").hidden = !register;
    $("auth-submit").textContent = register ? "Create account" : "Sign in";
    $("auth-switch").textContent = register ? "Already have an account? Sign in" : "New here? Create an account";
    $("auth-password").autocomplete = register ? "new-password" : "current-password";
}

function openAuth(message = "", mode = "login") {
    setAuthMode(mode);
    $("auth-error").textContent = message;
    $("auth-modal").hidden = false;
    $("auth-email").focus();
}

function closeAuth() {
    $("auth-modal").hidden = true;
    $("auth-form").reset();
    $("auth-error").textContent = "";
}

async function submitAuth(event) {
    event.preventDefault();
    const email = $("auth-email").value.trim();
    const password = $("auth-password").value;
    const name = $("auth-name").value.trim();
    const button = $("auth-submit");

    button.disabled = true;
    $("auth-error").textContent = "";
    try {
        const body = authMode === "register" ? { name, email, password } : { email, password };
        const result = await api(`/auth/${authMode}`, { method: "POST", body: JSON.stringify(body) });
        setSession(result.token, result.user);
        closeAuth();
        await loadUserData();
    } catch (error) {
        $("auth-error").textContent = error.message === "Failed to fetch"
            ? "Cannot reach the server. Is the API running?"
            : error.message;
    } finally {
        button.disabled = false;
    }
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
        drawCandles($("index-candles"), { symbol: "NEPSE-INDEX", price: INDEX.value });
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

async function addHolding() {
    const symbol = $("pf-symbol").value;
    const qty = Number($("pf-qty").value);
    const buyPrice = Number($("pf-price").value);
    const error = $("pf-error");

    if (!Number.isInteger(qty) || qty < 1) { error.textContent = "Quantity must be a whole number of 1 or more."; return; }
    if (!(buyPrice > 0)) { error.textContent = "Buy price must be greater than 0."; return; }
    if (!authToken) { openAuth("Sign in to manage your portfolio."); return; }
    error.textContent = "";

    try {
        // The API merges repeated buys into one holding with a weighted-average price
        const saved = await api("/portfolio", { method: "POST", body: JSON.stringify({ symbol, quantity: qty, buyPrice }) });
        const entry = { symbol: saved.symbol, qty: saved.quantity, buyPrice: saved.buyPrice };
        const index = portfolio.findIndex(h => h.symbol === saved.symbol);
        if (index >= 0) portfolio[index] = entry; else portfolio.push(entry);
    } catch (err) {
        error.textContent = err.message;
        return;
    }

    $("pf-qty").value = "";
    $("pf-price").value = "";
    renderPortfolio();
}

async function removeHolding(symbol) {
    try {
        await api(`/portfolio/${symbol}`, { method: "DELETE" });
    } catch (err) {
        console.error(err);
        return;
    }
    portfolio = portfolio.filter(h => h.symbol !== symbol);
    renderPortfolio();
}

function renderPortfolio() {
    const list = $("portfolio-list");
    let invested = 0, value = 0;

    if (portfolio.length === 0) {
        list.innerHTML = `<p class="empty">${authToken ? "No holdings yet. Add your first one above." : "Sign in to view and manage your portfolio."}</p>`;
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

// ===== CANDLESTICK CHARTS (TradingView Lightweight Charts) =====
// OHLC and volume are simulated from the demo prices until a real data source is connected.
const CANDLE_DAYS = 60;
let candleCharts = [];

const cssVar = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

function seededRandom(text) {
    let s = [...text].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483646, 11) + 1;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// NEPSE trades Sunday to Thursday, so skip Friday (5) and Saturday (6)
function tradingDates(count) {
    const dates = [], d = new Date();
    d.setUTCHours(0, 0, 0, 0);
    while (dates.length < count) {
        const day = d.getUTCDay();
        if (day !== 5 && day !== 6) dates.unshift(d.toISOString().slice(0, 10));
        d.setUTCDate(d.getUTCDate() - 1);
    }
    return dates;
}

function buildCandleData(item) {
    const closes = makeHistory(item.price, item.symbol + "-candles", CANDLE_DAYS, 0.018);
    const dates = tradingDates(CANDLE_DAYS);
    const rnd = seededRandom(item.symbol);
    const candles = closes.map((close, i) => {
        const open = i ? closes[i - 1] : close * (1 + (rnd() - 0.5) * 0.01);
        return {
            time: dates[i],
            open: +open.toFixed(2),
            high: +(Math.max(open, close) * (1 + rnd() * 0.012)).toFixed(2),
            low: +(Math.min(open, close) * (1 - rnd() * 0.012)).toFixed(2),
            close
        };
    });
    const volumes = candles.map(() => Math.round(20000 + rnd() * 80000));
    return { candles, volumes };
}

const candleVolumeData = (candles, volumes) => candles.map((c, i) => ({
    time: c.time,
    value: volumes[i],
    color: (c.close >= c.open ? cssVar("--positive") : cssVar("--negative")) + "66"
}));

const candleChartOptions = () => ({
    autoSize: true,
    layout: {
        background: { type: LightweightCharts.ColorType.Solid, color: "transparent" },
        textColor: cssVar("--text-secondary"),
        fontFamily: "Inter, system-ui, sans-serif"
    },
    grid: { vertLines: { color: cssVar("--border") }, horzLines: { color: cssVar("--border") } },
    rightPriceScale: { borderColor: cssVar("--border") },
    timeScale: { borderColor: cssVar("--border") }
});

const candleSeriesOptions = () => ({
    upColor: cssVar("--positive"), downColor: cssVar("--negative"),
    wickUpColor: cssVar("--positive"), wickDownColor: cssVar("--negative"),
    borderVisible: false
});

// Draws a candlestick chart for { symbol, price } inside the given element
function drawCandles(container, item) {
    if (!container || typeof LightweightCharts === "undefined") return;

    // Remove the previous chart in this container, and any whose container left the page
    candleCharts = candleCharts.filter(entry => {
        if (entry.element === container || !document.body.contains(entry.element)) {
            try { entry.chart.remove(); } catch { /* already removed */ }
            return false;
        }
        return true;
    });
    container.innerHTML = "";

    const chart = LightweightCharts.createChart(container, candleChartOptions());
    const candleSeries = chart.addCandlestickSeries(candleSeriesOptions());
    const volumeSeries = chart.addHistogramSeries({ priceFormat: { type: "volume" }, priceScaleId: "" });
    volumeSeries.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });

    const { candles, volumes } = buildCandleData(item);
    candleSeries.setData(candles);
    volumeSeries.setData(candleVolumeData(candles, volumes));
    chart.timeScale().fitContent();

    candleCharts.push({ element: container, chart, candleSeries, volumeSeries, candles, volumes });
}

// Keep every candlestick chart in sync with the dark/light theme toggle
new MutationObserver(() => {
    candleCharts.forEach(entry => {
        entry.chart.applyOptions(candleChartOptions());
        entry.candleSeries.applyOptions(candleSeriesOptions());
        entry.volumeSeries.setData(candleVolumeData(entry.candles, entry.volumes));
    });
}).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });


// ===== EVENTS + START =====
searchInput.addEventListener("input", updateStockDisplay);
sortSelect.addEventListener("change", updateStockDisplay);
sectorFilter.addEventListener("change", updateStockDisplay);
$("pf-add").addEventListener("click", addHolding);

$("auth-btn").addEventListener("click", () => (currentUser ? logout() : openAuth()));
$("auth-switch").addEventListener("click", () => setAuthMode(authMode === "login" ? "register" : "login"));
$("auth-close").addEventListener("click", closeAuth);
$("auth-modal").addEventListener("click", event => { if (event.target.id === "auth-modal") closeAuth(); });
$("auth-form").addEventListener("submit", submitAuth);
document.addEventListener("keydown", event => { if (event.key === "Escape") closeAuth(); });

loadStocks().then(async () => {
    populateSelects();
    updateAuthUI();
    showView("dashboard");
    await loadUserData();
});