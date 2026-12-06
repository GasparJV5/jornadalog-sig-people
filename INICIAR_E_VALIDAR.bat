@echo off
setlocal EnableExtensions EnableDelayedExpansion
chcp 65001 >nul 2>&1
cd /d "%~dp0"

echo ============================================================================
echo   SIG-Log People (Squad 05) - Montagem, Subida e Validacao de Containers
echo ============================================================================
echo.

REM 1. Verifica Docker CLI
where docker >nul 2>&1
if errorlevel 1 (
    echo [ERRO] Docker nao encontrado no PATH.
    echo Instale e abra o Docker Desktop antes de continuar.
    pause
    exit /b 1
)

REM 2. Verifica se o motor do Docker Desktop esta respondendo
docker info >nul 2>&1
if errorlevel 1 (
    echo [AVISO] O motor do Docker Desktop nao esta respondendo.
    echo Certifique-se de que o Docker Desktop esta aberto e verde ("Engine running").
    echo Caso tenha travado no Windows, execute: wsl --shutdown e reabra o Docker Desktop.
    pause
    exit /b 1
)
echo [OK] Docker Desktop ativo.

REM 3. Prepara .env se ainda nao existir
if not exist ".env" (
    if exist ".env.example" (
        copy /Y ".env.example" ".env" >nul
        echo [OK] Arquivo .env criado a partir de .env.example.
    ) else (
        echo [ERRO] Arquivo .env.example nao encontrado.
        pause
        exit /b 1
    )
) else (
    echo [OK] Arquivo .env existente sera utilizado.
)

REM 4. Detecta automaticamente se DATABASE_URL (Supabase/Nuvem) esta configurada no .env
set "COMPOSE_FILE=docker-compose.yml"
for /f "usebackq tokens=1,* delims==" %%A in (".env") do (
    set "KEY=%%A"
    set "VAL=%%B"
    if /I "!KEY!"=="DATABASE_URL" (
        if not "!VAL!"=="" (
            set "COMPOSE_FILE=docker-compose.supabase.yml"
        )
    )
)

if /I "%COMPOSE_FILE%"=="docker-compose.supabase.yml" (
    echo [MODO] Banco em nuvem / Supabase detectado via DATABASE_URL.
) else (
    echo [MODO] Banco PostgreSQL 18 em container Docker local.
)

REM 5. Valida sintaxe do Compose
docker compose -f "%COMPOSE_FILE%" config -q
if errorlevel 1 (
    echo [ERRO] Falha na validacao do arquivo %COMPOSE_FILE%.
    pause
    exit /b 1
)
echo [OK] Configuracao do %COMPOSE_FILE% valida.

REM 6. Build e subida dos containers
echo.
echo [ETAPA 1/4] Construindo imagem e subindo containers...
docker compose -f "%COMPOSE_FILE%" up --build -d --remove-orphans
if errorlevel 1 (
    echo [ERRO] Falha ao subir os containers Docker.
    pause
    exit /b 1
)

REM 7. Aguarda API responder /health na porta 5005
echo.
echo [ETAPA 2/4] Aguardando API e migrations/seeds (http://localhost:5005/health)...
set "API_OK=0"
for /L %%I in (1,1,30) do (
    powershell -NoProfile -Command "try { $r = Invoke-WebRequest -Uri 'http://localhost:5005/health' -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>&1
    if not errorlevel 1 (
        set "API_OK=1"
        goto :api_ready
    )
    timeout /t 2 /nobreak >nul
)

:api_ready
if "%API_OK%"=="0" (
    echo [ERRO] A API nao respondeu em http://localhost:5005/health dentro do tempo esperado.
    docker compose -f "%COMPOSE_FILE%" logs --tail 30
    pause
    exit /b 1
)
echo [OK] API online em http://localhost:5005/health

REM 8. Valida endpoints reais (banco PostgreSQL + metricas + integracoes)
echo.
echo [ETAPA 3/4] Validando endpoints e banco de dados...
powershell -NoProfile -Command ^
  "$ErrorActionPreference='Stop';" ^
  "$h = Invoke-RestMethod 'http://localhost:5005/health';" ^
  "$d = Invoke-RestMethod 'http://localhost:5005/drivers';" ^
  "$i = Invoke-RestMethod 'http://localhost:5005/integrations/status';" ^
  "$m = (Invoke-WebRequest 'http://localhost:5005/metrics' -UseBasicParsing).StatusCode;" ^
  "Write-Host ('  /health -> ' + $h.status + ' (' + $h.service + ')');" ^
  "Write-Host ('  /drivers (PostgreSQL) -> ' + $d.Count + ' profissional(is) carregado(s)');" ^
  "Write-Host ('  /integrations/status -> RabbitMQ: ' + $i.rabbitmq + ' | Squads online: ' + $i.squads_online + '/' + $i.squads_total);" ^
  "Write-Host ('  /metrics -> HTTP ' + $m)"
if errorlevel 1 (
    echo [ERRO] Falha ao validar os endpoints da API.
    pause
    exit /b 1
)

REM 9. Executa testes automatizados dentro do container
echo.
echo [ETAPA 4/4] Executando suite de testes automatizados dentro do container...
docker exec -e PERSISTENCE=memory -e RABBITMQ_URL=memory:// -e CONSUMIR_EVENTOS=false siglog_people_api python -m unittest discover -s tests -t .
if errorlevel 1 (
    echo [AVISO] Algum teste apresentou falha. Verifique o log acima.
    pause
    exit /b 1
)

echo.
echo ============================================================================
echo   AMBIENTE VALIDADO COM SUCESSO!
echo   Frontend + API:  http://localhost:5005
echo   RabbitMQ Admin:  http://localhost:15672  (siglog / siglog123)
echo   Metricas:        http://localhost:5005/metrics
echo ============================================================================
echo.
docker compose -f "%COMPOSE_FILE%" ps
echo.

start "" "http://localhost:5005"

set /p OPEN_TUNNEL="Deseja abrir um tunel publico Cloudflare para outros grupos acessarem? (S/N): "
if /I "%OPEN_TUNNEL%"=="S" (
    where cloudflared >nul 2>&1
    if errorlevel 1 (
        echo [AVISO] cloudflared nao instalado. Instale com: winget install Cloudflare.cloudflared
    ) else (
        echo Iniciando tunel publico para http://localhost:5005 (Ctrl+C para encerrar)...
        cloudflared tunnel --url http://localhost:5005
    )
)

pause
