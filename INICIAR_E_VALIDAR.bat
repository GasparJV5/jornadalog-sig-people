@echo off
setlocal EnableExtensions EnableDelayedExpansion
chcp 65001 >nul 2>&1
cd /d "%~dp0"

title SIG-Log People (Squad 05) - Instalador, Subida e Validador

echo ============================================================================
echo   SIG-Log People ^(Squad 05^) - Instalacao, Subida e Validacao Completa
echo ============================================================================
echo.

REM --------------------------------------------------------------------------
REM 1. DIAGNOSTICO DE DEPENDENCIAS NA MAQUINA
REM --------------------------------------------------------------------------
set "HAS_DOCKER=0"
set "DOCKER_BIN=docker"
where docker >nul 2>&1
if not errorlevel 1 set "HAS_DOCKER=1"
if "%HAS_DOCKER%"=="0" if exist "%ProgramFiles%\Docker\Docker\resources\bin\docker.exe" (
    set "HAS_DOCKER=1"
    set "DOCKER_BIN=%ProgramFiles%\Docker\Docker\resources\bin\docker.exe"
)

set "HAS_WINGET=0"
where winget >nul 2>&1
if not errorlevel 1 set "HAS_WINGET=1"

set "CLOUDFLARED_BIN="
where cloudflared >nul 2>&1
if not errorlevel 1 set "CLOUDFLARED_BIN=cloudflared"
if not defined CLOUDFLARED_BIN if exist "%ProgramFiles(x86)%\cloudflared\cloudflared.exe" set "CLOUDFLARED_BIN=%ProgramFiles(x86)%\cloudflared\cloudflared.exe"
if not defined CLOUDFLARED_BIN if exist "%ProgramFiles%\cloudflared\cloudflared.exe" set "CLOUDFLARED_BIN=%ProgramFiles%\cloudflared\cloudflared.exe"

if "%HAS_DOCKER%"=="1" (
    echo [OK] Docker CLI detectado.
) else (
    echo [!] Docker Desktop NAO encontrado nesta maquina.
)

if exist ".env" (
    echo [OK] Arquivo .env encontrado.
) else (
    echo [!] Arquivo .env ainda nao existe ^(sera criado agora^).
)

if defined CLOUDFLARED_BIN (
    echo [OK] Cloudflare Tunnel ^(cloudflared^) disponivel.
) else (
    echo [i] cloudflared nao instalado ^(opcional - pode ser instalado ao final^).
)
echo.

REM --------------------------------------------------------------------------
REM 2. INSTALACAO DO DOCKER DESKTOP SE AUSENTE
REM --------------------------------------------------------------------------
if "%HAS_DOCKER%"=="1" goto :ensure_docker_running

echo O ambiente oficial roda em containers Docker ^(API, Frontend, PostgreSQL e RabbitMQ^).
if "%HAS_WINGET%"=="0" (
    echo [ERRO] winget nao disponivel para instalacao automatica.
    echo Baixe e instale o Docker Desktop em: https://www.docker.com/products/docker-desktop/
    pause
    exit /b 1
)

set "INST_DOCKER=S"
set /p INST_DOCKER="Deseja instalar o Docker Desktop automaticamente agora via winget? (S/N) [S]: "
if /I not "%INST_DOCKER%"=="S" (
    echo Instalacao cancelada. Instale o Docker Desktop e execute este arquivo novamente.
    pause
    exit /b 1
)

echo.
echo [INSTALANDO] Baixando e instalando Docker Desktop via winget...
winget install -e --id Docker.DockerDesktop --accept-package-agreements --accept-source-agreements
if errorlevel 1 (
    echo [AVISO] O instalador retornou codigo de saida nao-zero ou solicitou reinicio.
)

if exist "%ProgramFiles%\Docker\Docker\resources\bin\docker.exe" (
    set "DOCKER_BIN=%ProgramFiles%\Docker\Docker\resources\bin\docker.exe"
    set "HAS_DOCKER=1"
)

if "%HAS_DOCKER%"=="0" (
    echo.
    echo [IMPORTANTE] Conclua o assistente do Docker Desktop, reinicie o Windows se solicitado
    echo e depois abra este INICIAR_E_VALIDAR.bat novamente.
    pause
    exit /b 0
)

