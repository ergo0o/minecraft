import {config} from './config.js';
const $=id=>document.getElementById(id), el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
const project='077ca475-d206-4722-ac06-10aaa41bd44e', uid='948c4027-7008-453b-b947-132eed52f50b';
let session=null, worlds=[], world=null, current='Server & Community', generation=0, authGeneration=0;
const field=(key,label,type='text',required=false,options=null)=>({key,label,type,required,options});
const statuses=[['idea','Idee'],['planned','Geplant'],['in_progress','In Arbeit'],['completed','Abgeschlossen'],['archived','Archiviert']];
const buildFields=[field('title','Titel','text',true),field('description','Beschreibung','textarea'),field('leader','Projektleitung'),field('created_by','Erstellt von'),field('status','Status','select',true,statuses),field('image_url','Bild-URL','url')];
const areas={
 'Bauprojekte':{table:'building_projects',fields:buildFields,filter:'status=in.(planned,in_progress)',initial:{status:'planned'}},
 'Ideen':{table:'building_projects',fields:buildFields,filter:'status=eq.idea',initial:{status:'idea'}},
 'Checklisten':{table:'project_tasks',fields:[field('project_id','Bauprojekt','select',true),field('title','Aufgabe','text',true),field('assigned_to','Zuständig'),field('completed','Erledigt','checkbox'),field('sort_order','Reihenfolge','number')]},
 'Archiv':{table:'building_projects',fields:buildFields,filter:'status=in.(completed,archived)',initial:{status:'completed'},noCreate:true},
 'Marktplatz':{table:'marketplace',fields:[field('title','Titel','text',true),field('description','Beschreibung','textarea'),field('player_name','Minecraft-Name','text',true),field('listing_type','Art','select',true,[['offer','Angebot'],['request','Gesuch'],['trade','Tausch']]),field('price','Preis'),field('quantity','Menge','number'),field('status','Status','select',true,[['open','Offen'],['reserved','Reserviert'],['completed','Abgeschlossen'],['archived','Archiviert']])],initial:{status:'open'}},
 'Orte':{table:'locations',fields:[field('name','Name','text',true),field('description','Beschreibung','textarea'),field('category','Kategorie'),field('dimension','Dimension','select',true,[['minecraft:overworld','Oberwelt'],['minecraft:the_nether','Nether'],['minecraft:the_end','End']]),...['x','y','z'].map(k=>field(k,k.toUpperCase(),'number',true)),field('created_by','Erstellt von')],initial:{dimension:'minecraft:overworld',category:'other'}},
 'Winteralbum':{table:'gallery',fields:[field('title','Titel','text',true),field('description','Beschreibung','textarea'),field('image_path','Bild','file',true),field('uploaded_by','Hochgeladen von')]},
 'Wiki':{table:'wiki_entries',fields:[field('title','Titel','text',true),field('category','Kategorie'),field('content','Inhalt','textarea',true),field('image_url','Bild-URL','url')]},
 'Spielerprofile':{table:'players',fields:[field('username','Minecraft-Name','text',true),field('minecraft_uuid','Minecraft-UUID','text',true),field('display_name','Anzeigename'),field('bio','Über mich','textarea'),field('base_image_url','Basisbild-URL','url')]},
 'Ranglisten':{table:'player_statistics',readOnly:true},
 'Errungenschaften':{table:'player_advancements',readOnly:true}
};
async function api(path,opts={}){
 const res=await fetch(config.supabaseUrl.replace(/\/$/,'')+path,{...opts,headers:{apikey:config.supabasePublishableKey,...(session?{Authorization:'Bearer '+session.access_token}:{}),'Content-Type':'application/json',...opts.headers}});
 if(!res.ok) throw Error('Anfrage fehlgeschlagen ('+res.status+')');
 if(res.status===204)return null;const txt=await res.text();return txt?JSON.parse(txt):null;
}
const list=(table,filter='')=>api('/rest/v1/'+table+'?select=*'+(filter?'&'+filter:''));
const write=(table,method,data,id)=>api('/rest/v1/'+table+(id?'?id=eq.'+encodeURIComponent(id):''),{method,headers:{Prefer:'return=minimal'},...(data?{body:JSON.stringify(data)}:{})});
const statusButton=$('status'), mapButton=$('map'), statusOutput=$('statusResult');
const picker=el('select');picker.setAttribute('aria-label','Minecraft-Welt');const worldLabel=el('label','Minecraft-Welt');worldLabel.append(picker);statusButton.before(worldLabel);worldLabel.hidden=true;
const say=t=>statusOutput.textContent=t;
function ui(){
 $('login').hidden=!!session;$('logout').hidden=!session;worldLabel.hidden=!session;picker.disabled=!worlds.length;
 $('tabs').hidden=!session;statusButton.disabled=!session||!world?.is_active||!world.server_address;mapButton.disabled=!session||!world?.is_active||!world.map_url;
 $('notice').textContent=session?'Community-Zugang aktiv.':'Mit dem Community-Passwort anmelden.';
 render().catch(err=>{console.error(err);$('workspace').replaceChildren(el('p','Oberfläche konnte nicht geladen werden: '+err.message));});
}
async function loadWorlds(){
 const token=authGeneration;const rows=await list('worlds','project_id=eq.'+project+'&order=environment.desc');
 if(token!==authGeneration||!session)return;
 worlds=rows;picker.replaceChildren();for(const w of worlds){const o=el('option',w.name+(w.is_active?' · aktiv':' · noch nicht aktiv'));o.value=w.id;picker.append(o);}
 world=worlds.find(w=>w.is_active)||worlds[0]||null;if(world)picker.value=world.id;ui();
}
picker.onchange=()=>{world=worlds.find(w=>w.id===picker.value)||null;say('');ui();};
$('login').onsubmit=async e=>{e.preventDefault();const button=$('login').querySelector('button');button.disabled=true;try{const s=await api('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email:config.communityEmail,password:$('password').value})});if(s.user?.id!==uid)throw Error();session=s;authGeneration++;$('password').value='';ui();await loadWorlds();}catch(err){console.error(err);$('notice').textContent=session?'Anmeldung erfolgreich, Welten konnten nicht geladen werden: '+err.message:'Anmeldung fehlgeschlagen.';}finally{button.disabled=false;}};
$('logout').onclick=async()=>{try{await api('/auth/v1/logout',{method:'POST'});}catch{}session=null;authGeneration++;world=null;worlds=[];say('');ui();};
let statusRequest=0;
async function refreshStatus(){
 const selected=world;if(!session||!selected?.is_active||!selected.server_address||statusButton.disabled)return;
 const seq=++statusRequest;statusButton.disabled=true;say('Server wird abgefragt …');
 try{const r=await fetch('https://api.mcstatus.io/v2/status/java/'+encodeURIComponent(selected.server_address),{cache:'no-store',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('HTTP '+r.status);const d=await r.json();
 if(world===selected&&seq===statusRequest&&session){const names=(d.players?.list||[]).map(p=>p.name_clean||p.name_raw).filter(Boolean);const stamp=d.retrieved_at?new Date(d.retrieved_at).toLocaleTimeString('de-CH'):new Date().toLocaleTimeString('de-CH');
 say((d.online?'Online · '+(d.players?.online??'?')+'/'+(d.players?.max??'?')+' Spieler'+(names.length?' · '+names.join(', '):d.players?.online>0?' · Namen nicht verfügbar':''):'Server offline oder nicht erreichbar.')+' · Datenstand '+stamp);}}
 catch{if(world===selected&&seq===statusRequest&&session)say('Status konnte nicht abgefragt werden.');}
 finally{if(world===selected&&seq===statusRequest&&session)statusButton.disabled=false;}
}
statusButton.onclick=refreshStatus;
setInterval(()=>{if(session&&current==='Server & Community'&&!document.hidden)refreshStatus();},60000);
mapButton.onclick=()=>{try{const url=new URL(world.map_url);if(!['http:','https:'].includes(url.protocol))throw Error();window.open(url.href,'_blank','noopener,noreferrer');}catch{say('BlueMap-Adresse fehlt oder ist ungültig.');}};
const groups={'Organisation':['Server & Community','BlueMap','Wiki'],'Spielwelt':['Bauprojekte','Ideen','Checklisten','Archiv','Marktplatz','Orte','Winteralbum'],'Spieler':['Spielerprofile','Ranglisten','Errungenschaften']};
let group='Organisation';
const mainNav=el('div'),subNav=el('div');mainNav.className='main-nav';subNav.className='sub-nav';$('tabs').append(mainNav,subNav);
const serverPanel=el('section');serverPanel.className='server-panel';
const serverHeading=el('h4','Server & Online-Spieler');
serverPanel.append(serverHeading,statusButton,mapButton,statusOutput);
function paintNav(){
 mainNav.replaceChildren();subNav.replaceChildren();
 for(const [name,items] of Object.entries(groups)){const b=el('button',name);b.type='button';b.setAttribute('aria-pressed',String(group===name));b.onclick=()=>{group=name;current=items[0];render();};mainNav.append(b);}
 for(const name of groups[group]){const b=el('button',name);b.type='button';b.setAttribute('aria-pressed',String(current===name));b.onclick=()=>{current=name;render();};subNav.append(b);}
}
function communityLinks(w){
 const box=el('section');box.className='community-links';box.append(el('h4','Community & Kommunikation'));
 for(const [name,url] of [['Discord',config.discordUrl],['WhatsApp',config.whatsappUrl]]){let valid=false;try{const u=new URL(url);valid=u.protocol==='https:';}catch{}if(valid){const a=el('a',name+' öffnen');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.className='community-link';box.append(a);}else{const p=el('p',name+' · Link noch nicht hinterlegt');box.append(p);}}
 w.append(box,el('h4','So funktioniert es'),el('p','Wähle oben eine Welt. Rufe den Serverstatus ab, um die aktuelle Spieleranzahl und, sofern verfügbar, die Namen der Online-Spieler zu sehen. BlueMap öffnet die Karte der ausgewählten Welt. Regeln und Erklärungen findest du im Wiki.'));
}
const bucket='/storage/v1/object/';
const safePath=p=>p.split('/').map(encodeURIComponent).join('/');
async function upload(file,worldId){
 if(!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type)||file.size>10*1024*1024)throw Error('Nur PNG, JPG, WebP oder GIF bis 10 MB.');
 const path=worldId+'/'+crypto.randomUUID()+'.'+({'image/png':'png','image/jpeg':'jpg','image/webp':'webp','image/gif':'gif'}[file.type]);
 await api(bucket+'minecraft-images/'+safePath(path),{method:'POST',headers:{'Content-Type':file.type,'x-upsert':'false'},body:file});return path;
}
async function showImage(card,path,storage){
 if(!path)return;try{let url;if(storage){const data=await api('/storage/v1/object/sign/minecraft-images/'+safePath(path),{method:'POST',body:JSON.stringify({expiresIn:600})});url=new URL('/storage/v1'+data.signedURL,config.supabaseUrl);}else{url=new URL(path);if(url.protocol!=='https:')return;}
 const img=el('img');img.src=url.href;img.alt='Projektbild';img.loading='lazy';img.style.cssText='display:block;max-width:100%;max-height:340px;border-radius:8px';card.append(img);}catch{card.append(el('small','Bild konnte nicht geladen werden.'));}
}
async function render(){
 const run=++generation, name=current, spec=areas[name], selected=world,w=$('workspace');
 w.replaceChildren(el('h3',name));paintNav();
 if(!session){w.append(el('p','Melde dich an, um Community-Inhalte anzusehen.'));return;}
 if(name==='Server & Community'){w.append(serverPanel);if(selected){serverHeading.textContent='Server & Online-Spieler · '+selected.name;const address=el('p',selected.server_address?'Serveradresse: '+selected.server_address:'Serveradresse noch nicht hinterlegt.');serverPanel.querySelector('.server-address')?.remove();address.className='server-address';serverHeading.after(address);}else{serverHeading.textContent='Server & Online-Spieler';serverPanel.querySelector('.server-address')?.remove();}communityLinks(w);if(selected&&selected.is_active)refreshStatus();return;}
 if(name==='BlueMap'){
 w.append(el('p',selected?.name||'Keine Welt geladen.'));
 if(!selected?.is_active||!selected.map_url){w.append(el('p','Für diese Welt ist keine aktive Karte hinterlegt.'));return;}
 let url;try{url=new URL(selected.map_url);if(!['http:','https:'].includes(url.protocol))throw Error();}catch{w.append(el('p','Ungültige Kartenadresse.'));return;}
 const external=el('a','Karte separat öffnen');external.href=url.href;external.target='_blank';external.rel='noopener noreferrer';w.append(external);
 if(url.protocol!=='https:'){w.append(el('p','Die integrierte Karte benötigt HTTPS. Bis dahin kannst du die Karte separat öffnen.'));return;}
 const wrap=el('div');wrap.style.cssText='position:relative;background:#17374e;border-radius:10px;overflow:hidden;margin-top:12px';
 const full=el('button','Vollbild');full.type='button';full.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await wrap.requestFullscreen();}catch{full.textContent='Vollbild nicht verfügbar';}};
 const iframe=el('iframe');iframe.src=url.href;iframe.title='Interaktive BlueMap';iframe.allowFullscreen=true;iframe.referrerPolicy='no-referrer';iframe.style.cssText='display:block;width:100%;height:65vh;border:0';wrap.append(full,iframe);wrap.addEventListener('fullscreenchange',()=>{iframe.style.height=document.fullscreenElement===wrap?'calc(100vh - 55px)':'65vh';full.textContent=document.fullscreenElement===wrap?'Vollbild verlassen':'Vollbild';});w.append(wrap,el('p','BlueMap aktualisiert Live-Daten selbst. Die Karte wird nicht automatisch komplett neu geladen.'));return;
 }
 if(!selected){w.append(el('p','Keine Welt geladen.'));return;}
 w.append(el('p',name==='Wiki'?'Projektweit · für beide Welten':selected.name));
 const active=()=>run===generation&&!!session;
 const loading=el('p','Lade Inhalte …');w.append(loading);
 try{
 let filter='world_id=eq.'+selected.id, related=[];
 if(spec.table==='wiki_entries')filter='project_id=eq.'+project;
 if(spec.table==='project_tasks'){related=await list('building_projects',filter+'&order=title.asc');filter=related.length?'project_id=in.('+related.map(p=>p.id).join(',')+')':null;}
 if(spec.readOnly){related=await list('players',filter);filter=related.length?'player_id=in.('+related.map(p=>p.id).join(',')+')':null;}
 const rows=filter===null?[]:await list(spec.table,filter+(spec.filter?'&'+spec.filter:'')+(spec.table==='project_tasks'?'&order=sort_order.asc':spec.table==='player_statistics'?'&order=value.desc':''));
 if(!active())return;loading.remove();
 const writable=!spec.readOnly&&(selected.is_active||spec.table==='wiki_entries');
 if(!selected.is_active&&spec.table!=='wiki_entries')w.append(el('p','Diese Welt ist noch nicht aktiv. Änderungen sind auf der Webseite gesperrt.'));
 const msg=el('p');msg.setAttribute('role','status');
 const formHost=el('div');w.append(formHost,msg);
 function formFor(row=null){
 formHost.replaceChildren();const form=el('form'),inputs={};form.append(el('h4',row?'Eintrag bearbeiten':'Neuer Eintrag'));
 for(const f of spec.fields){let value=row?.[f.key]??spec.initial?.[f.key]??'',input=el(f.type==='textarea'?'textarea':f.type==='select'?'select':'input');
 if(input.tagName==='INPUT')input.type=f.type;
 if(f.type==='select'){const options=f.options||related.map(p=>[p.id,p.title]);for(const [v,l] of options){const o=el('option',l);o.value=v;input.append(o);}if(value!=='')input.value=value;}
 else if(f.type==='checkbox'){input.checked=!!value;input.style.width='auto';}
 else if(f.type==='file'){input.accept='image/png,image/jpeg,image/webp,image/gif';}
 else {input.value=value;if(f.type==='number')input.step='1';if(f.key==='quantity')input.min='1';if(f.key==='minecraft_uuid')input.pattern='[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';}
 input.required=f.required&&!(row&&f.type==='file');const label=el('label',f.label);label.append(input);form.append(label);inputs[f.key]=input;
 }
 const submit=el('button',row?'Änderungen speichern':'Eintrag hinzufügen');form.append(submit);
 if(row){const cancel=el('button','Abbrechen');cancel.type='button';cancel.onclick=()=>resetForm();form.append(cancel);}
 form.onsubmit=async e=>{e.preventDefault();if(!active())return;submit.disabled=true;msg.textContent='Speichere …';
 try{const data={};for(const f of spec.fields){const i=inputs[f.key];if(f.type==='file'){if(i.files[0])data[f.key]=await upload(i.files[0],selected.id);else if(!row)throw Error('Bild auswählen.');}
 else if(f.type==='checkbox')data[f.key]=i.checked;else if(f.type==='number')data[f.key]=i.value===''?null:Number(i.value);else data[f.key]=i.value.trim()||null;}
 if(!active())return;
 if(!row){if(spec.table==='wiki_entries')data.project_id=project;else if(spec.table!=='project_tasks')data.world_id=selected.id;}
 await write(spec.table,row?'PATCH':'POST',data,row?.id);if(active())render();
 }catch(err){msg.textContent=err.message+' – bitte Eingaben und Berechtigungen prüfen.';}finally{submit.disabled=false;}};
 formHost.append(form);
 }
 function resetForm(){formHost.replaceChildren();if(writable&&!spec.noCreate&&(spec.table!=='project_tasks'||related.length))formFor();}
 resetForm();
 if(spec.table==='project_tasks'&&!related.length)w.append(el('p','Erstelle zuerst eine Idee oder ein Bauprojekt.'));
 if(spec.readOnly)w.append(el('p','Minecraft-Serverdaten · derzeit nur lesbar. Eine automatische Synchronisation ist noch nicht eingerichtet.'));
 if(!rows.length)w.append(el('p','Noch keine Einträge.'));
 const relatedNames=new Map(related.map(p=>[p.id,p.title||p.display_name||p.username]));
 for(const row of rows){const card=el('article');card.className='entry';
 card.append(el('h4',row.title||row.name||row.display_name||row.username||row.statistic_key||row.advancement_key));
 if(spec.readOnly){card.append(el('p',(relatedNames.get(row.player_id)||'Spieler')+' · '+(row.category?row.category+' · ':'')+(spec.table==='player_statistics'?String(row.value):row.completed?'Erreicht':'Nicht erreicht')));}
 else for(const f of spec.fields){if(['title','name','image_url','base_image_url','image_path'].includes(f.key))continue;const v=row[f.key];if(v===null||v===undefined||v==='')continue;card.append(el('p',f.label+': '+(f.type==='checkbox'?(v?'Ja':'Nein'):f.key==='project_id'?relatedNames.get(v)||v:f.options?.find(o=>o[0]===v)?.[1]??String(v))));}
 if(row.image_path)showImage(card,row.image_path,true);else if(row.image_url||row.base_image_url)showImage(card,row.image_url||row.base_image_url,false);
 if(writable){if(spec.table==='project_tasks'){const check=el('input');check.type='checkbox';check.checked=row.completed;check.style.width='auto';const label=el('label','Aufgabe erledigt');label.prepend(check);check.onchange=async()=>{check.disabled=true;try{await write(spec.table,'PATCH',{completed:check.checked},row.id);if(active())render();}catch{check.checked=!check.checked;msg.textContent='Aufgabe konnte nicht gespeichert werden.';check.disabled=false;}};card.append(label);}
 const edit=el('button','Bearbeiten');edit.onclick=()=>{formFor(row);formHost.scrollIntoView({behavior:'smooth'});};card.append(edit);}
 w.append(card);}
 }catch(err){if(active()){loading.remove();w.append(el('p','Inhalte konnten nicht geladen werden: '+err.message));}}
}
ui();