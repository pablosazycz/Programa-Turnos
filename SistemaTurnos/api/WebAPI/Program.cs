using Dapper;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Text;
using Npgsql;
using System.Data;
using WebAPI.Infrastructure;
using WebAPI.Repositories;
using Domain.Entities;
using Domain.Logic;
using Domain.Interfaces;
using System.Text.Json;
using System.Security.Claims;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.RateLimiting;
using BC = BCrypt.Net.BCrypt;

var builder = WebApplication.CreateBuilder(args);

// Multi-Tenancy Infrastructure
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ITenantProvider, HttpTenantProvider>();
builder.Services.AddSingleton<CommerceCache>();

// CORS
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod();
    });
});

// JSON
builder.Services.ConfigureHttpJsonOptions(options => {
    options.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
});

// Rate Limiter
builder.Services.AddRateLimiter(options =>
{
    options.AddFixedWindowLimiter("TurnosLimiter", opt =>
    {
        opt.PermitLimit = 10;
        opt.Window = TimeSpan.FromSeconds(10);
        opt.QueueLimit = 0;
    });
});

// JWT
var jwtSecret = builder.Configuration["JwtSettings:Secret"] ?? "Super_Secret_Key_For_MVP_Local_Dev_123456789";
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSecret)),
            ValidateIssuer = false,
            ValidateAudience = false,
            ClockSkew = TimeSpan.Zero
        };
    });
builder.Services.AddAuthorization();

// Dapper
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? "Host=localhost;Database=TurnosDB;Username=postgres;Password=postgres";
builder.Services.AddScoped<IDbConnection>(sp => new NpgsqlConnection(connectionString));
builder.Services.AddScoped<DatabaseBootstrap>();
builder.Services.AddScoped<TurnoRepository>();
builder.Services.AddScoped<ConfigRepository>();
builder.Services.AddScoped<ProfesionalRepository>();
builder.Services.AddScoped<AgendaService>();

var app = builder.Build();

// Setup Database y Cache al startup
using (var scope = app.Services.CreateScope())
{
    var bootstrap = scope.ServiceProvider.GetRequiredService<DatabaseBootstrap>();
    var cache = scope.ServiceProvider.GetRequiredService<CommerceCache>();
    var db = scope.ServiceProvider.GetRequiredService<IDbConnection>();
    bootstrap.Setup();
    cache.Refresh(db);
}

// ─── MIDDLEWARE MULTI-TENANT ────────────────────────────────────────────────
app.Use(async (context, next) =>
{
    var tenantProvider = context.RequestServices.GetRequiredService<ITenantProvider>();
    var cache = context.RequestServices.GetRequiredService<CommerceCache>();
    var tenantId = tenantProvider.GetTenantId();

    var path = context.Request.Path.Value ?? "";
    bool isPublicPath =
        !path.StartsWith("/api") ||
        path.Contains("/health") ||
        path.Contains("/auth/login") ||
        path.Contains("/comercios/lookup") ||
        path.Contains("/comercios/registro") ||
        path.StartsWith("/api/master") ||
        path.Contains("/mis-turnos");

    if (!isPublicPath)
    {
        if (tenantId == null || !cache.IsActive(tenantId.Value))
        {
            context.Response.StatusCode = 403;
            await context.Response.WriteAsJsonAsync(new { status = 403, message = "Comercio no válido o inactivo." });
            return;
        }

        var user = context.User;
        if (user.Identity?.IsAuthenticated == true)
        {
            var rol = user.FindFirst("rol")?.Value;
            if (rol != "superadmin")
            {
                var userTenantId = user.FindFirst("comercio_id")?.Value;
                if (userTenantId != tenantId.ToString())
                {
                    context.Response.StatusCode = 403;
                    await context.Response.WriteAsJsonAsync(new { status = 403, message = "No tenés permiso para acceder a este comercio." });
                    return;
                }
            }
        }
    }
    await next();
});