:ensure_docker_running
"%DOCKER_BIN%" info >nul 2>&1
if not errorlevel 1 goto :docker_ready

echo [INFO] Docker Desktop ainda nao esta respondendo. Tentando iniciar automaticamente...
if exist "%ProgramFiles%\Docker\Docker\Docker Desktop.exe" (
    start "" "%ProgramFiles%\Docker\Docker\Docker Desktop.exe"
) else (
    echo [AVISO] Nao foi possivel localizar o executavel do Docker Desktop automaticamente.
    echo Abra o Docker Desktop manualmente pelo Menu Iniciar.
)

echo Aguardando o motor do Docker Desktop ficar ativo ^(ate 90 segundos^)...
set "DOCKER_OK=0"
for /L %%W in (1,1,30) do (
    "%DOCKER_BIN%" info >nul 2>&1
    if not errorlevel 1 (
        set "DOCKER_OK=1"
        goto :docker_ready
    )
    <nul set /p "=."
    ping -n 4 127.0.0.1 >nul
)

echo.
echo [ERRO] O motor do Docker Desktop nao respondeu dentro de 90 segundos.
echo Dica: se o Docker travou no Windows, execute "wsl --shutdown", reabra o Docker Desktop
echo e rode este INICIAR_E_VALIDAR.bat novamente.
pause
exit /b 1

:docker_ready
echo.
echo [OK] Motor do Docker Desktop ativo e pronto!
echo.

REM --------------------------------------------------------------------------
REM 3. ASSISTENTE DE CONFIGURACAO (.env + MODO LOCAL DOCKER OU SUPABASE NUVEM)
REM --------------------------------------------------------------------------
set "CLEAN_REBUILD=0"
if exist ".env" goto :existing_env_menu

if not exist ".env.example" (
    echo [ERRO] Arquivo .env.example nao encontrado na raiz do projeto.
    pause
    exit /b 1
)

copy /Y ".env.example" ".env" >nul
echo [OK] Arquivo .env criado a partir de .env.example.
echo.
echo Escolha o modo do banco de dados para esta execucao:
echo   [1] PostgreSQL 18 em Container Docker Local ^(Padrao - nao precisa de conta externa^)
echo   [2] Supabase na Nuvem ^(informar DATABASE_URL do Session Pooler^)
echo.
set "DB_CHOICE=1"
set /p DB_CHOICE="Digite 1 ou 2 [1]: "
if "%DB_CHOICE%"=="2" call :configure_supabase
goto :detect_compose_mode

:existing_env_menu
call :detect_db_mode_quiet
echo Configuracao atual detectada no .env: %CURRENT_MODE_LABEL%
echo.
echo Como deseja prosseguir?
echo   [1] Subir e validar agora ^(Padrao - recomendado se ja configurou tudo^)
echo   [2] Trocar modo do banco ^(Local Docker ^<^> Supabase Nuvem^)
echo   [3] Reconstruir do zero ^(derruba containers antigos e recria tudo^)
echo.
set "RUN_CHOICE=1"
set /p RUN_CHOICE="Escolha [1/2/3] [1]: "
if "%RUN_CHOICE%"=="2" goto :switch_db_menu
if "%RUN_CHOICE%"=="3" set "CLEAN_REBUILD=1"
goto :detect_compose_mode

:switch_db_menu
echo.
echo   [1] Usar PostgreSQL 18 Local em Container Docker
echo   [2] Usar Supabase na Nuvem ^(informar DATABASE_URL^)
set "SW_CHOICE=1"
set /p SW_CHOICE="Escolha [1/2] [1]: "
if "%SW_CHOICE%"=="2" (
    call :configure_supabase
) else (
    call :disable_supabase
)
goto :detect_compose_mode

