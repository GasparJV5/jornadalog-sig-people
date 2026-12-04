# Segurança e DevSecOps — SIG-Log People (Squad 05)

## 1. Dados Sensíveis e Privacidade (LGPD)
* **Dados Pessoais Tratados:** `nome`, `cpf` (único), `cnh_categoria` e histórico de jornadas/descansos de colaboradores.
* **Proteção de Credenciais:** Senhas de banco e broker nunca são versionadas no Git (`.env` está listado em `.gitignore`; apenas `.env.example` é versionado).
* **SQL Injection:** 100% das queries em `src/infrastructure/sql_repositories.py` utilizam parâmetros preparados (`%s` com `psycopg` 3), sem interpolação de strings.

## 2. Controle de Acesso, Autenticação e Cabeçalhos HTTP
* **Cabeçalhos de Segurança:** Todas as respostas da API incluem `X-Content-Type-Options: nosniff` e `X-Frame-Options: SAMEORIGIN`.
* **Segregação por Perfil (Frontend):** A interface diferencia perfis operacionais (`Operador de RH`, `Gestor de Tráfego`, `Auditor de Compliance`).
* **Evolução Planejada para Produção:** Em implantação corporativa por trás de API Gateway (Kong/NGINX), adotar validação JWT (OAuth2/OIDC) com escopos `people:read`, `people:write` e `allocations:approve`.

## 3. Pipeline DevSecOps (CI/CD)
O workflow `.github/workflows/ci.yml` executa:
1. Análise sintática e compilação (`python -m compileall`).
2. Bateria completa de testes unitários, integração e contrato (`unittest`).
3. Build da imagem Docker (`docker build`).
4. Scan de vulnerabilidades em imagem e dependências com **Trivy** (`aquasecurity/trivy-action`) para severidades `CRITICAL` e `HIGH`.
