namespace WebAPI.Repositories;

using Dapper;
using Domain.Entities;
using System.Data;
using Domain.Interfaces;

public class ProfesionalRepository(IDbConnection connection, ITenantProvider tenantProvider)
{
    private int TenantId => tenantProvider.GetTenantId() ?? throw new UnauthorizedAccessException("Comercio no especificado");

    public async Task<IEnumerable<Profesional>> GetAllAsync()
    {
        return await connection.QueryAsync<Profesional>(
            "SELECT id, nombre, especialidad, activo FROM profesionales WHERE comercio_id = @TenantId", 
            new { TenantId });
    }

    public async Task<IEnumerable<Profesional>> GetByServicioIdAsync(int servicioId)
    {
        const string sql = @"
            SELECT p.* FROM profesionales p
            JOIN profesional_servicios ps ON p.id = ps.profesional_id
            WHERE ps.servicio_id = @ServicioId AND p.activo = TRUE AND p.comercio_id = @TenantId";
        return await connection.QueryAsync<Profesional>(sql, new { ServicioId = servicioId, TenantId });
    }

    public async Task<int> CrearProfesionalAsync(Profesional p)
    {
        const string sql = @"
            INSERT INTO profesionales (nombre, especialidad, activo, comercio_id)
            VALUES (@Nombre, @Especialidad, @Activo, @TenantId)
            RETURNING id;";
        return await connection.ExecuteScalarAsync<int>(sql, new { p.Nombre, p.Especialidad, p.Activo, TenantId });
    }

    public async Task UpdateAsync(Profesional p)
    {
        const string sql = @"
            UPDATE profesionales 
            SET nombre = @Nombre, especialidad = @Especialidad, activo = @Activo
            WHERE id = @Id AND comercio_id = @TenantId";
        await connection.ExecuteAsync(sql, new { p.Nombre, p.Especialidad, p.Activo, p.Id, TenantId });
    }

    public async Task AsignarServiciosAsync(int profesionalId, IEnumerable<int> servicioIds)
    {
        // Solo puede asignar si el profesional pertenece al comercio
        var owner = await connection.ExecuteScalarAsync<int>(
            "SELECT 1 FROM profesionales WHERE id = @Pid AND comercio_id = @TenantId", 
            new { Pid = profesionalId, TenantId });
            
        if (owner == 0) throw new UnauthorizedAccessException();

        await connection.ExecuteAsync("DELETE FROM profesional_servicios WHERE profesional_id = @Id", new { Id = profesionalId });
        foreach (var sid in servicioIds)
        {
            await connection.ExecuteAsync("INSERT INTO profesional_servicios (profesional_id, servicio_id) VALUES (@Pid, @Sid)", new { Pid = profesionalId, Sid = sid });
        }
    }

    public async Task EliminarProfesionalAsync(int id)
    {
        await connection.ExecuteAsync("DELETE FROM profesionales WHERE id = @Id AND comercio_id = @TenantId", new { Id = id, TenantId });
    }
}