:configure_supabase
echo.
echo Cole a Connection String ^(Session pooler, porta 5432^) do Supabase com a sua senha:
echo Exemplo: postgresql://postgres.REF:SENHA@aws-0-sa-east-1.pooler.supabase.com:5432/postgres
set "USER_DB_URL="
set /p USER_DB_URL="DATABASE_URL: "
if not defined USER_DB_URL (
    echo [AVISO] Nenhuma URL informada. Mantendo configuracao anterior.
    goto :eof
)
powershell -NoProfile -Command ^
  "$u = $env:USER_DB_URL.Trim();" ^
  "$p = (Resolve-Path '.env').Path;" ^
  "$lines = Get-Content $p -Encoding UTF8 | Where-Object { $_ -notmatch '^\s*(#\s*)?(DATABASE_URL|POSTGRES_SSLMODE)\s*=' };" ^
  "$lines += 'DATABASE_URL=' + $u;" ^
  "$lines += 'POSTGRES_SSLMODE=require';" ^
  "[System.IO.File]::WriteAllLines($p, [string[]]$lines, (New-Object System.Text.UTF8Encoding($false)))"
echo [OK] Supabase configurado no .env com SSL obrigatorio.
goto :eof

:disable_supabase
powershell -NoProfile -Command ^
  "$p = (Resolve-Path '.env').Path;" ^
  "$lines = Get-Content $p -Encoding UTF8 | ForEach-Object { if ($_ -match '^\s*(DATABASE_URL|POSTGRES_SSLMODE)\s*=') { '# ' + $_ } else { $_ } };" ^
  "[System.IO.File]::WriteAllLines($p, [string[]]$lines, (New-Object System.Text.UTF8Encoding($false)))"
echo [OK] Configuracao alterada para PostgreSQL 18 em Container Docker Local.
goto :eof

:detect_db_mode_quiet
set "COMPOSE_FILE=docker-compose.yml"
set "CURRENT_MODE_LABEL=PostgreSQL 18 em Container Docker Local"
for /f "usebackq tokens=1,* delims==" %%A in (".env") do (
    set "KEY=%%A"
    set "VAL=%%B"
    if /I "!KEY!"=="DATABASE_URL" (
        if not "!VAL: =!"=="" (
            set "COMPOSE_FILE=docker-compose.supabase.yml"
            set "CURRENT_MODE_LABEL=Supabase Nuvem ^(DATABASE_URL ativa^)"
        )
    )
)
goto :eof

:detect_compose_mode
call :detect_db_mode_quiet
echo.
echo [MODO SELECIONADO] %CURRENT_MODE_LABEL% ^(%COMPOSE_FILE%^)

REM --------------------------------------------------------------------------
REM 4. VALIDACAO DO COMPOSE E SUBIDA DOS CONTAINERS
REM --------------------------------------------------------------------------
"%DOCKER_BIN%" compose -f "%COMPOSE_FILE%" config -q
if errorlevel 1 (
    echo [ERRO] Falha na validacao do arquivo %COMPOSE_FILE%.
    pause
    exit /b 1
)
echo [OK] Configuracao do %COMPOSE_FILE% valida.

if "%CLEAN_REBUILD%"=="1" (
    echo.
    echo [LIMPEZA] Removendo containers antigos antes de recriar...
    "%DOCKER_BIN%" compose -f "%COMPOSE_FILE%" down --remove-orphans
)

echo.
echo [ETAPA 1/4] Construindo imagem e subindo containers...
"%DOCKER_BIN%" compose -f "%COMPOSE_FILE%" up --build -d --remove-orphans
if errorlevel 1 (
    echo [ERRO] Falha ao subir os containers Docker.
    pause
    exit /b 1
)

