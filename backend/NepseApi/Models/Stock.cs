namespace NepseApi.Models;

public class Stock
{
    public int Id { get; set; }
    public string Symbol { get; set; } = "";
    public string Company { get; set; } = "";
    public string Sector { get; set; } = "";
    public decimal Price { get; set; }
    public decimal Change { get; set; }
}