
const stocks = [
    {
        symbol: "NABIL",
        company: "Nabil Bank",
        price: 520.50,
        change: 2.45
    },
    {
        symbol: "NICA",
        company: "NIC Asia Bank",
        price: 410.00,
        change: -1.20
    },
    {
        symbol: "SCB",
        company: "Standard Chartered Bank",
        price: 650.00,
        change: 0.85
    },
    {
        symbol: "SHIVM",
        company: "Shivam Cements",
        price: 480.00,
        change: -0.65
    }
];

// Select HTML elements
const stockList = document.getElementById("stock-list");
const searchInput = document.getElementById("stock-search");
const sortSelect = document.getElementById("stock-sort");


// 1. Search stocks
function searchStocks(searchTerm) {
    const query = searchTerm.trim().toLowerCase();

    return stocks.filter(stock =>
        stock.symbol.toLowerCase().includes(query) ||
        stock.company.toLowerCase().includes(query)
    );
}


// 2. Sort stocks
function sortStocks(stockData, sortOption) {
    const sortedStocks = [...stockData];

    switch (sortOption) {
        case "price-high":
            return sortedStocks.sort((a, b) => b.price - a.price);

        case "price-low":
            return sortedStocks.sort((a, b) => a.price - b.price);

        case "change-high":
            return sortedStocks.sort((a, b) => b.change - a.change);

        case "change-low":
            return sortedStocks.sort((a, b) => a.change - b.change);

        default:
            return sortedStocks;
    }
}


// 3. Render stocks on the dashboard
function renderStocks(stockData) {
    stockList.innerHTML = "";

    stockData.forEach(stock => {
        const movementClass =
            stock.change >= 0 ? "positive" : "negative";

        const row = document.createElement("div");
        row.className = "stock-row";

        row.innerHTML = `
            <strong>${stock.symbol}</strong>
            <span>${stock.company}</span>
            <span>Rs. ${stock.price.toFixed(2)}</span>
            <span class="${movementClass}">
                ${stock.change > 0 ? "+" : ""}${stock.change}%
            </span>
        `;

        stockList.appendChild(row);
    });
}


// 4. Connect search, sorting and rendering
function updateStockDisplay() {
    const searchTerm = searchInput.value;
    const sortOption = sortSelect.value;

    const filteredStocks = searchStocks(searchTerm);

    const sortedStocks = sortStocks(
        filteredStocks,
        sortOption
    );

    renderStocks(sortedStocks);
}


// 5. Listen for user interactions
searchInput.addEventListener("input", updateStockDisplay);

sortSelect.addEventListener("change", updateStockDisplay);


// 6. Display stocks when the page loads
updateStockDisplay();
