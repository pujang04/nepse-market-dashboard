using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace NepseApi.Migrations;

/// <inheritdoc />
public partial class _20261219055036_InitialCreate : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "Stocks",
            columns: table => new
            {
                Id = table.Column<int>(type: "integer", nullable: false)
                    .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                Symbol = table.Column<string>(type: "text", nullable: false),
                Company = table.Column<string>(type: "text", nullable: false),
                Sector = table.Column<string>(type: "text", nullable: false),
                Price = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: false),
                Change = table.Column<decimal>(type: "numeric(6,2)", precision: 6, scale: 2, nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Stocks", x => x.Id);
            });

        migrationBuilder.InsertData(
            table: "Stocks",
            columns: new[] { "Id", "Change", "Company", "Price", "Sector", "Symbol" },
            values: new object[,]
            {
                { 1, 2.45m, "Nabil Bank", 520.50m, "Banking", "NABIL" },
                { 2, -1.20m, "NIC Asia Bank", 410.00m, "Banking", "NICA" },
                { 3, 0.85m, "Standard Chartered Bank", 650.00m, "Banking", "SCB" },
                { 4, 1.10m, "Global IME Bank", 245.00m, "Banking", "GBIME" },
                { 5, -0.40m, "Nepal Life Insurance", 690.00m, "Insurance", "NLIC" },
                { 6, 1.75m, "Life Insurance Corp", 720.00m, "Insurance", "LICN" },
                { 7, 3.10m, "Nepal Hydro Power", 310.00m, "Hydropower", "NHPC" },
                { 8, -2.05m, "Chilime Hydropower", 505.00m, "Hydropower", "CHCL" },
                { 9, 0.30m, "Upper Tamakoshi", 395.00m, "Hydropower", "UPPER" },
                { 10, -0.65m, "Shivam Cements", 480.00m, "Manufacturing", "SHIVM" },
                { 11, 1.40m, "Himalayan Distillery", 1850.00m, "Manufacturing", "HDL" },
                { 12, 0.55m, "Nepal Telecom", 880.00m, "Telecom", "NTC" }
            });

        migrationBuilder.CreateIndex(
            name: "IX_Stocks_Symbol",
            table: "Stocks",
            column: "Symbol",
            unique: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "Stocks");
    }
}
