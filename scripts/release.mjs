// Lança uma versão nova do DictaFlow para todo mundo.
// Sobe o número da versão, gera o instalador e publica a release no GitHub.
// Quem já usa o app recebe sozinho: ele confere as releases ao abrir e a cada 4 horas.
//
// Uso (precisa do gh logado: `gh auth status`):
//   npm run release            correção        2.1.0 -> 2.1.1
//   npm run release -- minor   novidade        2.1.0 -> 2.2.0
//   npm run release -- major   mudança grande  2.1.0 -> 3.0.0
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const run = (cmd) => execSync(cmd, { stdio: 'inherit' });
const bump = process.argv[2] || 'patch';

if (!['patch', 'minor', 'major'].includes(bump)) {
  console.error(`Tipo de versão inválido: "${bump}". Use patch, minor ou major.`);
  process.exit(1);
}
if (execSync('git status --porcelain').toString().trim()) {
  console.error('Há mudanças sem commit. Faça o commit antes de lançar a versão.');
  process.exit(1);
}

run('npm run test:unit');
run(`npm version ${bump} -m "chore: versão %s"`);
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
run('npm run package');
run('git push --follow-tags');
// O app atualizado lê o latest.yml; o .blockmap deixa baixar só o que mudou.
// O nome DictaFlow-Setup.exe não pode mudar: o site e o README apontam para ele.
run(`gh release create v${version} dist-electron/DictaFlow-Setup.exe dist-electron/DictaFlow-Setup.exe.blockmap dist-electron/latest.yml --title "DictaFlow ${version}" --generate-notes --latest`);
console.log(`\nVersão ${version} publicada. Os apps instalados vão se atualizar sozinhos.`);
