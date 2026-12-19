using Microsoft.EntityFrameworkCore;
using NepseApi.Data;
using NepseApi.Models;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));

builder.Services.AddCors(options =>
    options.AddPolicy("Frontend", policy =>
        policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod()));

var app = builder.Build();

app.UseCors("Frontend");

app.MapGet("/api/stocks", async (AppDbContext db) =>
    await db.Stocks.OrderBy(s => s.Id).ToListAsync());

app.MapGet("/api/stocks/{symbol}", async (string symbol, AppDbContext db) =>
    await db.Stocks.FirstOrDefaultAsync(s => s.Symbol == symbol.ToUpper())
        is Stock stock ? Results.Ok(stock) : Results.NotFound());

app.Run();