// Exception Middleware
app.UseExceptionHandler(exceptionHandlerApp =>
{
    exceptionHandlerApp.Run(async context =>
    {
        context.Response.StatusCode = StatusCodes.Status400BadRequest;
        context.Response.ContentType = "application/json";
        var feature = context.Features.Get<IExceptionHandlerPathFeature>();
        var ex = feature?.Error;
        await context.Response.WriteAsJsonAsync(new { status = 400, message = ex?.Message ?? "Error interno" });
    });
});

app.UseCors();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();


// ════════════════════════════════════════════════════════════════════════════
// SUPER ADMIN — MASTER CONTROL
// ════════════════════════════════════════════════════════════════════════════

app.MapGet("/api/master/comercios", async (IDbConnection db) =>
{
    var sql = @"
        SELECT c.*,
               COUNT(DISTINCT t.id) AS total_turnos,
               COUNT(DISTINCT u.id) AS total_usuarios,
               COUNT(DISTINCT p.id) AS total_profesionales,
               COUNT(DISTINCT s.id) AS total_servicios
        FROM comercios c
        LEFT JOIN turnos t ON c.id = t.comercio_id
        LEFT JOIN usuarios u ON c.id = u.comercio_id
        LEFT JOIN profesionales p ON c.id = p.comercio_id
        LEFT JOIN servicios s ON c.id = s.comercio_id
        GROUP BY c.id
        ORDER BY c.id DESC";
    return Results.Ok(await db.QueryAsync(sql));
}).RequireAuthorization(policy => policy.RequireClaim("rol", "superadmin"));

app.MapPost("/api/master/comercios", async (MasterCommerceRequest req, IDbConnection db, CommerceCache cache) =>
{
    const string sqlCom = "INSERT INTO comercios (nombre, slug) VALUES (@Nombre, @Slug) RETURNING id";
    var commerceId = await db.ExecuteScalarAsync<int>(sqlCom, new { Nombre = req.Nombre, Slug = req.Slug });

    var hashedPass = BC.HashPassword(req.AdminPass);
    const string sqlUser = "INSERT INTO usuarios (username, password_hash, comercio_id, rol) VALUES (@User, @Pass, @ComId, 'admin')";
    await db.ExecuteAsync(sqlUser, new { User = req.AdminUser, Pass = hashedPass, ComId = commerceId });

    // Insertar configuraciones base para evitar 404
    const string sqlConf = "INSERT INTO configuracion (clave, comercio_id, valor) VALUES (@Clave, @ComId, @Valor)";
    await db.ExecuteAsync(sqlConf, new { Clave = "horario_apertura", ComId = commerceId, Valor = "09" });
    await db.ExecuteAsync(sqlConf, new { Clave = "horario_cierre", ComId = commerceId, Valor = "18" });
    await db.ExecuteAsync(sqlConf, new { Clave = "intervalo_slots", ComId = commerceId, Valor = "30" });
    await db.ExecuteAsync(sqlConf, new { Clave = "whatsapp_contacto", ComId = commerceId, Valor = "5491100000000" });

    cache.Refresh(db);
    return Results.Created($"/api/master/comercios/{commerceId}", new { id = commerceId });
}).RequireAuthorization(policy => policy.RequireClaim("rol", "superadmin"));

// ✅ NUEVO: Editar comercio
app.MapPut("/api/master/comercios/{id:int}", async (int id, EditComercioRequest req, IDbConnection db) =>
{
    await db.ExecuteAsync(
        "UPDATE comercios SET nombre = @Nombre, slug = @Slug WHERE id = @Id",
        new { Nombre = req.Nombre, Slug = req.Slug, Id = id });
    return Results.NoContent();
}).RequireAuthorization(policy => policy.RequireClaim("rol", "superadmin"));

// ✅ NUEVO: Activar / Desactivar comercio
app.MapPatch("/api/master/comercios/{id:int}/status", async (int id, ToggleStatusRequest req, IDbConnection db, CommerceCache cache) =>
{
    await db.ExecuteAsync("UPDATE comercios SET activo = @Activo WHERE id = @Id", new { Activo = req.Activo, Id = id });
    cache.Refresh(db);
    return Results.NoContent();
}).RequireAuthorization(policy => policy.RequireClaim("rol", "superadmin"));

