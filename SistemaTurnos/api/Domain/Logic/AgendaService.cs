namespace Domain.Logic;

using System.Data;
using Dapper;
using System.Collections.Generic;
using System.Linq;
using Domain.Entities;
using Domain.Interfaces;

public class AgendaService(IDbConnection connection, Domain.Interfaces.ITenantProvider tenantProvider)
{
    private int TenantId => tenantProvider.GetTenantId() ?? 0;

    public async Task<Result> ValidarTurnoAsync(Turno turno)
    {
        var servicio = await connection.QuerySingleOrDefaultAsync<Servicio>(
            "SELECT * FROM servicios WHERE id = @Id AND comercio_id = @TenantId", new { Id = turno.ServicioId, TenantId });
            
        if (servicio == null) 
            return Result.Failure("El servicio seleccionado no existe.");

        var inicioNuevo = turno.FechaHora;
        var finNuevo = inicioNuevo.AddMinutes(servicio.DuracionMinutos);

        const string sql = @"
            SELECT t.fechahora as FechaHora, s.duracion_minutos as Duracion
            FROM turnos t
            JOIN servicios s ON t.servicio_id = s.id
            WHERE t.fechahora >= @StartDay AND t.fechahora < @EndDay 
            AND t.estado != 'Cancelado' 
            AND t.comercio_id = @TenantId
            AND t.profesional_id IS NOT DISTINCT FROM @Pid";
            
        var startDay = turno.FechaHora.UtcDateTime.Date;
        var endDay = startDay.AddDays(1);
        
        var turnosExistentes = await connection.QueryAsync<dynamic>(sql, new { 
            StartDay = DateTime.SpecifyKind(startDay, DateTimeKind.Utc), 
            EndDay = DateTime.SpecifyKind(endDay, DateTimeKind.Utc),
            TenantId,
            Pid = turno.ProfesionalId
        });

        foreach (var t in turnosExistentes)
        {
            DateTimeOffset inicioExistente = t.FechaHora;
            int duracion = (int)t.Duracion;
            var finExistente = inicioExistente.AddMinutes(duracion);

            // Verificar solapamiento
            if (inicioNuevo < finExistente && finNuevo > inicioExistente)
            {
                return Result.Failure("El horario seleccionado ya está ocupado.");
            }
        }

        return Result.Success();
    }

    public async Task<IEnumerable<DateTimeOffset>> CalcularDisponibilidadAsync(DateTimeOffset fecha, int[] servicioIds, int? profesionalId)
    {
        if (servicioIds == null || servicioIds.Length == 0) return Enumerable.Empty<DateTimeOffset>();
        
        var idList = string.Join(",", servicioIds);
        var sql = $"SELECT SUM(duracion_minutos) FROM servicios WHERE id IN ({idList}) AND comercio_id = @TenantId";
        var totalDur = await connection.ExecuteScalarAsync<int?>(sql, new { TenantId }) ?? 30;
        
        if (totalDur <= 0) totalDur = 30;

        if (profesionalId.HasValue)
        {
            return await CalcularDisponibilidadProfesionalAsync(fecha, profesionalId.Value, totalDur);
        }
        
        var pid = await GetPrimerProfesionalActivoAsync(servicioIds[0]);
        
        if (pid == 0)
        {
            return await CalcularDisponibilidadSinProfesionalAsync(fecha, totalDur);
        }

        return await CalcularDisponibilidadProfesionalAsync(fecha, pid, totalDur);
    }

    private async Task<int> GetPrimerProfesionalActivoAsync(int servicioId)
    {
        const string sql = @"
            SELECT p.id 
            FROM profesionales p
            JOIN profesional_servicios ps ON p.id = ps.profesional_id
            WHERE ps.servicio_id = @Sid AND p.activo = TRUE AND p.comercio_id = @TenantId
            LIMIT 1";
        return await connection.QuerySingleOrDefaultAsync<int>(sql, new { Sid = servicioId, TenantId });
    }

