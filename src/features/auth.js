/* Login, logout, recuperação de senha e perfil do usuário */
import { browserLocalPersistence, browserSessionPersistence, onAuthStateChanged, sendPasswordResetEmail, setPersistence, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDocs, query, updateDoc, where } from 'firebase/firestore';
import { showToast } from '../components/ui.js';
import { startLiveData, stopLiveData } from '../data/live-data.js';
import { loadCrewData } from './crew-portal.js';
import { exitDemo } from './demo.js';
import { auth, db, staffCol } from '../firebase.js';
import { staffAvailColor, state } from '../state.js';
import { initials } from '../utils/format.js';

/* ---------------- Auth ---------------- */
document.getElementById('loginForm').addEventListener('submit', async (e)=>{
  e.preventDefault();
  const email = document.getElementById('loginEmail').value.trim();
  const pass = document.getElementById('loginPassword').value;
  const remember = document.getElementById('rememberMe').checked;
  const btn = document.getElementById('loginBtn');
  const errBox = document.getElementById('loginError');
  errBox.style.display = 'none';
  btn.disabled = true; btn.textContent = 'Signing in…';
  try{
    await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
    await signInWithEmailAndPassword(auth, email, pass);
  }catch(err){
    errBox.textContent = friendlyAuthError(err);
    errBox.style.display = 'block';
  }finally{
    btn.disabled = false; btn.textContent = 'Sign in';
  }
});
function friendlyAuthError(err){
  const code = (err && err.code) || '';
  if(code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) return 'Email or password is incorrect.';
  if(code.includes('too-many-requests')) return 'Too many attempts — try again in a bit.';
  if(code.includes('network')) return 'Network error, check your connection.';
  if(code.includes('api-key') || code.includes('invalid-api-key')) return 'Firebase config looks incomplete — fill in firebaseConfig at the top of the file.';
  return 'Could not sign in. Check your Firebase config is filled in.';
}
window.handleForgotPassword = async function(){
  const email = document.getElementById('loginEmail').value.trim();
  const errBox = document.getElementById('loginError');
  if(!email){
    errBox.textContent = 'Enter your email above first, then tap this again.';
    errBox.style.display = 'block';
    return;
  }
  try{
    await sendPasswordResetEmail(auth, email);
    errBox.style.display = 'none';
    showToast('Password reset email sent');
  }catch(err){
    errBox.textContent = friendlyAuthError(err);
    errBox.style.display = 'block';
  }
};
window.handleSignOut = function(){
  if(state.demoMode){ exitDemo(); return; }
  signOut(auth);
};

onAuthStateChanged(auth, async (user)=>{
  if(user){
    state.user = user;
    document.getElementById('landingScreen').style.display = 'none';
    document.getElementById('loginScreen').style.display = 'none';
    await loadStaffProfile(user);
    if(state.staffDoc && state.staffDoc.role === 'cleaner'){
      state.crewLang = state.staffDoc.language || 'es';
      document.getElementById('app').style.display = 'none';
      document.getElementById('crewApp').style.display = 'block';
      await loadCrewData();
    }else{
      document.getElementById('crewApp').style.display = 'none';
      document.getElementById('app').style.display = 'flex';
      startLiveData();
      navigateTo('dashboard');
    }
  }else{
    state.user = null;
    stopLiveData();
    if(state.demoMode) return;
    document.getElementById('app').style.display = 'none';
    document.getElementById('crewApp').style.display = 'none';
    document.getElementById('loginScreen').style.display = 'none';
    document.getElementById('landingScreen').style.display = 'flex';
  }
});

window.showLoginFromLanding = function(){
  document.getElementById('landingScreen').style.display = 'none';
  document.getElementById('loginScreen').style.display = 'flex';
};
window.showLandingFromLogin = function(){
  document.getElementById('loginScreen').style.display = 'none';
  document.getElementById('landingScreen').style.display = 'flex';
};

async function loadStaffProfile(user){
  try{
    const snap = await getDocs(query(staffCol, where('email','==',user.email)));
    if(!snap.empty){
      const d = snap.docs[0];
      state.staffDoc = { id:d.id, ...d.data() };
    }else{
      state.staffDoc = { id:null, name:user.email, role:'team', color:'#7E98A3' };
    }
  }catch(e){
    state.staffDoc = { id:null, name:user.email, role:'team', color:'#7E98A3' };
  }
  const av = document.getElementById('userAvatar');
  av.textContent = initials(state.staffDoc.name);
  av.style.background = staffAvailColor(state.staffDoc);
  document.getElementById('userName').textContent = state.staffDoc.name;
  document.getElementById('userRole').textContent = state.staffDoc.role || 'team';
  applyDarkModePreference(state.staffDoc.darkMode);
}
function applyDarkModePreference(isDark){
  state.darkMode = !!isDark;
  document.documentElement.setAttribute('data-theme', state.darkMode ? 'dark' : 'light');
}
window.toggleDarkMode = async function(isDark){
  applyDarkModePreference(isDark);
  if(state.demoMode){
    if(state.staffDoc) state.staffDoc.darkMode = isDark;
    return;
  }
  if(!state.staffDoc || !state.staffDoc.id) return;
  try{ await updateDoc(doc(db,'staff',state.staffDoc.id), { darkMode: isDark }); }
  catch(e){ console.error('dark mode save', e); }
};


export { applyDarkModePreference };
