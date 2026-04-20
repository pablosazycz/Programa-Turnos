namespace WebAPI.Repositories;

using Dapper;
using Domain.Entities;
using System.Data;
using Domain.Interfaces; // Updated to use Domain.Interfaces

public class TurnoRepository(IDbConnection connection, ITenantProvider tenantProvider)
{
    private int TenantId => tenantProvider.GetTenantId() ?? throw new UnauthorizedAccessException("Comercio no especificado");

    public async Task<IEnumerable<Turno>> GetTurnosByDiaAsync(DateTimeOffset dia)
    {
        var start = dia.Date;
        var end = start.AddDays(1);
        
        const string sql = @"
            SELECT id AS Id, cliente_id AS ClienteId, servicio_id AS ServicioId, 
                   profesional_id AS ProfesionalId, fechahora AS FechaHora, estado AS Estado
            FROM turnos 
            WHERE fechahora >= @Start AND fechahora < @End AND comercio_id = @TenantId";

        var p = new { Start = DateTime.SpecifyKind(start, DateTimeKind.Utc), End = DateTime.SpecifyKind(end, DateTimeKind.Utc), TenantId };
        return await connection.QueryAsync<Turno>(sql, p);
    }

    public async Task<int> CrearTurnoAsync(Turno turno)
    {
        const string sql = @"
            INSERT INTO turnos (comercio_id, cliente_id, servicio_id, profesional_id, fechahora, estado)
            VALUES (@TenantId, @ClienteId, @ServicioId, @ProfesionalId, @FechaHora, @Estado)
            RETURNING id;";

        var p = new { 
            TenantId,
            turno.ClienteId, 
            turno.ServicioId, 
            turno.ProfesionalId, 
            FechaHora = turno.FechaHora.ToUniversalTime(), 
            turno.Estado 
        };
        return await connection.ExecuteScalarAsync<int>(sql, p);
    }

    public async Task<IEnumerable<dynamic>> GetAllTurnosDetalladosAsync()
    {
        const string sql = @"
            SELECT t.id as Id, t.fechahora as FechaHora, t.estado as Estado,
                   c.nombre as ClienteNombre, c.telefono as ClienteTelefono,
                   s.nombre as ServicioNombre, p.nombre as ProfesionalNombre
            FROM turnos t
            JOIN clientes c ON t.cliente_id = c.id
            JOIN servicios s ON t.servicio_id = s.id
            LEFT JOIN profesionales p ON t.profesional_id = p.id
            WHERE t.comercio_id = @TenantId
            ORDER BY t.fechahora DESC";
            
        return await connection.QueryAsync<dynamic>(sql, new { TenantId });
    }

    public async Task<int> EliminarTurnoAsync(int id)
    {
        return await connection.ExecuteAsync("DELETE FROM turnos WHERE id = @Id AND comercio_id = @TenantId", new { Id = id, TenantId });
    }
}