    private async Task<IEnumerable<DateTimeOffset>> CalcularDisponibilidadSinProfesionalAsync(DateTimeOffset fecha, int duracionServicio)
    {
        if (duracionServicio <= 0) duracionServicio = 30; // Protección OOM
        var config = await GetConfigAsync();
        
        var tz = TimeSpan.FromHours(-3); // Argentina
        var fLocal = fecha.ToOffset(tz);
        var inicioDia = new DateTimeOffset(fLocal.Year, fLocal.Month, fLocal.Day, config.Apertura, 0, 0, tz);
        var finDia = new DateTimeOffset(fLocal.Year, fLocal.Month, fLocal.Day, config.Cierre, 0, 0, tz);

        const string sql = @"
            SELECT t.fechahora as FechaHora, s.duracion_minutos as Duracion
            FROM turnos t
            JOIN servicios s ON t.servicio_id = s.id
            WHERE t.fechahora >= @StartDay AND t.fechahora < @EndDay 
            AND t.estado != 'Cancelado'
            AND t.comercio_id = @TenantId";

        var turnosOcupados = (await connection.QueryAsync<dynamic>(sql, new
        {
            StartDay = inicioDia.AddHours(-12).ToUniversalTime(),
            EndDay = finDia.AddHours(12).ToUniversalTime(),
            TenantId
        })).Select(t => new {
            Inicio = (DateTimeOffset)t.FechaHora,
            Fin = ((DateTimeOffset)t.FechaHora).AddMinutes((int)t.Duracion)
        }).ToList();

        var slotsLibres = new List<DateTimeOffset>();
        var current = inicioDia;

        while (current.AddMinutes(duracionServicio) <= finDia)
        {
            var finPropuesto = current.AddMinutes(duracionServicio);
            bool solapa = turnosOcupados.Any(t => current < t.Fin && finPropuesto > t.Inicio);
            if (!solapa) slotsLibres.Add(current);
            current = current.AddMinutes(duracionServicio); // <- Salto por duración del servicio
        }

        var ahoraLocal = DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(-3));
        return slotsLibres.Where(s => s >= ahoraLocal.AddMinutes(15)).ToList();
    }

    private async Task<IEnumerable<DateTimeOffset>> CalcularDisponibilidadProfesionalAsync(DateTimeOffset fecha, int profesionalId, int duracionServicio)
    {
        if (duracionServicio <= 0) duracionServicio = 30; // Protección OOM
        var config = await GetConfigAsync();
        
        var tz = TimeSpan.FromHours(-3); // Argentina
        var fLocal = fecha.ToOffset(tz);
        var inicioDia = new DateTimeOffset(fLocal.Year, fLocal.Month, fLocal.Day, config.Apertura, 0, 0, tz);
        var finDia = new DateTimeOffset(fLocal.Year, fLocal.Month, fLocal.Day, config.Cierre, 0, 0, tz);

        const string sql = @"
            SELECT t.fechahora as FechaHora, s.duracion_minutos as Duracion
            FROM turnos t
            JOIN servicios s ON t.servicio_id = s.id
            WHERE t.fechahora >= @StartDay AND t.fechahora < @EndDay 
            AND t.profesional_id = @Pid 
            AND t.estado != 'Cancelado'
            AND t.comercio_id = @TenantId";
            
        var turnosOcupados = (await connection.QueryAsync<dynamic>(sql, new 
        { 
            StartDay = inicioDia.AddHours(-12).ToUniversalTime(),
            EndDay = finDia.AddHours(12).ToUniversalTime(),
            Pid = profesionalId,
            TenantId
        })).Select(t => new { 
            Inicio = (DateTimeOffset)t.FechaHora, 
            Fin = ((DateTimeOffset)t.FechaHora).AddMinutes((int)t.Duracion) 
        }).ToList();

        var slotsLibres = new List<DateTimeOffset>();
        var current = inicioDia;

        while (current.AddMinutes(duracionServicio) <= finDia)
        {
            var finPropuesto = current.AddMinutes(duracionServicio);
            bool solapa = false;

            foreach (var t in turnosOcupados)
            {
                if (current < t.Fin && finPropuesto > t.Inicio)
                {
                    solapa = true;
                    break;
                }
            }

            if (!solapa) slotsLibres.Add(current);
            current = current.AddMinutes(duracionServicio); // <- Salto por duración del servicio
        }

        var ahoraLocal = DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(-3));
        return slotsLibres.Where(s => s >= ahoraLocal.AddMinutes(15)).ToList();
    }

    private async Task<(int Apertura, int Cierre)> GetConfigAsync()
    {
        var sql = "SELECT clave, valor FROM configuracion WHERE comercio_id = @TenantId";
        var configs = (await connection.QueryAsync<dynamic>(sql, new { TenantId })).ToDictionary(c => (string)c.clave, c => (string)c.valor);
        
        int apertura = int.Parse(configs.GetValueOrDefault("horario_apertura", "9"));
        int cierre = int.Parse(configs.GetValueOrDefault("horario_cierre", "20"));
        
        return (apertura, cierre);
    }

    private async Task<int> GetIntervaloSlotsAsync()
    {
        var sql = "SELECT valor FROM configuracion WHERE clave = 'intervalo_slots' AND comercio_id = @TenantId";
        var val = await connection.QuerySingleOrDefaultAsync<string>(sql, new { TenantId });
        return int.Parse(val ?? "30");
    }
}
