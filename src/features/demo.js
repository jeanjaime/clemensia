/* Modo demonstração (dados de exemplo, sem Firebase) */
import { showToast } from '../components/ui.js';
import { loadDashboardStats } from '../data/live-data.js';
import { DEFAULT_OPTIONS_MENU_SETTINGS } from './appointments/job-actions.js';
import { applyDarkModePreference } from './auth.js';
import { loadCrewData } from './crew-portal.js';
import { loadScheduleView } from './schedule/schedule.js';
import { staffAvailColor, state, tagsWithIds } from '../state.js';
import { addDays, initials, toISO } from '../utils/format.js';

/* ---------------- Demo mode (no Firebase needed) ---------------- */
function buildDemoData(){
  const today = new Date();
  const iso = d => toISO(d);

  const staff = [
    { id:"demo-staff-1", name:"Ana Flavia", role:"office manager", color:"#56705F", active:true, language:null },
    { id:"demo-staff-2", name:"Ariely Carvalho", role:"office manager", color:"#B98D4B", active:true, language:null },
    { id:"demo-staff-3", name:"Ellen Cruz", role:"office manager", color:"#7A5C7E", active:true, language:null },
    { id:"demo-staff-4", name:"Jonathan Berger", role:"owner", color:"#B4633F", active:true, language:null },
    { id:"demo-staff-5", name:"Julia Delgado", role:"office manager", color:"#5C8074", active:true, language:null },
    { id:"demo-staff-6", name:"Larissa Gabriela", role:"office manager", color:"#6E7FA3", active:true, language:null },
    { id:"demo-staff-7", name:"Lucas Camilo Fortunato", role:"office manager", color:"#2E3D34", active:true, language:null },
    { id:"demo-staff-8", name:"Rebecca Alvarenga", role:"office manager", color:"#C17B82", active:true, language:null },
    { id:"demo-staff-9", name:"Rony Braz", role:"office manager", color:"#56705F", active:true, language:null },
    { id:"demo-staff-10", name:"Ana Piedra", role:"cleaner", color:"#C17B82", active:true, language:"es" },
    { id:"demo-staff-11", name:"Analu Guachun", role:"cleaner", color:"#56705F", active:true, language:"es" },
    { id:"demo-staff-12", name:"Bela Unaucho", role:"cleaner", color:"#B98D4B", active:true, language:"es" },
    { id:"demo-staff-13", name:"Brenda Paxtor", role:"cleaner", color:"#7A5C7E", active:true, language:"es" },
    { id:"demo-staff-14", name:"Carolina Alvarez", role:"cleaner", color:"#B4633F", active:true, language:"es" },
    { id:"demo-staff-15", name:"Cindy Riascos", role:"cleaner", color:"#5C8074", active:true, language:"es" },
    { id:"demo-staff-16", name:"Cristina Lasso", role:"cleaner", color:"#6E7FA3", active:true, language:"es" },
    { id:"demo-staff-17", name:"Dayana Chuqui", role:"cleaner", color:"#2E3D34", active:true, language:"es" },
    { id:"demo-staff-18", name:"Delia Duchitanga", role:"cleaner", color:"#C17B82", active:true, language:"es" },
    { id:"demo-staff-19", name:"Erika Tigselema", role:"cleaner", color:"#56705F", active:true, language:"es" },
    { id:"demo-staff-20", name:"Evelyn Pelaez", role:"cleaner", color:"#B98D4B", active:true, language:"es" },
    { id:"demo-staff-21", name:"Fernanda Maza", role:"cleaner", color:"#7A5C7E", active:true, language:"es" },
    { id:"demo-staff-22", name:"Flor Rengel", role:"cleaner", color:"#B4633F", active:true, language:"es" },
    { id:"demo-staff-23", name:"Francis Carolina", role:"cleaner", color:"#5C8074", active:true, language:"es" },
    { id:"demo-staff-24", name:"Geomayra Chango", role:"cleaner", color:"#6E7FA3", active:true, language:"es" },
    { id:"demo-staff-25", name:"Hilda Salvador", role:"cleaner", color:"#2E3D34", active:true, language:"es" },
    { id:"demo-staff-26", name:"Jen Quishpi", role:"cleaner", color:"#C17B82", active:true, language:"es" },
    { id:"demo-staff-27", name:"Jennifer Lopez", role:"cleaner", color:"#56705F", active:true, language:"es" },
    { id:"demo-staff-28", name:"Joselyne Villagomez", role:"cleaner", color:"#B98D4B", active:true, language:"es" },
    { id:"demo-staff-29", name:"Karla Montaño", role:"cleaner", color:"#7A5C7E", active:true, language:"es" },
    { id:"demo-staff-30", name:"Liliana Tigre", role:"cleaner", color:"#B4633F", active:true, language:"es" },
    { id:"demo-staff-31", name:"Lucia Morocho", role:"cleaner", color:"#5C8074", active:true, language:"es" },
    { id:"demo-staff-32", name:"Madeleine Moraes", role:"cleaner", color:"#6E7FA3", active:true, language:"es" },
    { id:"demo-staff-33", name:"Maria Narcisa", role:"cleaner", color:"#2E3D34", active:true, language:"es" },
    { id:"demo-staff-34", name:"Mariana Panama", role:"cleaner", color:"#C17B82", active:true, language:"es" },
    { id:"demo-staff-35", name:"Maricela Rocano", role:"cleaner", color:"#56705F", active:true, language:"es" },
    { id:"demo-staff-36", name:"Maruja Tigse", role:"cleaner", color:"#B98D4B", active:true, language:"es" },
    { id:"demo-staff-37", name:"Mercedes Lumisaca", role:"cleaner", color:"#7A5C7E", active:true, language:"es" },
    { id:"demo-staff-38", name:"Micaela Cuenca", role:"cleaner", color:"#B4633F", active:true, language:"es" },
    { id:"demo-staff-39", name:"Milaides Arnedo", role:"cleaner", color:"#5C8074", active:true, language:"es" },
    { id:"demo-staff-40", name:"Nancy Riofrio", role:"cleaner", color:"#6E7FA3", active:true, language:"es" },
    { id:"demo-staff-41", name:"Rosa Mora", role:"cleaner", color:"#2E3D34", active:true, language:"es" },
    { id:"demo-staff-42", name:"Ruth Guaman", role:"cleaner", color:"#C17B82", active:true, language:"es" },
    { id:"demo-staff-43", name:"Samaria Verdin", role:"cleaner", color:"#56705F", active:true, language:"es" },
    { id:"demo-staff-44", name:"Sonia Pelaez", role:"cleaner", color:"#B98D4B", active:true, language:"es" },
    { id:"demo-staff-45", name:"Thalia Guaminga", role:"cleaner", color:"#7A5C7E", active:true, language:"es" },
    { id:"demo-staff-46", name:"Vanessa Guzman", role:"cleaner", color:"#B4633F", active:true, language:"es" }
  ];
const clients = [
    { id:"demo-client-real-1", name:"Mrs. Bern", phone:"", email:"", status:"inactive", notes:"One-time Customer. Last clean 03/24/2026." },
    { id:"demo-client-real-2", name:"Diego Alcaino", phone:"", email:"", status:"inactive", notes:"Former Customer. Last clean 08/19/2022." },
    { id:"demo-client-real-3", name:"Nicolette & Christian Gangitano", phone:"+14154974030", email:"cgangita@gmail.com", status:"inactive", notes:"Former Customer. Last clean 09/26/2023." },
    { id:"demo-client-real-4", name:"Frank Anello", phone:"", email:"", status:"inactive", notes:"One-time Customer. Last clean 04/03/2023." },
    { id:"demo-client-real-5", name:"Eduardo Office", phone:"", email:"", status:"inactive", notes:"Former Customer. Last clean 12/07/2022." },
    { id:"demo-client-real-6", name:"Sophia Sunwoo", phone:"+12012819663", email:"sophiasunwoo@gmail.com", status:"inactive", notes:"One-time Customer. Last clean 07/30/2025." },
    { id:"demo-client-real-7", name:"Addie Smith", phone:"+13472514827", email:"addiefsmith@gmail.com", status:"inactive", notes:"Former Customer. Last clean 05/18/2023." },
    { id:"demo-client-real-8", name:"Jeannine Rudolph", phone:"+19175147553", email:"jrudolph@lraconsulting.com", status:"inactive", notes:"One-time Customer. Last clean 05/11/2023." },
    { id:"demo-client-real-9", name:"Eric Shi's Friend", phone:"+19178384384", email:"", status:"inactive", notes:"One-time Customer. Last clean 12/08/2023." },
    { id:"demo-client-real-10", name:"315 east 80th", phone:"", email:"", status:"inactive", notes:"Former Customer. Last clean 09/10/2025." },
    { id:"demo-client-real-11", name:"DAISY RAMIREZ", phone:"+16469190091", email:"daisyirez@gmail.com", status:"inactive", notes:"One-time Customer. Last clean 08/09/2024." },
    { id:"demo-client-real-12", name:"Yu Kumamaru", phone:"+19296742390", email:"ysasaki17@gmail.com", status:"inactive", notes:"One-time Customer. Last clean 04/22/2024." },
    { id:"demo-client-real-13", name:"Nerea Hernando", phone:"+19176573645", email:"nhernandof@gmail.com", status:"inactive", notes:"One-time Customer. Last clean 05/11/2024." },
    { id:"demo-client-real-14", name:"Siobhan McCaul", phone:"+19149162491", email:"siobhan.mccaul@yahoo.ie", status:"inactive", notes:"One-time Customer. Last clean 02/24/2025." },
    { id:"demo-client-real-15", name:"Sophia turco", phone:"+17543329660", email:"sophiaturco88@gmail.com", status:"inactive", notes:"One-time Customer. Last clean 11/25/2024." },
    { id:"demo-client-real-16", name:"Kim Le", phone:"+19296963451", email:"kimlegeyt@gmail.com", status:"inactive", notes:"One-time Customer. Last clean 02/09/2026." },
    { id:"demo-client-real-17", name:"Ben Rubin", phone:"+19145009296", email:"benrubin24@gmail.com", status:"inactive", notes:"One-time Customer. Last clean 03/29/2025." },
    { id:"demo-client-real-18", name:"Kenny Porpora", phone:"+14803815633", email:"wozels1102@gmail.com", status:"inactive", notes:"One-time Customer. Last clean 06/19/2025." },
    { id:"demo-client-real-19", name:"David Schachter", phone:"+19177243499", email:"dsch4ch@gmail.com", status:"inactive", notes:"Former Customer. Last clean 09/25/2025." },
    { id:"demo-client-real-20", name:"Emily Clark", phone:"+19782909961", email:"emilykclark1@gmail.com", status:"inactive", notes:"One-time Customer. Last clean 07/28/2025." },
    { id:"demo-client-real-21", name:"Varun Rajan", phone:"+14802965444", email:"varun.p.rajan@gmail.com", status:"inactive", notes:"One-time Customer. Last clean 03/21/2026." },
    { id:"demo-client-real-22", name:"Lloyd Harrell", phone:"+16092403992", email:"lloyd.harrell@gmail.com", status:"inactive", notes:"One-time Customer. Last clean 07/25/2025." },
    { id:"demo-client-real-23", name:"Lauren Ringdahl", phone:"+15088734869", email:"laurenringdahl@gmail.com", status:"inactive", notes:"One-time Customer. Last clean 10/29/2025." },
    { id:"demo-client-real-24", name:"Jason Paz", phone:"+12038588537", email:"jmpaz1993@gmail.com", status:"inactive", notes:"One-time Customer. Last clean 03/03/2026." }
  ];
const properties = [
    { id:"demo-prop-real-1", clientId:"demo-client-real-1", label:"Service address", address:"7207 Bergen court Brooklyn Ny 11234", city:"", state:"NY", zip:"", bedrooms:0, bathrooms:0, sqft:0, accessNotes:"" },
    { id:"demo-prop-real-2", clientId:"demo-client-real-2", label:"Service address", address:"160 W 16th St NY New York 10011", city:"", state:"NY", zip:"", bedrooms:0, bathrooms:0, sqft:0, accessNotes:"" },
    { id:"demo-prop-real-3", clientId:"demo-client-real-3", label:"Service address", address:"117 West 123rd Street New York NY 10027", city:"", state:"NY", zip:"", bedrooms:0, bathrooms:0, sqft:0, accessNotes:"" },
    { id:"demo-prop-real-4", clientId:"demo-client-real-4", label:"Service address", address:"221 East 11th Street 3CD New York NY 10003", city:"", state:"NY", zip:"", bedrooms:0, bathrooms:0, sqft:0, accessNotes:"" },
    { id:"demo-prop-real-5", clientId:"demo-client-real-5", label:"Service address", address:"12 East 33rd Street Floor 8/ Piso 8 New York NY 10016", city:"", state:"NY", zip:"", bedrooms:0, bathrooms:0, sqft:0, accessNotes:"" },
    { id:"demo-prop-real-6", clientId:"demo-client-real-6", label:"Service address", address:"137 Bayard Street Brooklyn NY 11222", city:"", state:"NY", zip:"", bedrooms:0, bathrooms:0, sqft:0, accessNotes:"" },
    { id:"demo-prop-real-7", clientId:"demo-client-real-7", label:"Service address", address:"30 Washington Street APT 3M Brooklyn NY 11201", city:"", state:"NY", zip:"", bedrooms:0, bathrooms:0, sqft:0, accessNotes:"" },
    { id:"demo-prop-real-8", clientId:"demo-client-real-8", label:"Service address", address:"119 Fulton St 6A New York Ny 10038", city:"", state:"NY", zip:"", bedrooms:0, bathrooms:0, sqft:0, accessNotes:"" },
    { id:"demo-prop-real-9", clientId:"demo-client-real-9", label:"Service address", address:"351 West 48th Street Apt 1C New York NY 10036", city:"", state:"NY", zip:"", bedrooms:0, bathrooms:0, sqft:0, accessNotes:"" },
    { id:"demo-prop-real-10", clientId:"demo-client-real-10", label:"Service address", address:"315 East 80th Street New York NY 10075", city:"", state:"NY", zip:"", bedrooms:0, bathrooms:0, sqft:0, accessNotes:"" },
    { id:"demo-prop-real-11", clientId:"demo-client-real-11", label:"Service address", address:"33 Eagle Street Apt 4E Brooklyn NY 11222", city:"", state:"NY", zip:"", bedrooms:0, bathrooms:0, sqft:0, accessNotes:"" },
    { id:"demo-prop-real-12", clientId:"demo-client-real-12", label:"Service address", address:"5-19 Borden Avenue Apt# 8K Long Island City NY 11101", city:"", state:"NY", zip:"", bedrooms:0, bathrooms:0, sqft:0, accessNotes:"" },
    { id:"demo-prop-real-13", clientId:"demo-client-real-13", label:"Service address", address:"120 riverside boulevard Apt 8N New York NY 10069", city:"", state:"NY", zip:"", bedrooms:0, bathrooms:0, sqft:0, accessNotes:"" },
    { id:"demo-prop-real-14", clientId:"demo-client-real-14", label:"Service address", address:"306 West 48th New York City NY 10036", city:"", state:"NY", zip:"", bedrooms:0, bathrooms:0, sqft:0, accessNotes:"" },
    { id:"demo-prop-real-15", clientId:"demo-client-real-15", label:"Service address", address:"300 west 30th street New york NY 10001", city:"", state:"NY", zip:"", bedrooms:0, bathrooms:0, sqft:0, accessNotes:"" },
    { id:"demo-prop-real-16", clientId:"demo-client-real-16", label:"Service address", address:"1-15 57th Ave 4921 Queens NY 11101", city:"", state:"NY", zip:"", bedrooms:0, bathrooms:0, sqft:0, accessNotes:"" },
    { id:"demo-prop-real-17", clientId:"demo-client-real-17", label:"Service address", address:"401 2nd Ave New York NY 10010", city:"", state:"NY", zip:"", bedrooms:0, bathrooms:0, sqft:0, accessNotes:"" },
    { id:"demo-prop-real-18", clientId:"demo-client-real-18", label:"Service address", address:"111 Lawrence Street Brooklyn NY 11201", city:"", state:"NY", zip:"", bedrooms:0, bathrooms:0, sqft:0, accessNotes:"" },
    { id:"demo-prop-real-19", clientId:"demo-client-real-19", label:"Service address", address:"227 West Street Apt 1826 Brooklyn NY 11222", city:"", state:"NY", zip:"", bedrooms:0, bathrooms:0, sqft:0, accessNotes:"" },
    { id:"demo-prop-real-20", clientId:"demo-client-real-20", label:"Service address", address:"126 Rivington St New York NY 10002", city:"", state:"NY", zip:"", bedrooms:0, bathrooms:0, sqft:0, accessNotes:"" },
    { id:"demo-prop-real-21", clientId:"demo-client-real-21", label:"Service address", address:"40-04 34th Ave Long Island City NY 11101", city:"", state:"NY", zip:"", bedrooms:0, bathrooms:0, sqft:0, accessNotes:"" },
    { id:"demo-prop-real-22", clientId:"demo-client-real-22", label:"Service address", address:"2117 31st ave ASTORIA NY 11106", city:"", state:"NY", zip:"", bedrooms:0, bathrooms:0, sqft:0, accessNotes:"" },
    { id:"demo-prop-real-23", clientId:"demo-client-real-23", label:"Service address", address:"67 Kingston Ave Brooklyn NY 11213", city:"", state:"NY", zip:"", bedrooms:0, bathrooms:0, sqft:0, accessNotes:"" },
    { id:"demo-prop-real-24", clientId:"demo-client-real-24", label:"Service address", address:"32-12 46th Street Astoria NY 11103", city:"", state:"NY", zip:"", bedrooms:0, bathrooms:0, sqft:0, accessNotes:"" }
  ];
const jobs = [
    { id:"demo-job-real-1", clientId:"demo-client-real-1", propertyId:"demo-prop-real-1", date:"2026-08-20", startTime:"08:00", endTime:"10:00", serviceType:"Deep Cleaning", staffIds:["demo-staff-41"], price:140, status:"scheduled", tip:null, notes:"" },
    { id:"demo-job-real-2", clientId:"demo-client-real-2", propertyId:"demo-prop-real-2", date:"2026-08-20", startTime:"09:00", endTime:"11:30", serviceType:"Move In/Out Cleaning", staffIds:["demo-staff-21"], price:180, status:"scheduled", tip:null, notes:"" },
    { id:"demo-job-real-3", clientId:"demo-client-real-3", propertyId:"demo-prop-real-3", date:"2026-08-20", startTime:"09:30", endTime:"12:00", serviceType:"Regular Cleaning", staffIds:["demo-staff-29", "demo-staff-30"], price:260, status:"scheduled", tip:null, notes:"" },
    { id:"demo-job-real-4", clientId:"demo-client-real-4", propertyId:"demo-prop-real-4", date:"2026-08-20", startTime:"10:00", endTime:"12:00", serviceType:"Deep Cleaning", staffIds:["demo-staff-15"], price:130, status:"scheduled", tip:null, notes:"" },
    { id:"demo-job-real-5", clientId:"demo-client-real-5", propertyId:"demo-prop-real-5", date:"2026-08-20", startTime:"13:00", endTime:"15:00", serviceType:"Move In/Out Cleaning", staffIds:["demo-staff-17"], price:150, status:"scheduled", tip:null, notes:"" },
    { id:"demo-job-real-6", clientId:"demo-client-real-6", propertyId:"demo-prop-real-6", date:"2026-08-20", startTime:"14:00", endTime:"16:30", serviceType:"Regular Cleaning", staffIds:["demo-staff-27"], price:190, status:"scheduled", tip:null, notes:"" },
    { id:"demo-job-real-7", clientId:"demo-client-real-7", propertyId:"demo-prop-real-7", date:"2026-08-21", startTime:"09:00", endTime:"11:00", serviceType:"Deep Cleaning", staffIds:["demo-staff-20"], price:140, status:"scheduled", tip:null, notes:"" },
    { id:"demo-job-real-8", clientId:"demo-client-real-8", propertyId:"demo-prop-real-8", date:"2026-08-21", startTime:"09:30", endTime:"12:30", serviceType:"Move In/Out Cleaning", staffIds:["demo-staff-10", "demo-staff-18"], price:270, status:"scheduled", tip:null, notes:"" },
    { id:"demo-job-real-9", clientId:"demo-client-real-9", propertyId:"demo-prop-real-9", date:"2026-08-21", startTime:"11:00", endTime:"13:00", serviceType:"Regular Cleaning", staffIds:["demo-staff-41"], price:145, status:"scheduled", tip:null, notes:"" },
    { id:"demo-job-real-10", clientId:"demo-client-real-10", propertyId:"demo-prop-real-10", date:"2026-08-21", startTime:"14:00", endTime:"16:00", serviceType:"Deep Cleaning", staffIds:["demo-staff-29"], price:150, status:"scheduled", tip:null, notes:"" },
    { id:"demo-job-real-11", clientId:"demo-client-real-11", propertyId:"demo-prop-real-11", date:"2026-08-22", startTime:"09:00", endTime:"11:00", serviceType:"Move In/Out Cleaning", staffIds:["demo-staff-21"], price:140, status:"scheduled", tip:null, notes:"" },
    { id:"demo-job-real-12", clientId:"demo-client-real-12", propertyId:"demo-prop-real-12", date:"2026-08-22", startTime:"10:00", endTime:"12:30", serviceType:"Regular Cleaning", staffIds:["demo-staff-15", "demo-staff-27"], price:240, status:"scheduled", tip:null, notes:"" },
    { id:"demo-job-real-13", clientId:"demo-client-real-13", propertyId:"demo-prop-real-13", date:"2026-08-22", startTime:"13:30", endTime:"15:30", serviceType:"Deep Cleaning", staffIds:["demo-staff-30"], price:135, status:"scheduled", tip:null, notes:"" },
    { id:"demo-job-real-14", clientId:"demo-client-real-14", propertyId:"demo-prop-real-14", date:"2026-08-19", startTime:"09:00", endTime:"11:00", serviceType:"Move In/Out Cleaning", staffIds:["demo-staff-41"], price:140, status:"completed", tip:20, notes:"" },
    { id:"demo-job-real-15", clientId:"demo-client-real-15", propertyId:"demo-prop-real-15", date:"2026-08-19", startTime:"10:00", endTime:"12:00", serviceType:"Regular Cleaning", staffIds:["demo-staff-21"], price:150, status:"completed", tip:15, notes:"" },
    { id:"demo-job-real-16", clientId:"demo-client-real-16", propertyId:"demo-prop-real-16", date:"2026-08-17", startTime:"09:00", endTime:"11:00", serviceType:"Deep Cleaning", staffIds:["demo-staff-41"], price:140, status:"completed", tip:25, notes:"" },
    { id:"demo-job-real-17", clientId:"demo-client-real-17", propertyId:"demo-prop-real-17", date:"2026-08-23", startTime:"09:00", endTime:"11:00", serviceType:"Move In/Out Cleaning", staffIds:["demo-staff-17"], price:145, status:"scheduled", tip:null, notes:"" },
    { id:"demo-job-real-18", clientId:"demo-client-real-18", propertyId:"demo-prop-real-18", date:"2026-08-24", startTime:"09:00", endTime:"12:00", serviceType:"Regular Cleaning", staffIds:["demo-staff-20", "demo-staff-10"], price:260, status:"scheduled", tip:null, notes:"" },
    { id:"demo-job-real-19", clientId:"demo-client-real-19", propertyId:"demo-prop-real-19", date:"2026-08-25", startTime:"10:00", endTime:"12:00", serviceType:"Deep Cleaning", staffIds:["demo-staff-18"], price:140, status:"scheduled", tip:null, notes:"" },
    { id:"demo-job-real-20", clientId:"demo-client-real-20", propertyId:"demo-prop-real-20", date:"2026-08-27", startTime:"09:00", endTime:"11:00", serviceType:"Move In/Out Cleaning", staffIds:["demo-staff-29"], price:140, status:"scheduled", tip:null, notes:"" },
    { id:"demo-job-real-21", clientId:"demo-client-real-21", propertyId:"demo-prop-real-21", date:"2026-08-30", startTime:"09:00", endTime:"11:00", serviceType:"Regular Cleaning", staffIds:["demo-staff-27"], price:145, status:"scheduled", tip:null, notes:"" },
    { id:"demo-job-real-22", clientId:"demo-client-real-22", propertyId:"demo-prop-real-22", date:"2026-09-03", startTime:"09:00", endTime:"11:00", serviceType:"Deep Cleaning", staffIds:["demo-staff-41"], price:140, status:"scheduled", tip:null, notes:"" },
    { id:"demo-job-real-23", clientId:"demo-client-real-23", propertyId:"demo-prop-real-23", date:"2026-08-13", startTime:"09:00", endTime:"11:00", serviceType:"Move In/Out Cleaning", staffIds:["demo-staff-21"], price:140, status:"completed", tip:10, notes:"" },
    { id:"demo-job-real-24", clientId:"demo-client-real-24", propertyId:"demo-prop-real-24", date:"2026-08-10", startTime:"09:00", endTime:"11:00", serviceType:"Regular Cleaning", staffIds:["demo-staff-15"], price:140, status:"completed", tip:18, notes:"" },
    { id:"demo-job-today-am", clientId:"demo-client-real-3", propertyId:"demo-prop-real-3", date: iso(today), startTime:"09:00", endTime:"12:30", serviceType:"Deep Cleaning", staffIds:["demo-staff-41"], price:220, status:"scheduled", tip:null, notes:"" },
    { id:"demo-job-today-pm", clientId:"demo-client-real-4", propertyId:"demo-prop-real-4", date: iso(today), startTime:"13:30", endTime:"17:00", serviceType:"Regular Cleaning", staffIds:["demo-staff-21"], price:190, status:"scheduled", tip:null, notes:"" }
  ];

  const tasks = [
    { id:'demo-task-fixed-1', type:'fixed', text:'Always confirm supplies before a deep clean', done:false },
    { id:'demo-task-fixed-2', type:'fixed', text:'Text clients the morning of their appointment', done:false },
    { id:'demo-task-daily-1', type:'daily', date: iso(today), text:'Follow up with Priya about the biweekly quote', done:false },
    { id:'demo-task-daily-2', type:'daily', date: iso(today), text:'Call Karla about tomorrow\'s schedule change', done:true }
  ];

  const tags = tagsWithIds();
  const activeTag = tags.find(t=>t.name==='Active');
  const completedTag = tags.find(t=>t.name==='Completed');
  jobs.forEach(j=>{
    j.tagId = j.status==='completed' ? completedTag.id : activeTag.id;
    delete j.status;
  });

  let payFriday = new Date(today);
  while(payFriday.getDay()!==5){ payFriday = addDays(payFriday,1); }
  const notes = [
    { id:'demo-note-1', scope:'appointment', jobId:'demo-job-today-am', text:'Please clean the air fryer again with soap and water and check if the smell persists after cleaning.\n\nPlease clean it very well, both inside and outside.', visibility:'public', mustReadCleaner:true, mustReadOffice:false, photos:[], createdBy:'Rebecca Alvarenga', createdAt: iso(addDays(today,-1)) },
    { id:'demo-note-2', scope:'customer', clientId:'demo-client-real-3', text:'Weekly client - 1 cleaner.\nRecurring cleaner: Rosa. Backup cleaner: Fernanda.\nThis client is okay with an extra team.', visibility:'private', mustReadCleaner:false, mustReadOffice:true, photos:[], createdBy:'Ariely Carvalho', createdAt: iso(addDays(today,-7)) },
    { id:'demo-note-3', scope:'customer', clientId:'demo-client-real-3', text:'Bring the liquids/supplies. Do not turn on the dishwasher — if there are dishes in the sink, you can place them in, but do not run it.', visibility:'public', mustReadCleaner:false, mustReadOffice:false, photos:[], createdBy:'Larissa Gabriela', createdAt: iso(addDays(today,-3)) }
  ];

  const discounts = [
    { id:'demo-disc-1', label:'Summer campaign', direction:'discount', type:'percent', value:10 },
    { id:'demo-disc-2', label:'First clean special', direction:'discount', type:'flat', value:20 },
    { id:'demo-disc-3', label:'Pet fee', direction:'surcharge', type:'flat', value:15 }
  ];

  return { staff, clients, properties, jobs, tasks, tags, notes, discounts, payroll:{ frequency:'weekly', nextPayDate: iso(payFriday) }, taxRate: 8.875, taxName: 'NY Sales Tax' };
}

