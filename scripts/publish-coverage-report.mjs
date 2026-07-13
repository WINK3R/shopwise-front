import { cpSync, existsSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const source = resolve('coverage/shopwise-front');
const destination = resolve('docs/rapport-tests-frontend');

if (!existsSync(resolve(source, 'index.html'))) {
  throw new Error('Rapport de couverture introuvable. Exécutez les tests avec --coverage.');
}

rmSync(destination, { recursive: true, force: true });
cpSync(source, destination, { recursive: true });

console.log(`Rapport publié dans ${destination}/index.html`);
