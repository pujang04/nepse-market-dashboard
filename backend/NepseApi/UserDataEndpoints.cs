using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using NepseApi.Data;
using NepseApi.Models;

public record HoldingRequest(string Symbol, int Quantity, decimal BuyPrice);

public static class UserDataEndpoints
{
    static int UserId(ClaimsPrincipal user) =>
        int.Parse(user.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? user.FindFirst("sub")!.Value);

    public static void MapUserData(this WebApplication app)
    {
        var watchlist = app.MapGroup("/api/watchlist").RequireAuthorization();
        var portfolio = app.MapGroup("/api/portfolio").RequireAuthorization();

        // ---------- Watchlist ----------
        watchlist.MapGet("", async (ClaimsPrincipal user, AppDbContext db) =>
        {
            var uid = UserId(user);
            return await db.WatchlistItems.Where(w => w.UserId == uid).Select(w => w.Symbol).ToListAsync();
        });

        watchlist.MapPut("{symbol}", async (string symbol, ClaimsPrincipal user, AppDbContext db) =>
        {
            var uid = UserId(user);
            symbol = symbol.ToUpperInvariant();
            if (!await db.Stocks.AnyAsync(s => s.Symbol == symbol))
                return Results.NotFound(new { error = "Unknown stock symbol." });

            if (!await db.WatchlistItems.AnyAsync(w => w.UserId == uid && w.Symbol == symbol))
            {
                db.WatchlistItems.Add(new WatchlistItem { UserId = uid, Symbol = symbol });
                await db.SaveChangesAsync();
            }
            return Results.NoContent();
        });

        watchlist.MapDelete("{symbol}", async (string symbol, ClaimsPrincipal user, AppDbContext db) =>
        {
            var uid = UserId(user);
            symbol = symbol.ToUpperInvariant();
            await db.WatchlistItems.Where(w => w.UserId == uid && w.Symbol == symbol).ExecuteDeleteAsync();
            return Results.NoContent();
        });

        // ---------- Portfolio ----------
        portfolio.MapGet("", async (ClaimsPrincipal user, AppDbContext db) =>
        {
            var uid = UserId(user);
            return await db.Holdings.Where(h => h.UserId == uid).OrderBy(h => h.Id)
                .Select(h => new { h.Symbol, h.Quantity, h.BuyPrice }).ToListAsync();
        });

        portfolio.MapPost("", async (HoldingRequest request, ClaimsPrincipal user, AppDbContext db) =>
        {
            var uid = UserId(user);
            var symbol = (request.Symbol ?? "").Trim().ToUpperInvariant();

            if (request.Quantity < 1)
                return Results.BadRequest(new { error = "Quantity must be a whole number of 1 or more." });
            if (request.BuyPrice <= 0)
                return Results.BadRequest(new { error = "Buy price must be greater than 0." });
            if (!await db.Stocks.AnyAsync(s => s.Symbol == symbol))
                return Results.NotFound(new { error = "Unknown stock symbol." });

            var holding = await db.Holdings.FirstOrDefaultAsync(h => h.UserId == uid && h.Symbol == symbol);
            if (holding is null)
            {
                holding = new Holding { UserId = uid, Symbol = symbol, Quantity = request.Quantity, BuyPrice = request.BuyPrice };
                db.Holdings.Add(holding);
            }
            else
            {
                // Merge into one holding using a weighted-average buy price
                var total = holding.Quantity + request.Quantity;
                holding.BuyPrice = Math.Round((holding.Quantity * holding.BuyPrice + request.Quantity * request.BuyPrice) / total, 2);
                holding.Quantity = total;
            }

            await db.SaveChangesAsync();
            return Results.Ok(new { holding.Symbol, holding.Quantity, holding.BuyPrice });
        });

        portfolio.MapDelete("{symbol}", async (string symbol, ClaimsPrincipal user, AppDbContext db) =>
        {
            var uid = UserId(user);
            symbol = symbol.ToUpperInvariant();
            await db.Holdings.Where(h => h.UserId == uid && h.Symbol == symbol).ExecuteDeleteAsync();
            return Results.NoContent();
        });
    }
}
