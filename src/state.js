/* Estado global do app, status (tags) padrão, cores e traduções do portal da equipe */
import { escapeHtml, startOfWeek } from './utils/format.js';

/* ---------------- State ---------------- */
function sessionData(){
  return {
    staffDoc: null,
    staff: [], clients: [], properties: [], tags: [], discounts: [],
    taxRate: 0, taxName: '', optionsMenuSettings: null,
    weekJobs: [], dayJobs: [], dayTasks: [], monthJobs: [], listJobs: [],
    dashboardStats: null, clientDetailId: null,
    jobNotes: [], customerNotes: [], _viewedJob: null,
    crewJobsToday: [], crewTipsWeek: 0, payroll: null,
    demoMode: false, demoJobs: [], demoTasks: [], demoNotes: [], demoDiscounts: [], demoPayroll: null
  };
}

const state = {
  user: null,
  unsub: { staff: null, clients: null, properties: null, jobs: null, tags: null, tax: null, discounts: null, optionsMenu: null },
  ...sessionData(),

  // UI preferences
  darkMode: false, crewLang: 'es', activeNotesTab: 'appointment', _clientSearch: '',
  scheduleView: 'day', scheduleColorMode: 'status', dayDate: new Date(), weekStart: startOfWeek(new Date()),

  // Scratch state for open forms/modals
  _jobFormSelectedStaff: [], _jobFormEditingId: null, _jobFormExtraItems: [],
  _noteFormPhotos: [], _crewModalCache: null, _importRows: [], _clientModalOnSaved: null
};

function resetSessionState(){ Object.assign(state, sessionData()); }

const DEFAULT_TAGS = [
  { name:'Active', text:'#1B7E3F', bg:'#E3F7EB' },
  { name:'Cancelled (Cancellation Fee)', text:'#B8281E', bg:'#FAE6E5' },
  { name:'Cancelled (team paid)', text:'#B4223B', bg:'#F9E6E9' },
  { name:'Completed', text:'#1E5EB8', bg:'#E6EEFA' },
  { name:'Skipped', text:'#916B12', bg:'#F8EDD3' },
  { name:'Standby', text:'#C36513', bg:'#FBEADB' },
  { name:'New Customer', text:'#7330B5', bg:'#F0E8F8' },
  { name:'Important (Pay attention)', text:'#1F1F1F', bg:'#E6E6E6' },
  { name:'TRAINEE', text:'#157A84', bg:'#DEF5F7' },
  { name:'Cleaner Off', text:'#2D37A9', bg:'#E8E9F8' },
  { name:'Overbooked', text:'#A92DA9', bg:'#F8E8F8' },
  { name:'Re-Clean', text:'#B81E6B', bg:'#FAE6F0' },
  { name:'Needs one more person', text:'#457920', bg:'#E9F5E0' },
  { name:'Set Up Client', text:'#616161', bg:'#EBEBEB' }
];
function tagsWithIds(){
  return DEFAULT_TAGS.map((t,i)=>({ id:'tag-default-'+i, ...t }));
}
function findTag(tagId){
  return state.tags.find(t=>t.id===tagId);
}
function findTagByName(name){
  return state.tags.find(t=>t.name===name);
}
function activeTagId(){
  const t = findTagByName('Active');
  return t ? t.id : (state.tags[0] ? state.tags[0].id : '');
}
function completedTagId(){
  const t = findTagByName('Completed');
  return t ? t.id : null;
}
function tagBadge(tagId){
  const t = findTag(tagId);
  if(!t) return '';
  return `<span class="badge" style="background:${t.bg};color:${t.text};">${escapeHtml(t.name)}</span>`;
}

const STAFF_COLORS = ['#C17B82', '#56705F', '#B98D4B', '#7A5C7E', '#B4633F', '#5C8074', '#6E7FA3', '#2E3D34'];
const EXPERIENCE_LEVELS = [
  { value:'senior', label:'Senior', color:'#2E9E4F' },
  { value:'junior', label:'Junior', color:'#2D72D9' },
  { value:'intern', label:'Intern', color:'#E0A400' },
  { value:'trainee', label:'Trainee', color:'#D93B3B' }
];
const OFFICE_STAFF_COLOR = '#7B3FD9';
function experienceInfo(level){
  return EXPERIENCE_LEVELS.find(e=>e.value===level) || EXPERIENCE_LEVELS[1];
}
function isOfficeRole(role){
  return role==='owner' || role==='office manager';
}
function staffAvailColor(s){
  return isOfficeRole(s.role) ? OFFICE_STAFF_COLOR : experienceInfo(s.experienceLevel).color;
}

