# Sistema de Gestión de Turnos Pro

Arquitectura completa y limpia basada en **.NET 10 (Minimal APIs)**, **Dapper** (PostgreSQL) y **React 19** con **Vite** y **TailwindCSS**.

## 🚀 Inicio Rápido en 3 Pasos

1. Cloná o descargá la carpeta `SistemaTurnos`.
2. Asegurate de tener **Docker Desktop** activo.
3. Abrí PowerShell como administrador en la raíz del proyecto y ejecutá:

```powershell
./dev.ps1
```

*(El script compilará el backend, el frontend y levantará la base de datos PostgreSQL de forma orquestada. Además, el script DDL interno se encargará de crear las tablas de inmediato).*

## 🛡️ Seguridad y Optimización
- **Rate Limiting nativo en .NET 10**: Evita abusos del endpoint de creación de reservas y garantiza la protección de la base de datos limitando solicitudes preventivamente.
- **Entornos protegidos**: Contraseñas inyectadas como variables de entorno dinámicamente usando nginx proxy y compose yaml.
- **Dapper**: Lecturas veloces de slots a nivel de milisegundos minimizando el uso de memoria RAM.
