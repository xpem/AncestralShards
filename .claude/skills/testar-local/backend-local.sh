#!/usr/bin/env bash
# Sobe uma cópia do backend em https://127.0.0.1:44304, presa ao banco local.
# Uso: backend-local.sh <pasta temporária para a compilação>
# Não toca na pasta bin nem na porta 44303, que podem estar em uso pelo Visual Studio.
set -euo pipefail
out="${1:?informe a pasta temporária}"
cd "${UNIQUESERVER_DIR:-/d/Emanuel/Projetos/UniqueServer/UniqueServer}/UniqueServer"

secrets=$(dotnet user-secrets list | tr -d '\r' | grep '^ConnectionStrings:' || true)
for name in ShardsConn UserManagementConn FinancialConn InventoryConn BookshelfConn; do
  line=$(grep "^ConnectionStrings:$name = " <<< "$secrets" || true)
  value="${line#* = }"
  if ! grep -qiE '^Host=(localhost|127\.0\.0\.1);' <<< "$value"; then
    echo "PARE: $name não aponta para o banco local. Nada foi iniciado." >&2
    exit 1
  fi
  # Variável de ambiente vence o appsettings, que aponta para produção.
  export "ConnectionStrings__$name=$value"
done

dotnet build --artifacts-path "$out" -v q -clp:ErrorsOnly
echo "Banco local confirmado nas cinco conexões. Subindo em https://127.0.0.1:44304"
ASPNETCORE_ENVIRONMENT=Development exec dotnet "$out/bin/UniqueServer/debug/UniqueServer.dll" --urls https://127.0.0.1:44304