const TRANSLATIONS = {
  en: {
    greeting: n => `Hi, ${n}`, today: 'Today', noJobs: 'No jobs today', noJobsDesc: 'Enjoy the day off.',
    markComplete: 'Mark complete', completed: 'Completed', addTip: '+ Add tip', tip: 'Tip',
    tipSaved: 'Tip saved', tipsToday: "Today's tips", tipsWeek: 'Tips this week',
    nextPayday: 'Next payday', signOut: 'Sign out', enterTip: 'Enter tip amount ($)',
    bd: 'bd', ba: 'ba', sqft: 'sqft', noSizeDetails: 'No size details yet',
    petsNone: 'Pets: none noted', petsLabel: 'Pets', dog: 'dog', dogs: 'dogs', cat: 'cat', cats: 'cats',
    vacuumOurs: 'Vacuum: bring ours', vacuumClient: "Vacuum: use client's", goodCond: 'good condition', badCond: 'poor condition', corded: 'corded', battery: 'battery'
  },
  es: {
    greeting: n => `Hola, ${n}`, today: 'Hoy', noJobs: 'No tienes trabajos hoy', noJobsDesc: 'Disfruta tu día libre.',
    markComplete: 'Marcar como terminado', completed: 'Terminado', addTip: '+ Agregar propina', tip: 'Propina',
    tipSaved: 'Propina guardada', tipsToday: 'Propinas de hoy', tipsWeek: 'Propinas esta semana',
    nextPayday: 'Próximo pago', signOut: 'Cerrar sesión', enterTip: 'Ingresa el monto de la propina ($)',
    bd: 'hab', ba: 'baños', sqft: 'pies²', noSizeDetails: 'Aún sin detalles de tamaño',
    petsNone: 'Mascotas: ninguna registrada', petsLabel: 'Mascotas', dog: 'perro', dogs: 'perros', cat: 'gato', cats: 'gatos',
    vacuumOurs: 'Aspiradora: traer la nuestra', vacuumClient: 'Aspiradora: usar la del cliente', goodCond: 'buena condición', badCond: 'mala condición', corded: 'con cable', battery: 'con batería'
  },
  pt: {
    greeting: n => `Oi, ${n}`, today: 'Hoje', noJobs: 'Sem trabalhos hoje', noJobsDesc: 'Aproveite o dia de folga.',
    markComplete: 'Marcar como concluído', completed: 'Concluído', addTip: '+ Adicionar gorjeta', tip: 'Gorjeta',
    tipSaved: 'Gorjeta salva', tipsToday: 'Gorjetas de hoje', tipsWeek: 'Gorjetas da semana',
    nextPayday: 'Próximo pagamento', signOut: 'Sair', enterTip: 'Digite o valor da gorjeta ($)',
    bd: 'qts', ba: 'banh', sqft: 'pés²', noSizeDetails: 'Ainda sem detalhes de tamanho',
    petsNone: 'Animais: nenhum registrado', petsLabel: 'Animais', dog: 'cachorro', dogs: 'cachorros', cat: 'gato', cats: 'gatos',
    vacuumOurs: 'Aspirador: trazer o nosso', vacuumClient: 'Aspirador: usar o do cliente', goodCond: 'boa condição', badCond: 'má condição', corded: 'com fio', battery: 'com bateria'
  }
};
function T(){ return TRANSLATIONS[state.crewLang] || TRANSLATIONS.es; }

export { DEFAULT_TAGS, EXPERIENCE_LEVELS, STAFF_COLORS, T, TRANSLATIONS, activeTagId, completedTagId, experienceInfo, findTag, isOfficeRole, resetSessionState, staffAvailColor, state, tagBadge, tagsWithIds };
