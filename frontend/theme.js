// Theme toggle. Loaded after app.js and relies on its globals (showView, charts helpers).
(function () {
    const KEY = "nepse_theme";
    const root = document.documentElement;
    const button = document.getElementById("theme-toggle");

    function setChartColors(theme) {
        if (typeof Chart === "undefined") return;
        Chart.defaults.color = theme === "light" ? "#64748B" : "#94A3B8";
        Chart.defaults.borderColor = theme === "light" ? "#E2E8F0" : "#263449";
    }

    function redrawCharts() {
        const active = document.querySelector(".sidebar nav a.active");
        if (active && typeof showView === "function") showView(active.dataset.view);

        // Redraw the stock detail chart in place, without scrolling the page
        if (typeof selectedSymbol !== "undefined" && selectedSymbol && document.getElementById("stock-chart")) {
            const stock = stocks.find(s => s.symbol === selectedSymbol);
            if (stock) lineChart("stock-chart", historyLabels(), makeHistory(stock.price, stock.symbol), stock.change >= 0);
        }
    }

    function applyTheme(theme, persist) {
        root.setAttribute("data-theme", theme);
        button.setAttribute("aria-label", theme === "light" ? "Switch to dark theme" : "Switch to light theme");
        setChartColors(theme);
        if (persist) {
            try { localStorage.setItem(KEY, theme); } catch { /* storage unavailable */ }
            redrawCharts();
        }
    }

    applyTheme(root.getAttribute("data-theme") === "light" ? "light" : "dark", false);

    button.addEventListener("click", () => {
        applyTheme(root.getAttribute("data-theme") === "light" ? "dark" : "light", true);
    });
})();