import {config} from './config.js';
const $=id=>document.getElementById(id);
const areas={
  'Bauprojekte':'Gemeinsame Bauvorhaben und Fortschritte',
  'Ideen':'Vorschläge für die Welt',
  'Checklisten':'Aufgaben für unsere Projekte',
  'Archiv':'Abgeschlossene Projekte',
  'Marktplatz':'Angebote und Gesuche',
  'Orte':'Koordinaten und besondere Plätze',
  'Winteralbum':'Erinnerungen und Bildlinks',
  'Wiki':'Wissen, Regeln und Anleitungen',
  'Spielerprofile':'Vorstellungen der Mitspielenden',
  'Ranglisten':'Manuell erfasste Statistiken'
};
let session=null, current=Object.keys(areas)[0], generation=0;
const ready=Boolean(config.supabaseUrl&&config.supabasePublishableKey);
const endpoint=()=>config.supabaseUrl.replace(/\/$/,'');
async function api(path,options={}){
  const r=await fetch(endpoint()+path,{...options,headers:{apikey:config.supabasePublishableKey,'Content-Type':'application/json',...(session?{Authorization:'Bearer '+session.access_token}:{}),...options.headers}});
  if(!r.ok) throw new Error('Anfrage fehlgeschlagen ('+r.status+')');
  return r.status===204?null:r.json();
}
function el(tag,text){const x=document.createElement(tag);if(text!==undefined)x.textContent=text;return x;}
function authUI(){$('login').hidden=!!session;$('logout').hidden=!session;$('notice').textContent=session?'Community-Zugang aktiv.':ready?'Mit dem Community-Passwort anmelden.':'Supabase ist noch nicht eingerichtet.';render();}
$('login').addEventListener('submit',async e=>{e.preventDefault();if(!ready)return;try{session=await api('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email:config.communityEmail,password:$('password').value})});$('password').value='';authUI();}catch{$('notice').textContent='Anmeldung fehlgeschlagen.';}});
$('logout').onclick=async()=>{try{await api('/auth/v1/logout',{method:'POST'});}catch{}session=null;authUI();};
$('status').onclick=async()=>{const out=$('statusResult');if(!config.serverAddress){out.textContent='Serveradresse noch nicht hinterlegt.';return;}out.textContent='Server wird abgefragt …';$('status').disabled=true;try{const r=await fetch('https://api.mcsrvstat.us/3/'+encodeURIComponent(config.serverAddress));if(!r.ok)throw Error();const d=await r.json();out.textContent=d.online?'Online · '+(d.players?.online??'?')+'/'+(d.players?.max??'?')+' Spieler'+(d.players?.list?.length?' · '+d.players.list.map(p=>p.name).join(', '):''):'Server offline oder nicht erreichbar.';}catch{out.textContent='Status konnte nicht abgefragt werden.';}finally{$('status').disabled=false;}};
$('map').onclick=()=>{try{const u=new URL(config.blueMapUrl);if(u.protocol!=='https:'&&u.protocol!=='http:')throw Error();window.open(u.href,'_blank','noopener,noreferrer');}catch{$('statusResult').textContent='BlueMap-Adresse noch nicht hinterlegt.';}};
for(const name of Object.keys(areas)){const b=el('button',name);b.onclick=()=>{current=name;render();};$('tabs').append(b);}
async function render(){
  const run=++generation,area=current,w=$('workspace');w.replaceChildren(el('h3',area),el('p',areas[area]));
  for(const b of $('tabs').children)b.setAttribute('aria-pressed',String(b.textContent===area));
  if(!session){w.append(el('p','Melde dich an, um Community-Inhalte anzusehen und zu erfassen.'));return;}
  const form=el('form'),title=el('input'),body=el('textarea'),submit=el('button','Eintrag hinzufügen'),msg=el('p');
  title.placeholder='Titel';title.setAttribute('aria-label','Titel');title.required=true;title.maxLength=120;
  body.placeholder='Beschreibung / Koordinaten / Bildlink / Statistik';body.setAttribute('aria-label','Beschreibung');body.maxLength=4000;body.required=true;
  form.append(title,body,submit,msg);w.append(form);
  form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{await api('/rest/v1/community_entries',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({project:'winter26',area,title:title.value.trim(),body:body.value.trim()})});render();}catch{msg.textContent='Speichern fehlgeschlagen. Bitte erneut anmelden oder Datenbank prüfen.';}finally{submit.disabled=false;}};
  try{const data=await api('/rest/v1/community_entries?project=eq.winter26&area=eq.'+encodeURIComponent(area)+'&select=*&order=created_at.desc&limit=100');if(run!==generation)return;
    if(!data.length)w.append(el('p','Noch keine Einträge.'));
    for(const entry of data){const card=el('article');card.className='entry';card.append(el('h4',entry.title),el('p',entry.body),el('small',new Date(entry.created_at).toLocaleDateString('de-CH')));w.append(card);}
  }catch{if(run===generation)w.append(el('p','Einträge konnten nicht geladen werden.'));}
}
authUI();