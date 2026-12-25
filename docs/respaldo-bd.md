# Copias de seguridad de la base de datos (RNF-04)

La base vive en el volumen de Docker `pgdata-servidor`. Si ese volumen se pierde, se pierde todo: usuarios, lecturas, auditoría.

## Hacer un respaldo

```powershell
pnpm respaldo
```

Crea `backups/aquadam-AAAAMMDD-HHMMSS.dump` (formato `pg_dump -Fc`) y conserva los 14 más recientes (`--conservar N` lo cambia).
La carpeta `backups/` no se versiona: contiene datos reales. **Copie los respaldos a otro disco o a la nube**; un respaldo en el mismo equipo no protege de perder el equipo.

## Comprobar que un respaldo sirve

```powershell
pnpm respaldo:verificar backups/aquadam-AAAAMMDD-HHMMSS.dump
```

Restaura en una base temporal (nunca toca la real), compara el número de tablas con el de la base actual y la elimina.
Resultado esperado: `Restauración verificada: 20/20 tablas, ~N filas`.

## Automatizarlo en Windows (diario, 02:00)

```powershell
schtasks /Create /SC DAILY /ST 02:00 /TN "AquaDam respaldo BD" /TR "cmd /c cd /d C:\Users\campo\Documents\programas\aquadam-control && pnpm respaldo"
```

Quitarlo: `schtasks /Delete /TN "AquaDam respaldo BD" /F`. El equipo debe estar encendido a esa hora y Docker en marcha.

## Restaurar de verdad (desastre)

Esto **reemplaza** la base actual. Hágalo solo si ya no sirve.

```powershell
docker compose -p aquadam-servidor -f infra/compose.servidor.yml --env-file .servidor.env stop api simulador
docker exec aquadam-servidor-db-1 psql -U aquadam -d postgres -c "DROP DATABASE aquadam WITH (FORCE)" -c "CREATE DATABASE aquadam"
Get-Content backups\aquadam-AAAAMMDD-HHMMSS.dump -AsByteStream | docker exec -i aquadam-servidor-db-1 pg_restore -U aquadam -d aquadam --no-owner
docker compose -p aquadam-servidor -f infra/compose.servidor.yml --env-file .servidor.env start api simulador
```

(En PowerShell 5.1 use `-Encoding Byte` en lugar de `-AsByteStream`.) Pruebe siempre primero con `pnpm respaldo:verificar`.

## Recuperación automática del servidor

- `db`, `api` y `nginx` tienen `restart: unless-stopped`: al reiniciar Docker o el equipo vuelven solos (la BD antes quedaba detenida y la API respondía 502).
- La API declara un `healthcheck` sobre `/health/live` (`docker ps` muestra `healthy`).
- nginx vuelve a resolver el nombre `api`: si se recrea la API, el 502 dura segundos y se corrige solo.
