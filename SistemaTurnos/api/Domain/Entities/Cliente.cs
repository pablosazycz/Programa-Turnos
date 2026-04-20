namespace Domain.Entities;

public class Cliente(int id, string nombre, string telefono, string email)
{
    public int Id { get; set; } = id;
    public string Nombre { get; set; } = nombre;
    public string Telefono { get; set; } = telefono;
    public string Email { get; set; } = email;
}
