namespace Domain.Entities;

public class Turno(int id, int clienteId, int servicioId, int? profesionalId, DateTimeOffset fechaHora, string estado)
{
    public Turno() : this(0, 0, 0, null, DateTimeOffset.Now, "") { }
    public int Id { get; set; } = id;
    public int ClienteId { get; set; } = clienteId;
    public int ServicioId { get; set; } = servicioId;
    public int? ProfesionalId { get; set; } = profesionalId;
    public DateTimeOffset FechaHora { get; set; } = fechaHora;
    public string Estado { get; set; } = estado;
}

