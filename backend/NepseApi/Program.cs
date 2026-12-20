using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using NepseApi.Data;
using NepseApi.Models;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));

builder.Services.AddCors(options =>
    options.AddPolicy("Frontend", policy =>
        policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod()));

var jwtSettings = builder.Configuration.GetSection("Jwt");
var signingKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSettings["Key"]!));

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwtSettings["Issuer"],
            ValidAudience = jwtSettings["Audience"],
            IssuerSigningKey = signingKey
        };
    });

builder.Services.AddAuthorization();
builder.Services.AddScoped<IPasswordHasher<User>, PasswordHasher<User>>();

var app = builder.Build();

app.UseCors("Frontend");
app.UseAuthentication();
app.UseAuthorization();

string CreateToken(User user)
{
    var descriptor = new SecurityTokenDescriptor
    {
        Issuer = jwtSettings["Issuer"],
        Audience = jwtSettings["Audience"],
        Expires = DateTime.UtcNow.AddHours(8),
        Claims = new Dictionary<string, object>
        {
            ["sub"] = user.Id.ToString(),
            ["email"] = user.Email,
            ["name"] = user.Name
        },
        SigningCredentials = new SigningCredentials(signingKey, SecurityAlgorithms.HmacSha256)
    };
    return new JsonWebTokenHandler().CreateToken(descriptor);
}

// ---------- Stocks ----------
app.MapGet("/api/stocks", async (AppDbContext db) =>
    await db.Stocks.OrderBy(s => s.Id).ToListAsync());

app.MapGet("/api/stocks/{symbol}", async (string symbol, AppDbContext db) =>
    await db.Stocks.FirstOrDefaultAsync(s => s.Symbol == symbol.ToUpper())
        is Stock stock ? Results.Ok(stock) : Results.NotFound());

// ---------- Authentication ----------
app.MapPost("/api/auth/register", async (RegisterRequest request, AppDbContext db, IPasswordHasher<User> hasher) =>
{
    var name = request.Name?.Trim() ?? "";
    var email = request.Email?.Trim().ToLowerInvariant() ?? "";

    if (name.Length < 2) return Results.BadRequest(new { error = "Name must be at least 2 characters." });
    if (!email.Contains('@') || email.Length < 5) return Results.BadRequest(new { error = "Enter a valid email address." });
    if ((request.Password ?? "").Length < 8) return Results.BadRequest(new { error = "Password must be at least 8 characters." });

    if (await db.Users.AnyAsync(u => u.Email == email))
        return Results.Conflict(new { error = "An account with this email already exists." });

    var user = new User { Name = name, Email = email };
    user.PasswordHash = hasher.HashPassword(user, request.Password!);

    db.Users.Add(user);
    await db.SaveChangesAsync();

    return Results.Ok(new { token = CreateToken(user), user = new { user.Id, user.Name, user.Email } });
});

app.MapPost("/api/auth/login", async (LoginRequest request, AppDbContext db, IPasswordHasher<User> hasher) =>
{
    var email = request.Email?.Trim().ToLowerInvariant() ?? "";
    var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email);

    if (user is null || hasher.VerifyHashedPassword(user, user.PasswordHash, request.Password ?? "") == PasswordVerificationResult.Failed)
        return Results.Json(new { error = "Invalid email or password." }, statusCode: 401);

    return Results.Ok(new { token = CreateToken(user), user = new { user.Id, user.Name, user.Email } });
});

app.MapGet("/api/auth/me", (ClaimsPrincipal principal) => Results.Ok(new
{
    id = principal.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? principal.FindFirst("sub")?.Value,
    name = principal.FindFirst(ClaimTypes.Name)?.Value ?? principal.FindFirst("name")?.Value,
    email = principal.FindFirst(ClaimTypes.Email)?.Value ?? principal.FindFirst("email")?.Value
})).RequireAuthorization();

app.MapUserData();
app.Run();

record RegisterRequest(string Name, string Email, string Password);
record LoginRequest(string Email, string Password);