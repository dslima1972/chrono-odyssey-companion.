
(function(){
"use strict";
const SCRIPT_URL=document.currentScript&&document.currentScript.src;
const APP_LINK=document.querySelector(".brand[href]");
const APP_BASE=APP_LINK?new URL("./",APP_LINK.href):(SCRIPT_URL?new URL("../",SCRIPT_URL):new URL("./",document.baseURI));
const DATA_URL=new URL("data/questlog/skills/chrono-odyssey-all-skills-normalized.json",APP_BASE).href;
const TRANSLATIONS_URL=new URL("data/questlog/skills/chrono-odyssey-skills-pt-BR.json",APP_BASE).href;
const ASSET_BASE="https://cdn.questlog.gg/chrono-odyssey";
const classNames={swordman:"Swordsman",archer:"Ranger",paladin:"Paladin",sorcerer:"Sorcerer",berserker:"Berserker",assassin:"Assassin"};
const weaponNames={greatsword:"Greatsword",longsword:"Sword and Shield",dualswords:"Dual Blades",longbow:"Bow",crossbows:"Crossbow",rapier:"Rapier",lance:"Lance",halberd:"Halberd",mace:"Mace",staff:"Staff",magicorb:"Manasphere",spellbook:"Grimoire",chainswords:"Chain Blades",hatchets:"Twin Axes",battleaxe:"Battle Axe",sabre:"Sabre",wristblades:"Wrist Blades",musket:"Musket"};
const palette={swordman:{name:"Swordsman",hex:"#526B7C",rgb:"82,107,124"},archer:{name:"Ranger",hex:"#657A55",rgb:"101,122,85"},berserker:{name:"Berserker",hex:"#873F38",rgb:"135,63,56"},paladin:{name:"Paladin",hex:"#B9974B",rgb:"185,151,75"},sorcerer:{name:"Sorcerer",hex:"#76618F",rgb:"118,97,143"},assassin:{name:"Assassin",hex:"#426D69",rgb:"66,109,105"}};
const classOrder={swordman:0,archer:1,berserker:2,paladin:3,sorcerer:4,assassin:5};
const weaponOrder=Object.keys(weaponNames);
const kindLabels={active:"Ativa",passive:"Passiva",passive_synergy:"Passiva",special_action:"Especial"};
let allSkills=[],visibleSkills=[],translations={},selectedId=null;
const $=id=>document.getElementById(id);
function escapeHtml(value){return String(value==null?"":value).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));}
function iconUrl(skill){if(!skill||!skill.icon)return "";const assetPath=skill.icon.replace(/\.([^./]+)$/,"");return ASSET_BASE+assetPath+".webp";}
function kindOf(skill){return skill.normalized&&skill.normalized.kind||"";}
function typeOf(skill){const k=kindOf(skill);return k==="active_upgrade"?"active":k==="passive_synergy"?"passive":k;}
function levelKeys(skill){return Object.keys(skill.descriptions||{}).map(Number).filter(Number.isFinite).sort((a,b)=>a-b);}
function descriptionAt(skill,level){const source=skill.descriptions||{};return source[String(level)]||source[String(levelKeys(skill)[0])]||"Descrição ainda não disponível.";}
function localizedDescription(skill,level){const entry=translations[String(skill.id)];if(typeof entry==="string"&&Number(level)===1)return {text:entry,language:""};if(entry&&typeof entry==="object"){const keys=Object.keys(entry).map(Number).filter(Number.isFinite).sort((a,b)=>a-b);const text=entry[String(level)]||entry[String(keys[0])];if(text)return {text,language:""};}return {text:descriptionAt(skill,level),language:""};}
function translationSearchText(value){if(typeof value==="string")return value;if(value&&typeof value==="object")return Object.values(value).filter(v=>typeof v==="string").join(" ");return "";}
function metaFor(skill){return (classNames[skill.classId]||skill.classId)+" · "+(weaponNames[skill.weaponId]||skill.weaponId);}
function classStyle(skill){const p=palette[skill.classId]||palette.swordman;return "--class-color:"+p.hex+";--class-rgb:"+p.rgb;}
function typeColor(typ){return typ==="active"?"#78a9c2":typ==="passive"?"#91ad78":typ==="special_action"?"#d2ad62":"var(--class-color)";}
function typeClass(typ){return typ==="active"?"type-active":typ==="passive"?"type-passive":typ==="special_action"?"type-special":"";}
function skillImage(skill,extraClass){const url=iconUrl(skill);return url?'<img class="'+(extraClass||"")+'" src="'+escapeHtml(url)+'" alt="" loading="lazy" onerror="this.style.display=\'none\';this.parentElement.classList.add(\'icon-failed\')">':'<span class="fallback">✧</span>';}
function upgradesFor(skill){const baseId=skill.normalized&&skill.normalized.baseSkillId||skill.id;return allSkills.filter(s=>kindOf(s)==="active_upgrade"&&String(s.normalized.baseSkillId)===String(baseId)).sort((a,b)=>(Number(a.normalized.upgradeTier)||0)-(Number(b.normalized.upgradeTier)||0));}
function renderCards(){
 const detailNode=$("skills-detail"),layoutNode=document.querySelector("#skills-view .layout");
 if(detailNode&&layoutNode&&$("skills-cards")?.contains(detailNode)){layoutNode.appendChild(detailNode);detailNode.classList.remove("skill-detail-inline");}
 const q=$("skills-search").value.trim().toLocaleLowerCase("pt-BR"),c=$("skills-classFilter").value,w=$("skills-weaponFilter").value,t=$("skills-typeFilter").value;
 visibleSkills=allSkills.filter(s=>kindOf(s)!=="active_upgrade"&&(!c||s.classId===c)&&(!w||s.weaponId===w)&&(!t||typeOf(s)===t)&&(!q||s.name.toLocaleLowerCase("pt-BR").includes(q)||translationSearchText(translations[String(s.id)]).toLocaleLowerCase("pt-BR").includes(q)));
 $("skills-count").textContent=visibleSkills.length+" HABILIDADE"+(visibleSkills.length===1?"":"S");
 $("skills-resultLabel").textContent="Exibindo "+visibleSkills.length+" de "+allSkills.filter(s=>kindOf(s)!=="active_upgrade").length+" habilidades · catálogo Questlog";
 $("skills-cards").innerHTML=visibleSkills.length?visibleSkills.map(s=>{
  const p=palette[s.classId]||palette.swordman,typ=typeOf(s);
  const card='<button type="button" class="skill-card '+(String(s.id)===String(selectedId)?"selected":"")+'" data-id="'+escapeHtml(s.id)+'" style="--class-color:'+p.hex+';--class-rgb:'+p.rgb+'"><span class="skill-icon">'+skillImage(s)+'</span><span><span class="skill-name">'+escapeHtml(s.name)+'</span><span class="skill-meta">'+escapeHtml(metaFor(s))+'</span><span class="kind '+typeClass(typ)+'">'+escapeHtml(kindLabels[typ]||"Habilidade")+'</span></span></button>';return '<div class="catalog-item-entry">'+card+'</div>';
 }).join(""):'<div class="no-results">Nenhuma habilidade corresponde aos filtros selecionados.</div>';
 if(visibleSkills.some(s=>String(s.id)===String(selectedId))){renderDetail(allSkills.find(s=>String(s.id)===String(selectedId)));}
 else {selectedId=null;$("skills-detail").innerHTML=visibleSkills.length?'<div class="empty"><div><div class="ornament">✧</div><strong>Selecione uma habilidade</strong><span>Toque em um card para consultar níveis, descrição e aprimoramentos.</span></div></div>':'<div class="empty"><div><div class="ornament">⌕</div><strong>Nenhum resultado</strong><span>Altere os filtros para encontrar habilidades.</span></div></div>';}
 mountSkillsDetail();
}
function mountSkillsDetail(){
 const layout=document.querySelector("#skills-view .layout"),cards=$("skills-cards"),detail=$("skills-detail");
 if(!layout||!cards||!detail)return;
 if(!selectedId){
  layout.appendChild(detail);detail.classList.remove("skill-detail-inline");detail.hidden=true;detail.style.display="none";return;
 }
 if(window.matchMedia("(max-width:760px)").matches){
  const entry=Array.from(cards.querySelectorAll(".catalog-item-entry")).find(el=>el.querySelector(".skill-card")?.dataset.id===String(selectedId));
  if(entry)entry.appendChild(detail);else layout.appendChild(detail);
  detail.classList.add("skill-detail-inline");detail.hidden=false;detail.style.display="block";
 }else{
  detail.classList.remove("skill-detail-inline");detail.hidden=false;detail.style.display="";
  layout.appendChild(detail);
 }
}
function renderDetail(skill){
 if(!skill)return;
 const p=palette[skill.classId]||palette.swordman,typ=typeOf(skill),keys=levelKeys(skill),hasSlider=keys.length>1;
 const currentLevel=keys[0]||1,desc=localizedDescription(skill,currentLevel),upgrades=upgradesFor(skill),cooldown=Number(skill.cooldown)>0?'<span class="detail-stat">Recarga · '+Number(skill.cooldown)+' s</span>':"";
 const typeLabel=kindLabels[typ]||"Habilidade",typeTone=typeClass(typ);
 $("skills-detail").style.setProperty("--class-color",p.hex);$("skills-detail").style.setProperty("--class-rgb",p.rgb);
 $("skills-detail").innerHTML='<div class="detail-heading"><div class="detail-heading-copy"><div class="detail-meta"><span>'+escapeHtml(classNames[skill.classId]||skill.classId)+'</span><span>·</span><span>'+escapeHtml(weaponNames[skill.weaponId]||skill.weaponId)+'</span><span class="type-tag '+typeTone+'">'+escapeHtml(typeLabel)+'</span></div><h2>'+escapeHtml(skill.name)+'</h2></div><div class="detail-icon">'+skillImage(skill)+'</div></div>'+
 (hasSlider?'<section class="level-control"><div class="level-head"><strong>Nível da habilidade</strong><span class="level-value" id="skills-levelValue">Nível '+currentLevel+'</span></div><input class="level-slider" id="skills-skillLevel" type="range" min="0" max="'+(keys.length-1)+'" step="1" value="0" aria-label="Nível da habilidade"><div class="range-labels"><span>Nível '+keys[0]+'</span><span>Nível '+keys[keys.length-1]+'</span></div></section>':(typ==="special_action"?"":'<div class="detail-stat">Nível único</div>'))+
 '<section class="detail-section"><h3>Descrição</h3><div class="description-language" id="skills-descriptionLanguage">'+desc.language+'</div><p class="description" id="skills-skillDescription">'+escapeHtml(desc.text)+'</p></section>'+
 (cooldown?'<div>'+cooldown+'</div>':"")+
 (upgrades.length?'<section class="detail-section"><h3>Aprimoramentos</h3>'+upgrades.map(u=>{const ud=localizedDescription(u,1);return '<article class="upgrade"><div class="upgrade-icon">'+skillImage(u)+'</div><div><strong>'+escapeHtml(u.name)+'</strong><p>'+escapeHtml(ud.text)+'</p></div></article>';}).join("")+'</section>':"")+
 '<p class="note">Os aprimoramentos são registros independentes do catálogo e aparecem associados à habilidade-base.</p>';
 const slider=$("skills-skillLevel");
 if(slider)slider.addEventListener("input",function(){
  const level=keys[Number(slider.value)]||keys[0],updated=localizedDescription(skill,level);
  $("skills-levelValue").textContent="Nível "+level;
  $("skills-skillDescription").textContent=updated.text;
 });
}
$("skills-cards").addEventListener("click",function(event){const card=event.target.closest(".skill-card[data-id]");if(!card||!this.contains(card))return;event.preventDefault();const clickedId=card.dataset.id;selectedId=String(selectedId)===String(clickedId)?null:clickedId;renderCards();});
window.addEventListener("resize",function(){if($("skills-view")?.classList.contains("active"))mountSkillsDetail();},{passive:true});
["skills-search","skills-classFilter","skills-weaponFilter","skills-typeFilter"].forEach(id=>{const control=$(id);if(control)control.addEventListener(id==="skills-search"?"input":"change",renderCards);});
async function init(){
 try{
  const response=await fetch(DATA_URL,{cache:"no-cache"});if(!response.ok)throw new Error("Falha ao carregar JSON de habilidades ("+response.status+") em "+DATA_URL);
  const data=await response.json();allSkills=Array.isArray(data.skills)?data.skills:[];
  try{const tr=await fetch(TRANSLATIONS_URL);if(tr.ok){const t=await tr.json();translations=t.translations||{};}}catch(e){console.warn("Traduções não carregadas; usando texto original.",e);}
  allSkills.sort((a,b)=>{const c=(classOrder[a.classId]??99)-(classOrder[b.classId]??99);if(c)return c;const w=weaponOrder.indexOf(a.weaponId)-weaponOrder.indexOf(b.weaponId);if(w)return w;return (Number(a.skillTreeIndex)||0)-(Number(b.skillTreeIndex)||0)||(Number(a.masteryIndex)||0)-(Number(b.masteryIndex)||0);});
  selectedId=null;
  renderCards();
 }catch(error){
  console.error(error);$("skills-count").textContent="ERRO AO CARREGAR";$("skills-resultLabel").textContent="Falha ao abrir os dados: "+(error&&error.message||String(error));
  $("skills-cards").innerHTML='<div class="no-results">Não foi possível carregar o catálogo. Erro: '+escapeHtml(error&&error.message||String(error))+'</div>';
 }
}
const skillsReady=init();
window.ChronoSkillsSearchAdapter={
 async getRecords(){
  await skillsReady;
  return allSkills.filter(skill=>kindOf(skill)!=="active_upgrade").map(skill=>{
   const upgrades=upgradesFor(skill);
   const upgradeText=upgrades.map(upgrade=>({name:upgrade.name,descriptions:upgrade.descriptions,translation:translations[String(upgrade.id)]||""}));
   return {id:String(skill.id),kind:"skill",category:"Habilidades",item:skill,detail:{className:classNames[skill.classId]||skill.classId,weaponName:weaponNames[skill.weaponId]||skill.weaponId,kind:kindLabels[typeOf(skill)]||"Habilidade",descriptions:skill.descriptions||{},translation:translations[String(skill.id)]||"",upgrades:upgradeText}};
  });
 },
 open(id){
  const skill=allSkills.find(entry=>String(entry.id)===String(id));
  if(!skill)return false;
  ["skills-search","skills-classFilter","skills-weaponFilter","skills-typeFilter"].forEach(filterId=>{const control=$(filterId);if(control)control.value="";});
  selectedId=String(id);renderCards();
  document.querySelector('.header-nav [data-tab="skills"]')?.click();
  $("skills-detail")?.scrollIntoView({behavior:"smooth",block:"start"});
  return true;
 }
};
}());
