(function(){
"use strict";
let sets=[];
const favoritesKey="chronoDressingRoomFavoritesV1";
const $=id=>document.getElementById(id);
const esc=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
let selectedId="dark-mane";
let nameFilter="";
let rarityFilter="";
let favorites=[];
let equipmentById=new Map();

function readFavorites(){
 try{
  const saved=JSON.parse(localStorage.getItem(favoritesKey)||"[]");
  return Array.isArray(saved)?saved.filter(id=>sets.some(set=>set.id===id)):[];
 }catch(error){return []}
}
function saveFavorites(){
 try{localStorage.setItem(favoritesKey,JSON.stringify(favorites));return true}
 catch(error){$("dressing-status").textContent="Não foi possível salvar os favoritos neste navegador.";return false}
}
function selectedSet(){return sets.find(set=>set.id===selectedId)||sets[0]}
function equipmentImage(item){
 const path=String(item?.icon||"").trim();
 if(!path)return "";
 let assetPath=path;
 if(/^https?:\/\//i.test(assetPath)){
  try{assetPath=new URL(assetPath).pathname}catch(error){return ""}
 }
 assetPath=assetPath.replace(/^\/(?:chrono-odyssey\/)?/i,"").replace(/\.(?:png|jpe?g|webp)$/i,"");
 return assetPath?"https://cdn.questlog.gg/chrono-odyssey/"+assetPath+".webp":"";
}
function itemImagesMarkup(set){
 const items=set.itemIds.map(id=>equipmentById.get(id)).filter(Boolean);
 if(!items.length)return '<span class="dressing-set-items-empty">Imagens dos equipamentos indisponíveis</span>';
 return '<span class="dressing-set-item-images" aria-label="Peças do conjunto">'+items.map(item=>{
  const src=equipmentImage(item);
  const rarityClass="rarity-"+({"Comum":"common","Incomum":"uncommon","Raro":"rare","Épico":"epic","Lendário":"legendary"}[set.rarity]||"common");
  return src?'<img class="'+rarityClass+'" src="'+esc(src)+'" alt="'+esc(item.name)+'" title="'+esc(item.name)+'" loading="lazy" decoding="async" referrerpolicy="no-referrer">':'';
 }).join("")+'</span>';
}
function renderCatalog(){
 const filteredSets=sets.filter(set=>(!nameFilter||set.name.toLocaleLowerCase("pt-BR").includes(nameFilter))&&(!rarityFilter||set.rarity===rarityFilter));
 $("dressing-items").innerHTML=filteredSets.map(set=>{
  const selected=set.id===selectedId;
  const favorite=favorites.includes(set.id);
  return '<article class="dressing-set-card'+(selected?' is-selected':'')+'">'+
   '<button type="button" class="dressing-set-select" data-select-set="'+esc(set.id)+'" aria-pressed="'+selected+'">'+
    '<span class="dressing-set-name">'+esc(set.name)+' <small>'+esc(set.rarity)+'</small></span>'+
    (!set.src?'<span class="dressing-set-image-status">Imagem ainda não cadastrada</span>':'')+
    itemImagesMarkup(set)+
   '</button>'+
   '<button type="button" class="dressing-favorite-toggle'+(favorite?' is-favorite':'')+'" data-toggle-favorite="'+esc(set.id)+'" aria-label="'+(favorite?'Remover ':'Adicionar ')+esc(set.name)+' '+(favorite?'dos':'aos')+' favoritos" aria-pressed="'+favorite+'">'+(favorite?'★':'☆')+'</button>'+
  '</article>';
 }).join("");
}
function renderPreview(){
 const set=selectedSet();
 const image=$("dressing-preview-image");
 const message=$("dressing-preview-error");
 if(!set){
  image.hidden=true;
  message.textContent="Carregando conjuntos...";
  message.hidden=false;
  return;
 }
 $("dressing-preview-title").textContent=set.name;
 image.alt="Personagem usando o conjunto "+set.name;
 image.hidden=true;
 image.removeAttribute("src");
 if(!set.src){
  message.textContent="Imagem ainda não cadastrada.";
  message.hidden=false;
  return;
 }
 message.textContent="Não foi possível carregar a imagem cadastrada. Confira o arquivo na pasta de conjuntos.";
 message.hidden=true;
 image.onerror=()=>{
  image.hidden=true;
  message.hidden=false;
 };
 image.onload=()=>{
  image.hidden=false;
  message.hidden=true;
 };
 image.src=set.src;
}
function renderFavorites(){
 const list=$("dressing-favorites-list");
 if(!favorites.length){
  list.innerHTML='<p class="dressing-favorites-empty">Seus conjuntos favoritos aparecerão aqui. Use a estrela nos cards para adicioná-los.</p>';
  return;
 }
 list.innerHTML=favorites.map(id=>{
  const set=sets.find(item=>item.id===id);
  if(!set)return "";
  return '<article class="dressing-favorite-card">'+
   '<button type="button" class="dressing-favorite-open" data-select-set="'+esc(set.id)+'">'+
    (set.src?'<img src="'+esc(set.src)+'" alt="" loading="lazy" decoding="async">':'<span class="dressing-favorite-image-missing">Imagem não cadastrada</span>')+'<span>'+esc(set.name)+'</span>'+
   '</button>'+
   '<button type="button" class="dressing-favorite-remove" data-toggle-favorite="'+esc(set.id)+'" aria-label="Remover '+esc(set.name)+' dos favoritos">×</button>'+
  '</article>';
 }).join("");
}
function render(){
 renderCatalog();
 renderPreview();
 renderFavorites();
 $("dressing-count").textContent=sets.filter(set=>(!nameFilter||set.name.toLocaleLowerCase("pt-BR").includes(nameFilter))&&(!rarityFilter||set.rarity===rarityFilter)).length+" DE "+sets.length+" CONJUNTOS";
}
$("dressing-set-name-filter").addEventListener("input",event=>{nameFilter=event.target.value.trim().toLocaleLowerCase("pt-BR");renderCatalog();$("dressing-count").textContent=sets.filter(set=>(!nameFilter||set.name.toLocaleLowerCase("pt-BR").includes(nameFilter))&&(!rarityFilter||set.rarity===rarityFilter)).length+" DE "+sets.length+" CONJUNTOS";});
$("dressing-set-rarity-filter").addEventListener("change",event=>{rarityFilter=event.target.value;renderCatalog();$("dressing-count").textContent=sets.filter(set=>(!nameFilter||set.name.toLocaleLowerCase("pt-BR").includes(nameFilter))&&(!rarityFilter||set.rarity===rarityFilter)).length+" DE "+sets.length+" CONJUNTOS";});
document.addEventListener("click",event=>{
 const select=event.target.closest("[data-select-set]");
 if(select){
  selectedId=select.dataset.selectSet;
  render();
  return;
 }
 const toggle=event.target.closest("[data-toggle-favorite]");
 if(toggle){
  const id=toggle.dataset.toggleFavorite;
  favorites=favorites.includes(id)?favorites.filter(item=>item!==id):[...favorites,id];
  if(saveFavorites())render();
 }
});
Promise.all([
 fetch("./data/armor-export.json",{cache:"no-store"}),
 fetch("./data/dressing-room-sets.json",{cache:"no-store"})
]).then(async responses=>{
 if(!responses[0].ok)throw new Error("Catálogo de equipamentos indisponível.");
 if(!responses[1].ok)throw new Error("Lista automática de conjuntos indisponível.");
 return Promise.all(responses.map(response=>response.json()));
}).then(([armorData,setsData])=>{
 const items=Array.isArray(armorData)?armorData:(Array.isArray(armorData.items)?armorData.items:[]);
 equipmentById=new Map(items.map(item=>[String(item.id),item]));
 sets=Array.isArray(setsData.sets)?setsData.sets:[];
 favorites=readFavorites();
 if(!sets.some(set=>set.id===selectedId))selectedId=sets[0]?.id||"";
 render();
}).catch(error=>{
 $("dressing-items").innerHTML='<p class="dressing-favorites-empty">Não foi possível carregar o catálogo do Provador: '+esc(error.message)+'</p>';
 renderPreview();
 renderFavorites();
 $("dressing-count").textContent="CATÁLOGO INDISPONÍVEL";
});
})();