REM --------------------------------------------------------------------------
REM 5. AGUARDAR API /health E VALIDAR ENDPOINTS + TESTES
REM --------------------------------------------------------------------------
echo.
echo [ETAPA 2/4] Aguardando API, migrations e seeds ^(http://localhost:5005/health^)...
set "API_OK=0"
for /L %%I in (1,1,30) do (
    powershell -NoProfile -Command "try { $r = Invoke-WebRequest -Uri 'http://localhost:5005/health' -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>&1
    if not errorlevel 1 (
        set "API_OK=1"
        goto :api_ready
    )
    ping -n 3 127.0.0.1 >nul
)

:api_ready
if "%API_OK%"=="0" (
    echo [ERRO] A API nao respondeu em http://localhost:5005/health dentro do tempo esperado.
    "%DOCKER_BIN%" compose -f "%COMPOSE_FILE%" logs --tail 30
    pause
    exit /b 1
)
echo [OK] API online em http://localhost:5005/health

echo.
echo [ETAPA 3/4] Validando endpoints reais, banco e frontend...
powershell -NoProfile -Command ^
  "$ErrorActionPreference='Stop';" ^
  "$f = (Invoke-WebRequest 'http://localhost:5005/' -UseBasicParsing).StatusCode;" ^
  "$h = Invoke-RestMethod 'http://localhost:5005/health';" ^
  "$d = Invoke-RestMethod 'http://localhost:5005/drivers';" ^
  "$i = Invoke-RestMethod 'http://localhost:5005/integrations/status';" ^
  "$m = (Invoke-WebRequest 'http://localhost:5005/metrics' -UseBasicParsing).StatusCode;" ^
  "Write-Host ('  / (Frontend Web) -> HTTP ' + $f);" ^
  "Write-Host ('  /health -> ' + $h.status + ' (' + $h.service + ')');" ^
  "Write-Host ('  /drivers (PostgreSQL) -> ' + $d.Count + ' motorista(s) carregado(s)');" ^
  "Write-Host ('  /integrations/status -> RabbitMQ: ' + $i.rabbitmq + ' | Squads online: ' + $i.squads_online + '/' + $i.squads_total);" ^
  "Write-Host ('  /metrics -> HTTP ' + $m)"
if errorlevel 1 (
    echo [ERRO] Falha ao validar os endpoints da API.
    pause
    exit /b 1
)

echo.
echo [ETAPA 4/4] Executando suite de testes automatizados dentro do container...
"%DOCKER_BIN%" exec -e PERSISTENCE=memory -e RABBITMQ_URL=memory:// -e CONSUMIR_EVENTOS=false siglog_people_api python -m unittest discover -s tests -t .
if errorlevel 1 (
    echo [AVISO] Algum teste apresentou falha. Verifique o log acima.
    pause
    exit /b 1
)

echo.
echo ============================================================================
echo   AMBIENTE MONTADO E VALIDADO COM SUCESSO!
echo   Frontend + API:  http://localhost:5005
echo   RabbitMQ Admin:  http://localhost:15672  ^(siglog / siglog123^)
echo   Metricas:        http://localhost:5005/metrics
echo ============================================================================
echo.
"%DOCKER_BIN%" compose -f "%COMPOSE_FILE%" ps
echo.

start "" "http://localhost:5005"

REM --------------------------------------------------------------------------
REM 6. TUNEL PUBLICO OPCIONAL (CLOUDFLARE TUNNEL)
REM --------------------------------------------------------------------------
set "OPEN_TUNNEL=N"
set /p OPEN_TUNNEL="Deseja abrir um tunel publico HTTPS ^(Cloudflare^) para outros grupos acessarem? (S/N) [N]: "
if /I not "%OPEN_TUNNEL%"=="S" goto :end_script

if defined CLOUDFLARED_BIN goto :start_tunnel

if "%HAS_WINGET%"=="0" (
    echo [AVISO] cloudflared e winget nao encontrados. Instale manualmente: Cloudflare.cloudflared
    goto :end_script
)

echo [INSTALANDO] Instalando Cloudflare Tunnel ^(cloudflared^) via winget...
winget install -e --id Cloudflare.cloudflared --accept-package-agreements --accept-source-agreements
if exist "%ProgramFiles(x86)%\cloudflared\cloudflared.exe" set "CLOUDFLARED_BIN=%ProgramFiles(x86)%\cloudflared\cloudflared.exe"
if not defined CLOUDFLARED_BIN if exist "%ProgramFiles%\cloudflared\cloudflared.exe" set "CLOUDFLARED_BIN=%ProgramFiles%\cloudflared\cloudflared.exe"

if not defined CLOUDFLARED_BIN (
    echo [AVISO] cloudflared instalado, mas precisa reabrir o terminal para atualizar o PATH.
    goto :end_script
)

:start_tunnel
echo.
echo Iniciando tunel publico para http://localhost:5005 ^(Ctrl+C para encerrar^)...
echo Copie a URL https://...trycloudflare.com que aparecera abaixo!
echo.
"%CLOUDFLARED_BIN%" tunnel --url http://localhost:5005

:end_script
echo.
pause