// ✅ NUEVO: Eliminar comercio
app.MapDelete("/api/master/comercios/{id:int}", async (int id, IDbConnection db, CommerceCache cache) =>
{
    await db.ExecuteAsync("DELETE FROM comercios WHERE id = @Id", new { Id = id });
    cache.Refresh(db);
    return Results.NoContent();
}).RequireAuthorization(policy => policy.RequireClaim("rol", "superadmin"));

// ✅ NUEVO: Cambiar Plan
app.MapPatch("/api/master/comercios/{id:int}/plan", async (int id, ChangePlanRequest req, IDbConnection db) =>
{
    await db.ExecuteAsync("UPDATE comercios SET plan = @Plan WHERE id = @Id", new { Plan = req.Plan, Id = id });
    return Results.NoContent();
}).RequireAuthorization(policy => policy.RequireClaim("rol", "superadmin"));

// ✅ NUEVO: Reset password del admin de un comercio
app.MapPost("/api/master/comercios/{id:int}/reset-password", async (int id, ResetPasswordRequest req, IDbConnection db) =>
{
    var hashedPass = BC.HashPassword(req.NewPassword);
    var rows = await db.ExecuteAsync(
        "UPDATE usuarios SET password_hash = @Pass WHERE comercio_id = @Id AND rol = 'admin'",
        new { Pass = hashedPass, Id = id });
    return rows > 0 ? Results.Ok(new { message = "Contraseña actualizada." }) : Results.NotFound();
}).RequireAuthorization(policy => policy.RequireClaim("rol", "superadmin"));

// ✅ NUEVO: Stats globales enriquecidas
app.MapGet("/api/master/stats", async (IDbConnection db) =>
{
    var totalComercios = await db.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM comercios");
    var activos = await db.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM comercios WHERE activo = TRUE");
    var totalTurnos = await db.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM turnos");
    var totalClientes = await db.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM clientes");
    var turnosHoy = await db.ExecuteScalarAsync<int>(
        "SELECT COUNT(*) FROM turnos WHERE fechahora::date = CURRENT_DATE");
    var topComercios = await db.QueryAsync(@"
        SELECT c.nombre, COUNT(t.id) as total_turnos
        FROM comercios c
        LEFT JOIN turnos t ON c.id = t.comercio_id
        GROUP BY c.id, c.nombre
        ORDER BY total_turnos DESC
        LIMIT 5");

    return Results.Ok(new { totalComercios, activos, totalTurnos, totalClientes, turnosHoy, topComercios });
}).RequireAuthorization(policy => policy.RequireClaim("rol", "superadmin"));


// ════════════════════════════════════════════════════════════════════════════
// AUTH
// ════════════════════════════════════════════════════════════════════════════

app.MapPost("/api/auth/login", async (LoginRequest req, IDbConnection db) =>
{
    var sql = "SELECT * FROM usuarios WHERE username = @Username";
    var user = await db.QuerySingleOrDefaultAsync<dynamic>(sql, new { Username = req.Username });

    if (user == null) return Results.Unauthorized();

    // Soporte para contraseñas hasheadas (BCrypt) y texto plano (legacy migración)
    string storedHash = (string)user.password_hash;
    bool passwordValid = storedHash.StartsWith("$2")
        ? BC.Verify(req.Password, storedHash)
        : storedHash == req.Password;

    if (!passwordValid) return Results.Unauthorized();

    var claims = new List<Claim>
    {
        new Claim(ClaimTypes.Name, (string)user.username),
        new Claim("rol", (string)user.rol)
    };

    string? slug = null;
    if (user.comercio_id != null)
    {
        claims.Add(new Claim("comercio_id", user.comercio_id.ToString()));
        slug = await db.QuerySingleAsync<string>("SELECT slug FROM comercios WHERE id = @Id", new { Id = user.comercio_id });
    }

    var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSecret));
    var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
    var token = new JwtSecurityToken(
        claims: claims,
        expires: DateTime.Now.AddDays(7),
        signingCredentials: creds
    );

    return Results.Ok(new {
        token = new JwtSecurityTokenHandler().WriteToken(token),
        rol = (string)user.rol,
        slug = slug
    });
});

