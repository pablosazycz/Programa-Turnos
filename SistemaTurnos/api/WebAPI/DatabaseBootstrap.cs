namespace WebAPI.Infrastructure;

using Dapper;
using System.Data;
using System;
using Npgsql;

public class DatabaseBootstrap(IDbConnection connection)
{
    public void Setup()
    {
        Console.WriteLine("[DB] Iniciando Bootstrap de Base de Datos...");
        
        if (connection.State != ConnectionState.Open) {
            if (connection is NpgsqlConnection npgsqlConn) {
                npgsqlConn.Open();
            } else {
                // Fallback genérico
            }
        }

        try {
            // 1. Crear Tablas una por una para evitar fallos por lote
            ExecuteSql("CREATE TABLE IF NOT EXISTS comercios (id SERIAL PRIMARY KEY, nombre TEXT NOT NULL, slug TEXT UNIQUE NOT NULL, branding_color TEXT DEFAULT '#6366f1', logo_url TEXT, activo BOOLEAN DEFAULT TRUE);");
            ExecuteSql("CREATE TABLE IF NOT EXISTS servicios (id SERIAL PRIMARY KEY, comercio_id INT NOT NULL REFERENCES comercios(id) ON DELETE CASCADE, nombre VARCHAR(100) NOT NULL, duracion_minutos INT NOT NULL, precio DECIMAL(10, 2) NOT NULL);");
            ExecuteSql("CREATE TABLE IF NOT EXISTS clientes (id SERIAL PRIMARY KEY, comercio_id INT NOT NULL REFERENCES comercios(id) ON DELETE CASCADE, dni VARCHAR(20) NOT NULL, nombre VARCHAR(100) NOT NULL, telefono VARCHAR(20) NOT NULL, email VARCHAR(100), notas TEXT, UNIQUE (comercio_id, dni));");
            ExecuteSql("CREATE TABLE IF NOT EXISTS profesionales (id SERIAL PRIMARY KEY, comercio_id INT NOT NULL REFERENCES comercios(id) ON DELETE CASCADE, nombre VARCHAR(100) NOT NULL, especialidad VARCHAR(100), activo BOOLEAN DEFAULT TRUE);");
            ExecuteSql("CREATE TABLE IF NOT EXISTS profesional_servicios (profesional_id INT REFERENCES profesionales(id) ON DELETE CASCADE, servicio_id INT REFERENCES servicios(id) ON DELETE CASCADE, PRIMARY KEY (profesional_id, servicio_id));");
            ExecuteSql("CREATE TABLE IF NOT EXISTS usuarios (id SERIAL PRIMARY KEY, username VARCHAR(50) UNIQUE NOT NULL, password_hash TEXT NOT NULL, comercio_id INT REFERENCES comercios(id) ON DELETE CASCADE, rol VARCHAR(20) NOT NULL);");
            ExecuteSql("CREATE TABLE IF NOT EXISTS turnos (id SERIAL PRIMARY KEY, comercio_id INT NOT NULL REFERENCES comercios(id) ON DELETE CASCADE, cliente_id INT NOT NULL REFERENCES clientes(id), servicio_id INT NOT NULL REFERENCES servicios(id), profesional_id INT REFERENCES profesionales(id), fechahora TIMESTAMPTZ NOT NULL, estado VARCHAR(20) NOT NULL);");
            ExecuteSql("CREATE INDEX IF NOT EXISTS idx_turnos_fechahora_estado ON turnos(fechahora, estado);");
            ExecuteSql("CREATE TABLE IF NOT EXISTS configuracion (clave VARCHAR(50), comercio_id INT NOT NULL REFERENCES comercios(id) ON DELETE CASCADE, valor TEXT NOT NULL, PRIMARY KEY (clave, comercio_id));");
            ExecuteSql("CREATE TABLE IF NOT EXISTS plantillas_notificacion (id SERIAL PRIMARY KEY, comercio_id INT NOT NULL REFERENCES comercios(id) ON DELETE CASCADE, tipo VARCHAR(50) NOT NULL, mensaje TEXT NOT NULL);");

            // Nuevas columnas (Migración suave por si ya existían las tablas)
            ExecuteSql("ALTER TABLE comercios ADD COLUMN IF NOT EXISTS plan VARCHAR(50) DEFAULT 'Free';");
            ExecuteSql("ALTER TABLE comercios ADD COLUMN IF NOT EXISTS banner_url TEXT;");
            ExecuteSql("ALTER TABLE comercios ADD COLUMN IF NOT EXISTS descripcion TEXT;");
            ExecuteSql("ALTER TABLE comercios ADD COLUMN IF NOT EXISTS instagram TEXT;");
            ExecuteSql("ALTER TABLE comercios ADD COLUMN IF NOT EXISTS facebook TEXT;");
            ExecuteSql("ALTER TABLE comercios ADD COLUMN IF NOT EXISTS sitio_web TEXT;");
            ExecuteSql("ALTER TABLE comercios ADD COLUMN IF NOT EXISTS direccion TEXT;");
            ExecuteSql("ALTER TABLE comercios ADD COLUMN IF NOT EXISTS dark_mode BOOLEAN DEFAULT FALSE;");
            ExecuteSql("ALTER TABLE profesionales ADD COLUMN IF NOT EXISTS hora_inicio VARCHAR(5) DEFAULT '09:00';");
            ExecuteSql("ALTER TABLE profesionales ADD COLUMN IF NOT EXISTS hora_fin VARCHAR(5) DEFAULT '18:00';");

            // 2. Insertar Semillas
            Console.WriteLine("[DB] Insertando Datos de Semilla...");

            // Semilla de comercio local con ID fijo para configuraciones por defecto
            ExecuteSql("INSERT INTO comercios (id, nombre, slug, activo) VALUES (1, 'Comercio Local', 'local', TRUE) ON CONFLICT (id) DO NOTHING;");
            
            // Forzar actualización de secuencia si insertamos ID manualmente
            ExecuteSql("SELECT setval(pg_get_serial_sequence('comercios', 'id'), coalesce(max(id), 1)) FROM comercios;");

            ExecuteSql("INSERT INTO configuracion (clave, comercio_id, valor) VALUES ('whatsapp_contacto', 1, '5491100000000') ON CONFLICT (clave, comercio_id) DO NOTHING;");
            ExecuteSql("INSERT INTO configuracion (clave, comercio_id, valor) VALUES ('horario_apertura', 1, '09') ON CONFLICT (clave, comercio_id) DO NOTHING;");
            ExecuteSql("INSERT INTO configuracion (clave, comercio_id, valor) VALUES ('horario_cierre', 1, '18') ON CONFLICT (clave, comercio_id) DO NOTHING;");
            ExecuteSql("INSERT INTO configuracion (clave, comercio_id, valor) VALUES ('intervalo_slots', 1, '30') ON CONFLICT (clave, comercio_id) DO NOTHING;");

            ExecuteSql("INSERT INTO comercios (nombre, slug) VALUES ('Mi Barbería', 'barberia-pablo') ON CONFLICT (slug) DO NOTHING;");

            ExecuteSql("INSERT INTO usuarios (username, password_hash, comercio_id, rol) VALUES ('admin', 'admin123', 1, 'admin') ON CONFLICT (username) DO NOTHING;");

            ExecuteSql("INSERT INTO usuarios (username, password_hash, rol) VALUES ('pablo', '1234', 'superadmin') ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash, rol = 'superadmin';");

            Console.WriteLine("[DB] Bootstrap completado correctamente.");
        } catch (Exception ex) {
            Console.WriteLine($"[DB FATAL] Bootstrap falló: {ex.Message}");
            // No arrojar excepción para permitir que el resto del sistema inicie si es posible
        }
    }

    private void ExecuteSql(string sql)
    {
        try {
            connection.Execute(sql);
            Console.WriteLine($"[DB OK] {sql.Substring(0, Math.Min(sql.Length, 40))}...");
        } catch (Exception ex) {
            Console.WriteLine($"[DB ERROR] Causa: {ex.Message} | SQL: {sql}");
        }
    }
}
