(function(){
"use strict";
const input=document.getElementById("global-search-input"),results=document.getElementById("global-search-results"),clear=document.getElementById("global-search-clear"),status=document.getElementById("global-search-status");
if(!input||!results||input.dataset.ready)return;input.dataset.ready="true";
const categoryOrder=["Armas","Armaduras","Acessórios","Materiais e Recursos","Habilidades"];
const categoryIcons={"Armas":"⚔","Armaduras":"⬡","Acessórios":"✧","Materiais e Recursos":"◇","Habilidades":"✦"};
let records=[],recordsPromise=null,timer=null,activeIndex=-1,currentResults=[];
const normalize=value=>String(value==null?"":value).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("pt-BR");
function escapeHtml(value){return String(value==null?"":value).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));}
function collectText(value,out=[]){
 if(value==null)return out;
 if(typeof value==="string"){if(value.trim())out.push(value);return out;}
 if(typeof value==="number"||typeof value==="boolean")return out;
 if(Array.isArray(value)){value.forEach(entry=>collectText(entry,out));return out;}
 if(typeof value==="object"){Object.entries(value).forEach(([key,entry])=>{if(!/^(icon|image|imageurl|url|createdat|updatedat|language)$/i.test(key))collectText(entry,out);});}
 return out;
}
function iconSource(record){
 const item=record.item||{},icon=String(item.icon||"").trim();if(!icon)return "";
 if(record.kind==="skill"){let path=icon.replace(/\.([^./]+)$/,"");return "https://cdn.questlog.gg/chrono-odyssey"+path+".webp";}
 let path=icon.replace(/^\/(?:chrono-odyssey\/)?/i,"").replace(/\.(?:png|jpe?g|webp)$/i,"");
 return "https://cdn.questlog.gg/chrono-odyssey/"+path+".webp";
}
function rarity(record){
 const grade=Number(record.item?.grade);
 return Number.isInteger(grade)&&grade>=0&&grade<=4?["Comum","Incomum","Raro","Épico","Lendário"][grade]:"";
}
function rarityColor(record){
 const grade=Number(record.item?.grade);
 return ["#aab2b8","#65a875","#6da8d7","#b18ad8","#e5bd58"][grade]||"#aab2b8";
}
function meta(record){
 const d=record.detail||{},item=record.item||{};
 if(record.kind==="skill")return [d.className,d.weaponName,d.kind].filter(Boolean).join(" · ");
 if(record.kind==="weapon")return [item.subCategory,item.id?"ID "+item.id:""].filter(Boolean).join(" · ");
 if(record.kind==="armor")return [item.subCategory,item.id?"ID "+item.id:""].filter(Boolean).join(" · ");
 if(record.kind==="accessory")return [item.subCategory,item.id?"ID "+item.id:""].filter(Boolean).join(" · ");
 return [item.subCategory,item.itemInfo?.tier?"Tier "+item.itemInfo.tier:"",item.id?"ID "+item.id:""].filter(Boolean).join(" · ");
}
function makeSearchRecords(source){
 return source.map(record=>({...record,_search:normalize(collectText({item:record.item,detail:record.detail}).concat([record.id,record.item?.name]).join(" "))}));
}
async function loadRecords(){
 if(!recordsPromise)recordsPromise=(async()=>{
  const app=window.ChronoAppSearchAdapter,skills=window.ChronoSkillsSearchAdapter;
  if(!app||!skills)throw new Error("Os catálogos ainda não estão prontos.");
  const [items,abilities]=await Promise.all([app.getRecords(),skills.getRecords()]);
  records=makeSearchRecords(items.concat(abilities));return records;
 })();
 return recordsPromise;
}
function render(list,query){
 currentResults=list;activeIndex=-1;
 if(!list.length){results.innerHTML='<div class="global-search-empty">Nenhum resultado encontrado.</div>';return;}
 const groups=categoryOrder.map(category=>({category,items:list.filter(record=>record.category===category)})).filter(group=>group.items.length);
 results.innerHTML=groups.map(group=>'<section class="global-search-group"><div class="global-search-group-title">'+escapeHtml(group.category)+' <span>· '+group.items.length+'</span></div>'+group.items.map(record=>{
  const image=iconSource(record),grade=rarity(record),color=rarityColor(record),name=record.item?.name||"Registro sem nome";
  return '<button type="button" class="global-search-option" role="option" aria-selected="false" data-kind="'+escapeHtml(record.kind)+'" data-id="'+escapeHtml(record.id)+'"'+(grade?' style="--rarity-color:'+color+'"':'')+'><span class="global-search-option-image">'+(image?'<img src="'+escapeHtml(image)+'" alt="" loading="lazy" onerror="this.style.display=\'none\'">':escapeHtml(categoryIcons[group.category]||"✧"))+'</span><span class="global-search-option-copy"><span class="global-search-option-name">'+escapeHtml(name)+'</span><span class="global-search-option-meta">'+escapeHtml(meta(record))+'</span></span>'+(grade?'<span class="global-search-rarity">'+escapeHtml(grade)+'</span>':'')+'</button>';
 }).join("")+'</section>').join("");
}
function rank(record,q){
 const name=normalize(record.item?.name||"");
 if(name===q)return 0;if(name.startsWith(q))return 1;if(name.includes(q))return 2;if(normalize(record.id)===q)return 3;return 4;
}
async function search(){
 const query=input.value.trim(),q=normalize(query);
 clear.hidden=!query;input.setAttribute("aria-expanded","true");
 if(q.length<2){results.hidden=true;input.setAttribute("aria-expanded","false");results.innerHTML="";status.textContent="Digite pelo menos duas letras para pesquisar.";return;}
 results.hidden=false;results.innerHTML='<div class="global-search-loading">Preparando a busca global…</div>';
 try{
  const source=await loadRecords();if(normalize(input.value.trim())!==q)return;
  const matches=source.filter(record=>record._search.includes(q));
  const found=categoryOrder.flatMap(category=>matches.filter(record=>record.category===category).sort((a,b)=>rank(a,q)-rank(b,q)||String(a.item?.name||"").localeCompare(String(b.item?.name||""),"pt-BR")));
  render(found,q);status.textContent=matches.length+" resultados encontrados.";
 }catch(error){results.innerHTML='<div class="global-search-empty">Não foi possível carregar a busca. Tente novamente.</div>';status.textContent="Erro ao carregar a busca global.";recordsPromise=null;console.error("Busca global:",error);}
}
function scheduleSearch(){clearTimeout(timer);timer=setTimeout(search,180);}
function close(){results.hidden=true;input.setAttribute("aria-expanded","false");activeIndex=-1;}
function selectOption(button){
 const kind=button.dataset.kind,id=button.dataset.id;let opened=false;
 if(kind==="skill")opened=window.ChronoSkillsSearchAdapter?.open(id)===true;
 else opened=window.ChronoAppSearchAdapter?.open(kind,id)===true;
 if(opened){close();input.value="";clear.hidden=true;status.textContent="Registro aberto.";input.blur();}
}
input.addEventListener("input",scheduleSearch);
input.addEventListener("focus",()=>{if(input.value.trim().length>=2)search()});
clear.addEventListener("click",()=>{input.value="";clear.hidden=true;close();input.focus();status.textContent="Busca limpa."});
results.addEventListener("click",event=>{const button=event.target.closest(".global-search-option");if(button)selectOption(button);});
input.addEventListener("keydown",event=>{
 if(results.hidden)return;
 const options=[...results.querySelectorAll(".global-search-option")];
 if(event.key==="ArrowDown"&&options.length){event.preventDefault();activeIndex=Math.min(activeIndex+1,options.length-1);}
 else if(event.key==="ArrowUp"&&options.length){event.preventDefault();activeIndex=Math.max(activeIndex-1,0);}
 else if(event.key==="Enter"&&activeIndex>=0&&options[activeIndex]){event.preventDefault();selectOption(options[activeIndex]);}
 else if(event.key==="Escape"){close();}
 else return;
 options.forEach((option,index)=>{option.setAttribute("aria-selected",String(index===activeIndex));if(index===activeIndex)option.scrollIntoView({block:"nearest"});});
});
document.addEventListener("click",event=>{if(!event.target.closest(".global-search"))close();});
})();