// ════════════════════════════════════════════════════════════════════════════
// REGISTRO DE COMERCIO (Auto-onboarding)
// ════════════════════════════════════════════════════════════════════════════

app.MapPost("/api/comercios/registro", async (RegistroRequest req, IDbConnection db, CommerceCache cache) =>
{
    if (!Regex.IsMatch(req.Slug, "^[a-z0-9-]+$"))
        return Results.BadRequest(new { message = "Slug inválido. Solo minúsculas, números y guiones." });

    var exists = await db.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM comercios WHERE slug = @Slug", new { Slug = req.Slug });
    if (exists > 0) return Results.Conflict(new { message = "El slug ya está en uso." });

    db.Open();
    using var trans = db.BeginTransaction();
    try {
        const string sqlCom = "INSERT INTO comercios (nombre, slug, branding_color) VALUES (@Nombre, @Slug, '#6366f1') RETURNING id";
        var commerceId = await db.ExecuteScalarAsync<int>(sqlCom, new { Nombre = req.ComercioNombre, Slug = req.Slug }, trans);

        var hashedPass = BC.HashPassword(req.Password);
        const string sqlUser = "INSERT INTO usuarios (username, password_hash, comercio_id, rol) VALUES (@User, @Pass, @ComId, 'admin')";
        await db.ExecuteAsync(sqlUser, new { User = req.Email, Pass = hashedPass, ComId = commerceId }, trans);

        const string sqlConf = "INSERT INTO configuracion (clave, comercio_id, valor) VALUES (@Clave, @ComId, @Valor)";
        await db.ExecuteAsync(sqlConf, new { Clave = "horario_apertura", ComId = commerceId, Valor = "09" }, trans);
        await db.ExecuteAsync(sqlConf, new { Clave = "horario_cierre", ComId = commerceId, Valor = "18" }, trans);
        await db.ExecuteAsync(sqlConf, new { Clave = "intervalo_slots", ComId = commerceId, Valor = "30" }, trans);
        await db.ExecuteAsync(sqlConf, new { Clave = "whatsapp_contacto", ComId = commerceId, Valor = "5491100000000" }, trans);

        trans.Commit();
        cache.Refresh(db);
        return Results.Ok(new { message = "Registro exitoso", slug = req.Slug });
    } catch {
        trans.Rollback();
        throw;
    }
});

// ════════════════════════════════════════════════════════════════════════════
// LOOKUP PÚBLICO
// ════════════════════════════════════════════════════════════════════════════

app.MapGet("/api/comercios/lookup/{slug}", async (string slug, IDbConnection db) =>
{
    var sql = "SELECT id, nombre, branding_color, logo_url, banner_url, descripcion, instagram, facebook, sitio_web, direccion, dark_mode FROM comercios WHERE slug = @Slug AND activo = TRUE";
    var commerce = await db.QuerySingleOrDefaultAsync(sql, new { Slug = slug });
    return commerce != null ? Results.Ok(commerce) : Results.NotFound(new { message = "Comercio no encontrado" });
});

app.MapGet("/api/config/{clave}", async (string clave, ConfigRepository repo) =>
{
    var valor = await repo.GetValueAsync(clave);
    return valor != null ? Results.Ok(new { valor }) : Results.NotFound();
});

// ════════════════════════════════════════════════════════════════════════════
// DISPONIBILIDAD Y TURNOS (PÚBLICOS)
// ════════════════════════════════════════════════════════════════════════════

app.MapGet("/api/disponibilidad", async (
    [Microsoft.AspNetCore.Mvc.FromQuery(Name = "fecha")] DateTimeOffset? fecha,
    [Microsoft.AspNetCore.Mvc.FromQuery(Name = "servicios")] int[] servicios, 
    int? profesionalId, AgendaService agenda) =>
{
    var f = fecha ?? DateTimeOffset.Now;
    return Results.Ok(await agenda.CalcularDisponibilidadAsync(f, servicios, profesionalId));
});

