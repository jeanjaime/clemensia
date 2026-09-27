/* Login, logout, recuperação de senha e perfil do usuário */
import { browserLocalPersistence, browserSessionPersistence, onAuthStateChanged, sendPasswordResetEmail, setPersistence, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDocs, query, updateDoc, where } from 'firebase/firestore';
import { showScreen, showToast } from '../components/ui.js';
import { startLiveData, stopLiveData } from '../data/live-data.js';
import { loadCrewData } from './crew-portal.js';
import { exitDemo } from './demo.js';
import { auth, db, staffCol } from '../firebase.js';
import { resetSessionState, staffAvailColor, state } from '../state.js';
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
    showScreen(null);
    await loadStaffProfile(user);
    if(state.staffDoc.role === 'cleaner'){
      state.crewLang = state.staffDoc.language || 'es';
      showScreen('crew');
      await loadCrewData();
    }else{
      renderUserChip();
      showScreen('app');
      startLiveData();
      navigateTo('dashboard');
    }
  }else{
    state.user = null;
    stopLiveData();
    if(state.demoMode) return;
    resetSessionState();
    showScreen('landing');
  }
});

window.showLoginFromLanding = function(){ showScreen('login'); };
window.showLandingFromLogin = function(){ showScreen('landing'); };

async function loadStaffProfile(user){
  const fallback = { id:null, name:user.email, role:'team', color:'#7E98A3' };
  try{
    const snap = await getDocs(query(staffCol, where('email','==',user.email)));
    state.staffDoc = snap.empty ? fallback : { id:snap.docs[0].id, ...snap.docs[0].data() };
  }catch(e){
    console.error('staff profile', e);
    state.staffDoc = fallback;
  }
  applyDarkModePreference(state.staffDoc.darkMode);
}
function renderUserChip(){
  const s = state.staffDoc;
  const av = document.getElementById('userAvatar');
  av.textContent = initials(s.name);
  av.style.background = staffAvailColor(s);
  document.getElementById('userName').textContent = s.name;
  document.getElementById('userRole').textContent = s.role || 'team';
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


export { applyDarkModePreference, renderUserChip };
