namespace Domain.Entities;

public class Profesional(int id, string nombre, string especialidad, bool activo)
{
    public Profesional() : this(0, "", "", true) { }
    public int Id { get; set; } = id;
    public string Nombre { get; set; } = nombre;
    public string Especialidad { get; set; } = especialidad;
    public bool Activo { get; set; } = activo;
}

