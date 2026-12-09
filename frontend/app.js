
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

const stockList = document.getElementById("stock-list");

stocks.forEach(stock => {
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
