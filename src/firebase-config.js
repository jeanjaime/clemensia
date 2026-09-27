/*
  Configuração do projeto Firebase.
  Onde achar: Console do Firebase -> Configurações do projeto -> Geral -> "Seus apps" -> Configuração do SDK.
  Essas chaves NÃO são secretas (vão para o navegador de qualquer jeito). Quem protege os dados
  são as regras em firestore.rules. Pode subir este arquivo para o GitHub sem problema.
*/
export const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};
