/*
  Cria uma empresa nova + a conta do owner dela (só vocês rodam isto, nunca vai para o site).

  Uso:
    npm run create-company -- --company "Nome da Empresa" --name "Nome do Owner" --email owner@email.com --password senha123

  Precisa da chave de serviço do Firebase em scripts/service-account.json:
    Console do Firebase → Configurações do projeto → Contas de serviço → "Gerar nova chave privada".
    Esse arquivo é SECRETO (dá acesso total ao banco). Ele está no .gitignore; nunca suba para o GitHub.

  Se o e-mail já tiver login no Firebase Auth, a conta existente é usada (a senha não muda).
*/
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

const { values: args } = parseArgs({
  options: {
    company: { type: 'string' },
    name: { type: 'string' },
    email: { type: 'string' },
    password: { type: 'string' }
  }
});
if(!args.company || !args.name || !args.email){
  console.error('Faltou argumento. Exemplo:\n  npm run create-company -- --company "Minha Empresa" --name "Maria" --email maria@email.com --password senha123');
  process.exit(1);
}

const keyPath = new URL('./service-account.json', import.meta.url);
let serviceAccount;
try{ serviceAccount = JSON.parse(readFileSync(keyPath, 'utf8')); }
catch{
  console.error('Não achei scripts/service-account.json. Veja as instruções no topo deste arquivo.');
  process.exit(1);
}
initializeApp({ credential: cert(serviceAccount) });
const auth = getAuth();
const db = getFirestore();

// 1. Login do owner
let user;
try{
  user = await auth.getUserByEmail(args.email);
  console.log(`Login já existia para ${args.email}, usando ele.`);
}catch(e){
  if(e.code !== 'auth/user-not-found') throw e;
  if(!args.password || args.password.length < 6){
    console.error('Informe --password com pelo menos 6 caracteres para criar o login.');
    process.exit(1);
  }
  user = await auth.createUser({ email: args.email, password: args.password, displayName: args.name });
  console.log(`Login criado para ${args.email}.`);
}

const existing = await db.doc(`users/${user.uid}`).get();
if(existing.exists){
  console.error(`Esse login já pertence à empresa ${existing.data().companyId}. Nada foi alterado.`);
  process.exit(1);
}

// 2. Empresa, cadastro do owner na equipe e o vínculo login → empresa
const companyRef = db.collection('companies').doc();
const staffRef = companyRef.collection('staff').doc();
const batch = db.batch();
batch.set(companyRef, { name: args.company, createdAt: FieldValue.serverTimestamp() });
batch.set(staffRef, { name: args.name, email: args.email, role: 'owner', uid: user.uid, active: true, color: '#B4633F', experienceLevel: 'senior' });
batch.set(db.doc(`users/${user.uid}`), { companyId: companyRef.id, staffId: staffRef.id, role: 'owner', email: args.email });
await batch.commit();

console.log(`\nPronto! Empresa "${args.company}" (id ${companyRef.id}).`);
console.log(`${args.name} já pode entrar no app com ${args.email} e cadastrar a equipe na aba Staff.`);