app.MapPost("/api/turnos", async (TurnoRequest req, TurnoRepository repo, IDbConnection db, AgendaService agenda, ITenantProvider tenant) =>
{
    var tenantId = tenant.GetTenantId() ?? throw new UnauthorizedAccessException();

    if (req.FechaHora <= DateTimeOffset.Now)
        return Results.BadRequest(new { status = 400, message = "No se pueden agendar turnos en el pasado." });

    const string sqlCheck = "SELECT id FROM clientes WHERE dni = @Dni AND comercio_id = @TenantId";
    var clienteId = await db.QuerySingleOrDefaultAsync<int?>(sqlCheck, new { Dni = req.ClienteDni, TenantId = tenantId });

    if (clienteId == null)
    {
        const string sqlCli = "INSERT INTO clientes (comercio_id, dni, nombre, telefono) VALUES (@TenantId, @Dni, @Nombre, @Telefono) RETURNING id;";
        clienteId = await db.ExecuteScalarAsync<int>(sqlCli, new { TenantId = tenantId, Dni = req.ClienteDni, Nombre = req.ClienteNombre, Telefono = req.ClienteTelefono });
    }

    var turno = new Turno(0, clienteId.Value, req.ServicioId, req.ProfesionalId, req.FechaHora, "Pendiente");
    var isValid = await agenda.ValidarTurnoAsync(turno);
    if (!isValid.IsSuccess) return Results.BadRequest(new { status = 400, message = isValid.ErrorMessage });

    var id = await repo.CrearTurnoAsync(turno);
    return Results.Created($"/api/turnos/{id}", new { id });
}).RequireRateLimiting("TurnosLimiter");

// ✅ NUEVO: Ver mis turnos por DNI (público)
app.MapGet("/api/mis-turnos/{dni}", async (string dni, IDbConnection db, ITenantProvider tenant) =>
{
    var tenantId = tenant.GetTenantId();
    if (tenantId == null) return Results.BadRequest(new { message = "Comercio no especificado." });

    var sql = @"
        SELECT t.id, t.fechahora as fechaHora, t.estado,
               s.nombre as servicioNombre, s.duracion_minutos as duracionMinutos, s.precio,
               p.nombre as profesionalNombre,
               c.nombre as clienteNombre
        FROM turnos t
        JOIN clientes c ON t.cliente_id = c.id
        JOIN servicios s ON t.servicio_id = s.id
        LEFT JOIN profesionales p ON t.profesional_id = p.id
        WHERE c.dni = @Dni AND t.comercio_id = @TenantId
          AND t.estado != 'Cancelado'
          AND t.fechahora >= NOW()
        ORDER BY t.fechahora ASC";

    var turnos = await db.QueryAsync(sql, new { Dni = dni, TenantId = tenantId });
    return Results.Ok(turnos);
});

// ✅ NUEVO: Cancelar turno propio (público, verifica por DNI)
app.MapDelete("/api/mis-turnos/{id:int}", async (int id, string dni, IDbConnection db, ITenantProvider tenant) =>
{
    var tenantId = tenant.GetTenantId();
    if (tenantId == null) return Results.BadRequest();

    var rows = await db.ExecuteAsync(@"
        UPDATE turnos SET estado = 'Cancelado'
        WHERE id = @Id AND comercio_id = @TenantId
          AND cliente_id = (SELECT id FROM clientes WHERE dni = @Dni AND comercio_id = @TenantId)",
        new { Id = id, TenantId = tenantId, Dni = dni });

    return rows > 0 ? Results.NoContent() : Results.NotFound(new { message = "Turno no encontrado o no pertenece a ese DNI." });
});


// ════════════════════════════════════════════════════════════════════════════
// ADMIN PRIVADO
// ════════════════════════════════════════════════════════════════════════════

app.MapGet("/api/admin/agenda", async (TurnoRepository repo) =>
    Results.Ok(await repo.GetAllTurnosDetalladosAsync())
).RequireAuthorization();

