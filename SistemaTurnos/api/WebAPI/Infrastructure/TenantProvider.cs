using Domain.Interfaces;
using Microsoft.AspNetCore.Http;

namespace WebAPI.Infrastructure;

public class HttpTenantProvider(IHttpContextAccessor httpContextAccessor) : ITenantProvider
{
    public int? GetTenantId()
    {
        var context = httpContextAccessor.HttpContext;
        if (context == null) return null;

        // Intentar obtener de Header: X-Comercio-Id
        if (context.Request.Headers.TryGetValue("X-Comercio-Id", out var tenantIdStr))
        {
            if (int.TryParse(tenantIdStr, out var id)) return id;
        }

        // Fallback: Query string (útil para links o debugeo rápido)
        if (context.Request.Query.TryGetValue("comercioId", out var qIdStr))
        {
            if (int.TryParse(qIdStr, out var id)) return id;
        }

        return null; // El middleware o los repositorios deben manejar el caso de error
    }
}
