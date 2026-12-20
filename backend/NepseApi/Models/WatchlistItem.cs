namespace NepseApi.Models;

public class WatchlistItem
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public string Symbol { get; set; } = "";
}