// ✅ NUEVO: Cambiar estado de un turno
app.MapPatch("/api/admin/turnos/{id:int}/estado", async (int id, EstadoRequest req, IDbConnection db, ITenantProvider tenant) =>
{
    var tenantId = tenant.GetTenantId() ?? throw new UnauthorizedAccessException();
    var estadosValidos = new[] { "Pendiente", "Confirmado", "Atendido", "Cancelado", "Bloqueado" };
    if (!estadosValidos.Contains(req.Estado))
        return Results.BadRequest(new { message = "Estado inválido." });

    await db.ExecuteAsync(
        "UPDATE turnos SET estado = @Estado WHERE id = @Id AND comercio_id = @TenantId",
        new { Estado = req.Estado, Id = id, TenantId = tenantId });
    return Results.NoContent();
}).RequireAuthorization();

// ✅ NUEVO: Estadísticas del comercio (métricas del admin)
app.MapGet("/api/admin/stats", async (IDbConnection db, ITenantProvider tenant) =>
{
    var tenantId = tenant.GetTenantId() ?? throw new UnauthorizedAccessException();

    var turnosHoy = await db.ExecuteScalarAsync<int>(
        "SELECT COUNT(*) FROM turnos WHERE comercio_id = @TenantId AND fechahora::date = CURRENT_DATE AND estado != 'Cancelado'",
        new { TenantId = tenantId });

    var turnosSemana = await db.ExecuteScalarAsync<int>(
        "SELECT COUNT(*) FROM turnos WHERE comercio_id = @TenantId AND fechahora >= date_trunc('week', NOW()) AND estado != 'Cancelado'",
        new { TenantId = tenantId });

    var turnosMes = await db.ExecuteScalarAsync<int>(
        "SELECT COUNT(*) FROM turnos WHERE comercio_id = @TenantId AND fechahora >= date_trunc('month', NOW()) AND estado != 'Cancelado'",
        new { TenantId = tenantId });

    var totalClientes = await db.ExecuteScalarAsync<int>(
        "SELECT COUNT(*) FROM clientes WHERE comercio_id = @TenantId",
        new { TenantId = tenantId });

    var ingresosMes = await db.ExecuteScalarAsync<decimal>(@"
        SELECT COALESCE(SUM(s.precio), 0)
        FROM turnos t JOIN servicios s ON t.servicio_id = s.id
        WHERE t.comercio_id = @TenantId
          AND t.fechahora >= date_trunc('month', NOW())
          AND t.estado = 'Atendido'",
        new { TenantId = tenantId });

    var serviciosTop = await db.QueryAsync(@"
        SELECT s.nombre, COUNT(*) as cantidad
        FROM turnos t JOIN servicios s ON t.servicio_id = s.id
        WHERE t.comercio_id = @TenantId AND t.estado != 'Cancelado'
        GROUP BY s.nombre ORDER BY cantidad DESC LIMIT 5",
        new { TenantId = tenantId });

    var turnosPorEstado = await db.QueryAsync(@"
        SELECT estado, COUNT(*) as cantidad
        FROM turnos WHERE comercio_id = @TenantId
        GROUP BY estado",
        new { TenantId = tenantId });

    var turnosUltimos7Dias = await db.QueryAsync(@"
        SELECT fechahora::date as fecha, COUNT(*) as cantidad
        FROM turnos WHERE comercio_id = @TenantId
          AND fechahora >= NOW() - INTERVAL '7 days'
          AND estado != 'Cancelado'
        GROUP BY fechahora::date ORDER BY fecha ASC",
        new { TenantId = tenantId });

    return Results.Ok(new {
        turnosHoy, turnosSemana, turnosMes, totalClientes,
        ingresosMes, serviciosTop, turnosPorEstado, turnosUltimos7Dias
    });
}).RequireAuthorization();

app.MapGet("/api/admin/config", async (ConfigRepository repo) =>
    Results.Ok(await repo.GetAllConfigsAsync())
).RequireAuthorization();

app.MapPut("/api/admin/config", async (ConfigUpdateDTO req, ConfigRepository repo) =>
{
    await repo.UpdateValueAsync(req.Clave, req.Valor);
    return Results.NoContent();
}).RequireAuthorization();

app.MapDelete("/api/admin/turnos/{id}", async (int id, TurnoRepository repo) =>
{
    await repo.EliminarTurnoAsync(id);
    return Results.NoContent();
}).RequireAuthorization();

