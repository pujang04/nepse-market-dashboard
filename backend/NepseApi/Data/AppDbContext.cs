using Microsoft.EntityFrameworkCore;
using NepseApi.Models;

namespace NepseApi.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<Stock> Stocks => Set<Stock>();
    public DbSet<User> Users => Set<User>();
    public DbSet<WatchlistItem> WatchlistItems => Set<WatchlistItem>();
    public DbSet<Holding> Holdings => Set<Holding>();

    protected override void OnModelCreating(ModelBuilder mb)
    {
        mb.Entity<Stock>().Property(s => s.Price).HasPrecision(12, 2);
        mb.Entity<Stock>().Property(s => s.Change).HasPrecision(6, 2);
        mb.Entity<Stock>().HasIndex(s => s.Symbol).IsUnique();
        mb.Entity<User>().HasIndex(u => u.Email).IsUnique();
                mb.Entity<WatchlistItem>().HasIndex(w => new { w.UserId, w.Symbol }).IsUnique();
        mb.Entity<WatchlistItem>().HasOne<User>().WithMany().HasForeignKey(w => w.UserId).OnDelete(DeleteBehavior.Cascade);
        mb.Entity<Holding>().Property(h => h.BuyPrice).HasPrecision(12, 2);
        mb.Entity<Holding>().HasIndex(h => new { h.UserId, h.Symbol }).IsUnique();
        mb.Entity<Holding>().HasOne<User>().WithMany().HasForeignKey(h => h.UserId).OnDelete(DeleteBehavior.Cascade);

        // Demo data, not live NEPSE prices
        mb.Entity<Stock>().HasData(
            new Stock { Id = 1,  Symbol = "NABIL", Company = "Nabil Bank",              Sector = "Banking",       Price = 520.50m,  Change = 2.45m },
            new Stock { Id = 2,  Symbol = "NICA",  Company = "NIC Asia Bank",           Sector = "Banking",       Price = 410.00m,  Change = -1.20m },
            new Stock { Id = 3,  Symbol = "SCB",   Company = "Standard Chartered Bank", Sector = "Banking",       Price = 650.00m,  Change = 0.85m },
            new Stock { Id = 4,  Symbol = "GBIME", Company = "Global IME Bank",         Sector = "Banking",       Price = 245.00m,  Change = 1.10m },
            new Stock { Id = 5,  Symbol = "NLIC",  Company = "Nepal Life Insurance",    Sector = "Insurance",     Price = 690.00m,  Change = -0.40m },
            new Stock { Id = 6,  Symbol = "LICN",  Company = "Life Insurance Corp",     Sector = "Insurance",     Price = 720.00m,  Change = 1.75m },
            new Stock { Id = 7,  Symbol = "NHPC",  Company = "Nepal Hydro Power",       Sector = "Hydropower",    Price = 310.00m,  Change = 3.10m },
            new Stock { Id = 8,  Symbol = "CHCL",  Company = "Chilime Hydropower",      Sector = "Hydropower",    Price = 505.00m,  Change = -2.05m },
            new Stock { Id = 9,  Symbol = "UPPER", Company = "Upper Tamakoshi",         Sector = "Hydropower",    Price = 395.00m,  Change = 0.30m },
            new Stock { Id = 10, Symbol = "SHIVM", Company = "Shivam Cements",          Sector = "Manufacturing", Price = 480.00m,  Change = -0.65m },
            new Stock { Id = 11, Symbol = "HDL",   Company = "Himalayan Distillery",    Sector = "Manufacturing", Price = 1850.00m, Change = 1.40m },
            new Stock { Id = 12, Symbol = "NTC",   Company = "Nepal Telecom",           Sector = "Telecom",       Price = 880.00m,  Change = 0.55m }
        );
    }
}