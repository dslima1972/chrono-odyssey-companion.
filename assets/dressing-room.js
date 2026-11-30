(function(){
"use strict";
const sets=[
 {id:"ancestral",name:"Ancestral",rarity:"Épico",src:"./assets/images/dressing-room/sets/ancestral.png",itemIds:["11671203","11672203","11673201","11674201","11675201","11677204"]},
 {id:"arbiter-plate",name:"Arbiter Plate",rarity:"Lendário",src:"./assets/images/dressing-room/sets/arbiter-plate.png",itemIds:["11271503","11272503","11273503","11274503","11275503"]},
 {id:"arcane-keeper-velvet",name:"Arcane Keeper Velvet",rarity:"Lendário",src:"./assets/images/dressing-room/sets/arcane-keeper-velvet.png",itemIds:["11251510","11252510","11253510","11254510","11255510"]},
 {id:"azure-wing",name:"Azure Wing",rarity:"Lendário",src:"./assets/images/dressing-room/sets/azure-wing.png",itemIds:["11251509","11252509","11253509","11254509","11255509"]},
 {id:"black-rock",name:"Black Rock",rarity:"Lendário",src:"./assets/images/dressing-room/sets/black-rock.png",itemIds:["11261503","11262503","11263503","11264503","11265503"]},
 {id:"bluescale",name:"Bluescale",rarity:"Lendário",src:"./assets/images/dressing-room/sets/bluescale.png",itemIds:["11251508","11252508","11253508","11254508","11255508"]},
 {id:"crescent",name:"Crescent",rarity:"Lendário",src:"./assets/images/dressing-room/sets/crescent.png",itemIds:["11271501","11272501","11273501","11274501","11275501"]},
 {id:"dark-mane",name:"Dark Mane",rarity:"Lendário",src:"./assets/images/dressing-room/sets/dark-mane.png",itemIds:["11271504","11272504","11273504","11274504","11275504"]},
 {id:"guardian-plate",name:"Guardian Plate",rarity:"Lendário",src:"./assets/images/dressing-room/sets/guardian-plate.png",itemIds:["11271505","11272505","11273505","11274505","11275505"]},
 {id:"crimson-chain",name:"Crimson Chain",rarity:"Lendário",src:"./assets/images/dressing-room/sets/crimson-chain.png",itemIds:["11271508","11272508","11273508","11274508","11275508"]},
 {id:"crimson-scorpion",name:"Crimson Scorpion",rarity:"Lendário",src:"./assets/images/dressing-room/sets/crimson-scorpion.png",itemIds:["11261510","11262510","11263510","11264510","11265510"]},
 {id:"crimson-warlock",name:"Crimson Warlock",rarity:"Lendário",src:"./assets/images/dressing-room/sets/crimson-warlock.webp",itemIds:["11251507","11252507","11253507","11254507","11255507"]},
 {id:"darkwing",name:"Darkwing",rarity:"Lendário",src:"./assets/images/dressing-room/sets/darkwing.webp",itemIds:["11251505","11252505","11253505","11254505","11255505"]},
 {id:"fallen-knight",name:"Fallen Knight",rarity:"Lendário",src:"./assets/images/dressing-room/sets/fallen-knight.webp",itemIds:["11271506","11272506","11273506","11274506","11275506"]},
 {id:"forerunner",name:"Forerunner",rarity:"Lendário",src:"./assets/images/dressing-room/sets/forerunner.webp",itemIds:["11251504","11252504","11253504","11254504","11255504"]},
 {id:"frontier-defender",name:"Frontier Defender",rarity:"Lendário",src:"./assets/images/dressing-room/sets/frontier-defender.webp",itemIds:["11271507","11272507","11273507","11274507","11275507"]},
 {id:"golden-defender-plate",name:"Golden Defender Plate",rarity:"Lendário",src:"./assets/images/dressing-room/sets/golden-defender-plate.webp",itemIds:["11271509","11272509","11273509","11274509","11275509"]},
 {id:"golden-scale",name:"Golden Scale",rarity:"Lendário",src:"./assets/images/dressing-room/sets/golden-scale.webp",itemIds:["11271510","11272510","11273510","11274510","11275510"]},
 {id:"guerillas",name:"Guerillas",rarity:"Lendário",src:"./assets/images/dressing-room/sets/guerillas.webp",itemIds:["11251501","11252501","11253501","11254501","11255501"]},
 {id:"ichnus-hunter",name:"Ichnus Hunter",rarity:"Lendário",src:"./assets/images/dressing-room/sets/ichnus-hunter.webp",itemIds:["11261502","11262502","11263502","11264502","11265502"]},
 {id:"lamia-slayer",name:"Lamia Slayer",rarity:"Lendário",src:"./assets/images/dressing-room/sets/lamia-slayer.webp",itemIds:["11261509","11262509","11263509","11264509","11265509"]}
];
const favoritesKey="chronoDressingRoomFavoritesV1";
const $=id=>document.getElementById(id);
const esc=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
let selectedId="dark-mane";
let nameFilter="";
let rarityFilter="";
let favorites=readFavorites();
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
    itemImagesMarkup(set)+
   '</button>'+
   '<button type="button" class="dressing-favorite-toggle'+(favorite?' is-favorite':'')+'" data-toggle-favorite="'+esc(set.id)+'" aria-label="'+(favorite?'Remover ':'Adicionar ')+esc(set.name)+' '+(favorite?'dos':'aos')+' favoritos" aria-pressed="'+favorite+'">'+(favorite?'★':'☆')+'</button>'+
  '</article>';
 }).join("");
}
function renderPreview(){
 const set=selectedSet();
 const image=$("dressing-preview-image");
 image.hidden=false;
 image.src=set.src;
 image.alt="Personagem usando o conjunto "+set.name;
 $("dressing-preview-title").textContent=set.name;
 image.onerror=()=>{
  image.hidden=true;
  $("dressing-preview-error").hidden=false;
 };
 image.onload=()=>{
  image.hidden=false;
  $("dressing-preview-error").hidden=true;
 };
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
    '<img src="'+esc(set.src)+'" alt="" loading="lazy" decoding="async"><span>'+esc(set.name)+'</span>'+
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
fetch("./data/armor-export.json",{cache:"no-store"}).then(response=>{
 if(!response.ok)throw new Error("Catálogo de equipamentos indisponível.");
 return response.json();
}).then(data=>{
 const items=Array.isArray(data)?data:(Array.isArray(data.items)?data.items:[]);
 equipmentById=new Map(items.map(item=>[String(item.id),item]));
 render();
}).catch(error=>{
 $("dressing-items").innerHTML='<p class="dressing-favorites-empty">Não foi possível carregar as imagens das peças: '+esc(error.message)+'</p>';
 renderPreview();
 renderFavorites();
 $("dressing-count").textContent=sets.length+" CONJUNTOS";
});
renderPreview();
renderFavorites();
})();