app.MapPut("/api/admin/branding", async (BrandingUpdateDTO req, ITenantProvider tenant, IDbConnection db) =>
{
    var tenantId = tenant.GetTenantId();
    await db.ExecuteAsync(@"
        UPDATE comercios 
        SET branding_color = @Color, 
            logo_url = @Logo, 
            banner_url = @Banner, 
            descripcion = @Desc,
            instagram = @Insta,
            facebook = @Face,
            sitio_web = @Web,
            direccion = @Dir,
            dark_mode = @Dark
        WHERE id = @Id", 
        new { 
            Color = req.Color, 
            Logo = req.Logo, 
            Banner = req.Banner, 
            Desc = req.Descripcion,
            Insta = req.Instagram,
            Face = req.Facebook,
            Web = req.SitioWeb,
            Dir = req.Direccion,
            Dark = req.DarkMode,
            Id = tenantId 
        });
    return Results.NoContent();
}).RequireAuthorization();

app.MapGet("/api/admin/notificaciones/plantillas", async (ITenantProvider tenant, IDbConnection db) =>
{
    var tenantId = tenant.GetTenantId();
    return Results.Ok(await db.QueryAsync("SELECT * FROM plantillas_notificacion WHERE comercio_id = @Id", new { Id = tenantId }));
}).RequireAuthorization();

app.MapPost("/api/admin/notificaciones/plantillas", async (PlantillaDTO req, ITenantProvider tenant, IDbConnection db) =>
{
    var tenantId = tenant.GetTenantId();
    await db.ExecuteAsync(
        "INSERT INTO plantillas_notificacion (comercio_id, tipo, mensaje) VALUES (@ComId, @Tipo, @Mensaje) ON CONFLICT (id) DO UPDATE SET mensaje = EXCLUDED.mensaje",
        new { ComId = tenantId, Tipo = req.Tipo, Mensaje = req.Mensaje });
    return Results.NoContent();
}).RequireAuthorization();

app.MapPost("/api/admin/bloquear", async (BloqueoRequest req, TurnoRepository repo) =>
{
    await repo.CrearTurnoAsync(new Turno(0, 1, 1, req.ProfesionalId, req.FechaHora, "Bloqueado"));
    return Results.Ok();
}).RequireAuthorization();

// Profesionales
app.MapGet("/api/admin/profesionales", async (ProfesionalRepository repo) => Results.Ok(await repo.GetAllAsync())).RequireAuthorization();
app.MapPost("/api/admin/profesionales", async (Profesional p, ProfesionalRepository repo) => Results.Ok(await repo.CrearProfesionalAsync(p))).RequireAuthorization();
app.MapPut("/api/admin/profesionales", async (Profesional p, ProfesionalRepository repo) => { await repo.UpdateAsync(p); return Results.NoContent(); }).RequireAuthorization();
app.MapPost("/api/admin/profesionales/{id}/servicios", async (int id, int[] servicios, ProfesionalRepository repo) => { await repo.AsignarServiciosAsync(id, servicios); return Results.NoContent(); }).RequireAuthorization();
app.MapDelete("/api/admin/profesionales/{id}", async (int id, ProfesionalRepository repo) => { await repo.EliminarProfesionalAsync(id); return Results.NoContent(); }).RequireAuthorization();

// Servicios ABM
app.MapPost("/api/admin/servicios", async (Servicio s, IDbConnection db, ITenantProvider tenant) => {
    var tenantId = tenant.GetTenantId() ?? throw new UnauthorizedAccessException();
    const string sql = "INSERT INTO servicios (comercio_id, nombre, duracion_minutos, precio) VALUES (@ComId, @Nombre, @DuracionMinutos, @Precio) RETURNING id;";
    var id = await db.ExecuteScalarAsync<int>(sql, new { ComId = tenantId, Nombre = s.Nombre, DuracionMinutos = s.DuracionMinutos, Precio = s.Precio });
    return Results.Ok(new { id });
}).RequireAuthorization();