window.enterDemo = function(role){
  const data = buildDemoData();
  state.demoMode = true;
  state.staff = data.staff;
  state.clients = data.clients;
  state.properties = data.properties;
  state.demoJobs = data.jobs;
  state.demoTasks = data.tasks;
  state.demoTags = data.tags;
  state.tags = data.tags;
  state.demoPayroll = data.payroll;
  state.demoTaxRate = data.taxRate;
  state.demoNotes = data.notes || [];
  state.taxName = data.taxName || '';
  state.demoDiscounts = data.discounts || [];
  state.discounts = state.demoDiscounts;
  state.optionsMenuSettings = { ...DEFAULT_OPTIONS_MENU_SETTINGS };
  state.taxRate = data.taxRate;

  document.getElementById('landingScreen').style.display = 'none';
  document.getElementById('loginScreen').style.display = 'none';

  if(role==='cleaner'){
    state.staffDoc = data.staff.find(s=>s.name==='Rosa Mora');
    state.crewLang = state.staffDoc.language || 'es';
    applyDarkModePreference(state.staffDoc.darkMode);
    document.getElementById('app').style.display = 'none';
    document.getElementById('crewApp').style.display = 'block';
    loadCrewData();
  }else{
    state.staffDoc = data.staff.find(s=>s.name==='Ellen Cruz');
    applyDarkModePreference(state.staffDoc.darkMode);
    const av = document.getElementById('userAvatar');
    av.textContent = initials(state.staffDoc.name);
    av.style.background = staffAvailColor(state.staffDoc);
    document.getElementById('userName').textContent = state.staffDoc.name;
    document.getElementById('userRole').textContent = state.staffDoc.role;
    document.getElementById('crewApp').style.display = 'none';
    document.getElementById('app').style.display = 'flex';
    loadScheduleView();
    loadDashboardStats();
    navigateTo('dashboard');
    showToast('Exploring with sample data, nothing here is saved for real');
  }
};

function exitDemo(){
  state.demoMode = false;
  state.staff = []; state.clients = []; state.properties = [];
  state.weekJobs = []; state.demoJobs = []; state.demoTasks = []; state.demoPayroll = null; state.demoNotes = [];
  state.discounts = []; state.demoDiscounts = []; state.taxName = '';
  state.tags = []; state.demoTags = [];
  state.jobNotes = []; state.customerNotes = [];
  state.dashboardStats = null; state.clientDetailId = null; state.staffDoc = null;
  document.getElementById('app').style.display = 'none';
  document.getElementById('crewApp').style.display = 'none';
  document.getElementById('loginScreen').style.display = 'none';
  document.getElementById('landingScreen').style.display = 'flex';
}


export { exitDemo };
