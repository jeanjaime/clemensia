/* Login, logout, recuperação de senha e perfil do usuário */
import { browserLocalPersistence, browserSessionPersistence, onAuthStateChanged, sendPasswordResetEmail, setPersistence, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { getDoc, updateDoc } from 'firebase/firestore';
import { showScreen, showToast } from '../components/ui.js';
import { startLiveData, stopLiveData } from '../data/live-data.js';
import { loadCrewData } from './crew-portal.js';
import { exitDemo } from './demo.js';
import { auth, cdoc, useCompany, userDoc } from '../firebase.js';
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

let pendingLoginError = null;
onAuthStateChanged(auth, async (user)=>{
  if(user){
    state.user = user;
    showScreen(null);
    const linked = await loadStaffProfile(user);
    if(!linked){
      pendingLoginError = 'This account is not linked to a company, or it was deactivated. Ask your company owner.';
      await signOut(auth);
      return;
    }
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
    if(pendingLoginError){
      showScreen('login');
      const errBox = document.getElementById('loginError');
      errBox.textContent = pendingLoginError;
      errBox.style.display = 'block';
      pendingLoginError = null;
    }else{
      showScreen('landing');
    }
  }
});

window.showLoginFromLanding = function(){ showScreen('login'); };
window.showLandingFromLogin = function(){ showScreen('landing'); };

/* users/{uid} says which company this login belongs to and its role (the database rules trust only
   that doc). The staff doc inside the company holds name, color, language... Returns false if not linked. */
async function loadStaffProfile(user){
  // Timeout so an unreachable Firestore can't leave the screen blank forever
  const withTimeout = p => Promise.race([p, new Promise((_, reject)=>setTimeout(()=>reject(new Error('Firestore did not respond')), 8000))]);
  try{
    const memberSnap = await withTimeout(getDoc(userDoc(user.uid)));
    if(!memberSnap.exists()) return false;
    const member = memberSnap.data();
    useCompany(member.companyId);
    let staff = {};
    if(member.staffId){
      const staffSnap = await withTimeout(getDoc(cdoc('staff', member.staffId)));
      if(staffSnap.exists()) staff = staffSnap.data();
    }
    state.staffDoc = { name:user.email, color:'#7E98A3', ...staff, id:member.staffId || null, role:member.role };
  }catch(e){
    console.error('staff profile', e);
    return false;
  }
  applyDarkModePreference(state.staffDoc.darkMode);
  return true;
}
/* Owners manage people and company settings; office managers run the day-to-day. */
function canManage(){
  return state.demoMode || state.staffDoc?.role === 'owner';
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
  try{ await updateDoc(cdoc('staff',state.staffDoc.id), { darkMode: isDark }); }
  catch(e){ console.error('dark mode save', e); }
};


export { applyDarkModePreference, canManage, renderUserChip };
