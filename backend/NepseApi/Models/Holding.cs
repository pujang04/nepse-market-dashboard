namespace NepseApi.Models;

public class Holding
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public string Symbol { get; set; } = "";
    public int Quantity { get; set; }
    public decimal BuyPrice { get; set; }
}
