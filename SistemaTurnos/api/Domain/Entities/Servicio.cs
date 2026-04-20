namespace Domain.Entities;

public class Servicio(int id, string nombre, int duracionMinutos, decimal precio)
{
    public Servicio() : this(0, "", 0, 0) { }
    public int Id { get; set; } = id;
    public string Nombre { get; set; } = nombre;
    public int DuracionMinutos { get; set; } = duracionMinutos;
    public decimal Precio { get; set; } = precio;
}

