// Hook PreToolUse: impede que o Claude suba o backend ou rode `dotnet ef` contra o banco de produção.
// O appsettings.Development.json aponta para o servidor; só os user secrets levam ao banco local, e só em Development.
// Na dúvida (secrets ausentes ou ilegíveis), bloqueia. Nunca escreve as conexões na saída: elas contêm senha.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const CSPROJ = 'D:/Emanuel/Projetos/UniqueServer/UniqueServer/UniqueServer/UniqueServer.csproj';
const CONNECTIONS = ['ShardsConn', 'UserManagementConn', 'FinancialConn', 'InventoryConn', 'BookshelfConn'];
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1'];

const RUNS_BACKEND = [
  /\bdotnet(\.exe)?\b[^;|&\n]*\b(run|watch)\b/i,
  /\bdotnet(\.exe)?\b[^;|&\n]*UniqueServer\.dll\b/i,
  /(^|[;|&\n]|\bStart-Process\b)\s*["']?[^\s;|&]*UniqueServer\.exe\b/i,
];
const RUNS_EF = /\bdotnet(\.exe)?["']?\s+ef\b|\bdotnet-ef\b/i;

const hostsOf = (text) =>
  [...text.matchAll(/\b(?:Host|Server|Data Source)\s*=\s*([^;"'\s]+)/gi)]
    .flatMap((m) => m[1].split(','))
    .map((h) => h.toLowerCase().replace(/^tcp:/, '').replace(/^\[|\](:\d+)?$/g, ''))
    .map((h) => (h.split(':').length === 2 ? h.split(':')[0] : h));
const isLocal = (host) => LOCAL_HOSTS.includes(host);

function readSecrets() {
  const id = /<UserSecretsId>\s*([^<\s]+)/.exec(readFileSync(CSPROJ, 'utf8'))?.[1];
  if (!id) throw new Error('UserSecretsId não encontrado');
  const file = join(process.env.APPDATA ?? '', 'Microsoft', 'UserSecrets', id, 'secrets.json');
  return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
}

/**
 * Tira o corpo dos heredocs que são só texto (`cat > arquivo` ou `git commit`), para uma documentação que cite
 * `dotnet run` não ser bloqueada. Só com delimitador entre aspas (sem expansão) e sem pipe; os demais são conferidos.
 */
const withoutTextHeredocs = (command) =>
  command.replace(
    /^([ \t]*(?:cat|git commit)\b[^|\n]*<<-?[ \t]*(['"])(\w+)\2[^|\n]*)\n[\s\S]*?\n[ \t]*\3(?=\W|$)/gm,
    '$1',
  );

/** Devolve o motivo do bloqueio, ou null se o comando pode seguir. */
function check(rawCommand) {
  const command = withoutTextHeredocs(rawCommand);
  const runsBackend = RUNS_BACKEND.some((r) => r.test(command));
  if (!runsBackend && !RUNS_EF.test(command)) return null;

  if (/\buser-secrets\b[^;|&\n]*\b(set|clear|remove)\b/i.test(command))
    return 'o comando altera os user secrets e usa o banco na mesma chamada. Separe os dois.';

  // Fora de Development os user secrets são ignorados.
  const envs = [
    ...command.matchAll(/(?:(?:ASPNETCORE|DOTNET)_ENVIRONMENT["']?\s*[=,]|--environment[=\s])\s*["']?(\w+)/gi),
  ].map((m) => m[1]);
  if (!envs.length)
    envs.push(...[process.env.ASPNETCORE_ENVIRONMENT, process.env.DOTNET_ENVIRONMENT].filter(Boolean));
  if (envs.some((e) => e.toLowerCase() !== 'development'))
    return 'o ambiente não é Development, então os user secrets (banco local) seriam ignorados.';
  const usesLaunchProfile = /\b(run|watch)\b/i.test(command) && !/--no-launch-profile\b/i.test(command);
  if (runsBackend && !usesLaunchProfile && !envs.length)
    return 'sem o launch profile, defina ASPNETCORE_ENVIRONMENT=Development no mesmo comando.';

  if (hostsOf(command).some((h) => !isLocal(h))) return 'o comando informa um servidor de banco que não é local.';

  let secrets;
  try {
    secrets = readSecrets();
  } catch {
    return 'não consegui ler os user secrets do UniqueServer; sem eles o backend usa o banco de produção.';
  }
  const bad = CONNECTIONS.filter((name) => {
    // Variável de ambiente tem prioridade sobre os user secrets.
    const value =
      process.env[`ConnectionStrings__${name}`] ??
      secrets[`ConnectionStrings:${name}`] ??
      secrets.ConnectionStrings?.[name];
    const hosts = hostsOf(String(value ?? ''));
    return !hosts.length || !hosts.every(isLocal);
  });
  return bad.length ? `estas conexões não apontam para localhost: ${bad.join(', ')}.` : null;
}

const input = JSON.parse(readFileSync(0, 'utf8'));
const reason = check(String(input.tool_input?.command ?? ''));
if (reason) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason:
          `Bloqueado para proteger o banco de produção: ${reason} ` +
          'Não contorne este bloqueio nem altere os user secrets por conta própria: avise o usuário.',
      },
    }),
  );
}
