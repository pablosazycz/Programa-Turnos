namespace WebAPI.Repositories;

using Dapper;
using System.Data;
using Domain.Interfaces;

public class ConfigRepository(IDbConnection connection, ITenantProvider tenantProvider)
{
    private int TenantId => tenantProvider.GetTenantId() ?? throw new UnauthorizedAccessException("Comercio no especificado");

    public async Task<string?> GetValueAsync(string clave)
    {
        return await connection.QuerySingleOrDefaultAsync<string>(
            "SELECT valor FROM configuracion WHERE clave = @Clave AND comercio_id = @TenantId", 
            new { Clave = clave, TenantId });
    }

    public async Task UpdateValueAsync(string clave, string valor)
    {
        const string sql = @"
            INSERT INTO configuracion (comercio_id, clave, valor) 
            VALUES (@TenantId, @Clave, @Valor)
            ON CONFLICT (comercio_id, clave) DO UPDATE SET valor = EXCLUDED.valor";
        await connection.ExecuteAsync(sql, new { Clave = clave, Valor = valor, TenantId });
    }

    public async Task<IEnumerable<dynamic>> GetAllConfigsAsync()
    {
        return await connection.QueryAsync<dynamic>(
            "SELECT clave, valor FROM configuracion WHERE comercio_id = @TenantId", 
            new { TenantId });
    }
}