app.MapPut("/api/admin/servicios", async (Servicio s, IDbConnection db, ITenantProvider tenant) => {
    var tenantId = tenant.GetTenantId() ?? throw new UnauthorizedAccessException();
    const string sql = "UPDATE servicios SET nombre = @Nombre, duracion_minutos = @DuracionMinutos, precio = @Precio WHERE id = @Id AND comercio_id = @ComId;";
    await db.ExecuteAsync(sql, new { Nombre = s.Nombre, DuracionMinutos = s.DuracionMinutos, Precio = s.Precio, Id = s.Id, ComId = tenantId });
    return Results.NoContent();
}).RequireAuthorization();

app.MapDelete("/api/admin/servicios/{id}", async (int id, IDbConnection db, ITenantProvider tenant) => {
    var tenantId = tenant.GetTenantId() ?? throw new UnauthorizedAccessException();
    await db.ExecuteAsync("DELETE FROM servicios WHERE id = @Id AND comercio_id = @ComId", new { Id = id, ComId = tenantId });
    return Results.NoContent();
}).RequireAuthorization();

// Endpoints públicos para selección
app.MapGet("/api/profesionales/servicio/{id}", async (int id, ProfesionalRepository repo) => Results.Ok(await repo.GetByServicioIdAsync(id)));
app.MapGet("/api/servicios", async (IDbConnection db, ITenantProvider tenant) => {
    var tenantId = tenant.GetTenantId();
    if (tenantId != null)
        return Results.Ok(await db.QueryAsync<Servicio>("SELECT id, nombre, duracion_minutos as DuracionMinutos, precio FROM servicios WHERE comercio_id = @ComId", new { ComId = tenantId }));
    return Results.Ok(await db.QueryAsync<Servicio>("SELECT id, nombre, duracion_minutos as DuracionMinutos, precio FROM servicios"));
});

// Clientes
app.MapGet("/api/admin/clientes", async (IDbConnection db, ITenantProvider tenant) =>
{
    var tenantId = tenant.GetTenantId() ?? throw new UnauthorizedAccessException();
    return Results.Ok(await db.QueryAsync("SELECT * FROM clientes WHERE comercio_id = @TenantId ORDER BY nombre", new { TenantId = tenantId }));
}).RequireAuthorization();

app.MapPut("/api/admin/clientes/{id:int}/notas", async (int id, NotasRequest req, IDbConnection db, ITenantProvider tenant) =>
{
    var tenantId = tenant.GetTenantId() ?? throw new UnauthorizedAccessException();
    await db.ExecuteAsync("UPDATE clientes SET notas = @Notas WHERE id = @Id AND comercio_id = @TenantId", new { Notas = req.Notas, Id = id, TenantId = tenantId });
    return Results.NoContent();
}).RequireAuthorization();

app.MapGet("/api/health", () => Results.Ok(new { status = "ok", timestamp = DateTime.UtcNow }));

app.Run();


// ════════════════════════════════════════════════════════════════════════════
// RECORDS / DTOs
// ════════════════════════════════════════════════════════════════════════════
public record MasterCommerceRequest(string Nombre, string Slug, string AdminUser, string AdminPass);
public record EditComercioRequest(string Nombre, string Slug);
public record ToggleStatusRequest(bool Activo);
public class ResetPasswordRequest { public string NewPassword { get; set; } = ""; }
public record ChangePlanRequest(string Plan);
public record EstadoRequest(string Estado);
public record NotasRequest(string Notas);
public record TurnoRequest(string ClienteDni, string ClienteNombre, string ClienteTelefono, int ServicioId, int? ProfesionalId, DateTimeOffset FechaHora, string Estado);
public record LoginRequest(string Username, string Password);
public record BloqueoRequest(DateTimeOffset FechaHora, int ProfesionalId);
public record ConfigUpdateDTO(string Clave, string Valor);
public record RegistroRequest(string NombreDueno, string Email, string Password, string ComercioNombre, string Slug);
public record BrandingUpdateDTO(string Color, string Logo, string Banner, string Descripcion, string Instagram, string Facebook, string SitioWeb, string Direccion, bool DarkMode);
public record PlantillaDTO(string Tipo, string Mensaje);
