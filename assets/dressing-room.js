(function(){
"use strict";
const sets=[
  {
    "id": "ancestral",
    "name": "Ancestral",
    "src": "./assets/images/dressing-room/sets/ancestral.png"
  },
  {
    "id": "arbiter-plate",
    "name": "Arbiter Plate",
    "src": "./assets/images/dressing-room/sets/arbiter-plate.png"
  },
  {
    "id": "arcane-keeper-velvet",
    "name": "Arcane Keeper Velvet",
    "src": "./assets/images/dressing-room/sets/arcane-keeper-velvet.png"
  },
  {
    "id": "azure-wing",
    "name": "Azure Wing",
    "src": "./assets/images/dressing-room/sets/azure-wing.png"
  },
  {
    "id": "black-rock",
    "name": "Black Rock",
    "src": "./assets/images/dressing-room/sets/black-rock.png"
  },
  {
    "id": "bluescale",
    "name": "Bluescale",
    "src": "./assets/images/dressing-room/sets/bluescale.png"
  },
  {
    "id": "crescent",
    "name": "Crescent",
    "src": "./assets/images/dressing-room/sets/crescent.png"
  },
  {
    "id": "dark-mane",
    "name": "Dark Mane",
    "src": "./assets/images/dressing-room/sets/dark-mane.png"
  },
  {
    "id": "guardian-plate",
    "name": "Guardian Plate",
    "src": "./assets/images/dressing-room/sets/guardian-plate.png"
  }
];
const favoritesKey="chronoDressingRoomFavoritesV1";
const $=id=>document.getElementById(id);
const esc=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
let selectedId="dark-mane";
let favorites=readFavorites();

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
function renderCatalog(){
 $("dressing-items").innerHTML=sets.map(set=>{
  const selected=set.id===selectedId;
  const favorite=favorites.includes(set.id);
  return '<article class="dressing-set-card'+(selected?' is-selected':'')+'">'+
   '<button type="button" class="dressing-set-select" data-select-set="'+esc(set.id)+'" aria-pressed="'+selected+'">'+
    '<img src="'+esc(set.src)+'" alt="" loading="lazy" decoding="async">'+
    '<span>'+esc(set.name)+'</span>'+
   '</button>'+
   '<button type="button" class="dressing-favorite-toggle'+(favorite?' is-favorite':'')+'" data-toggle-favorite="'+esc(set.id)+'" aria-label="'+(favorite?'Remover ':'Adicionar ')+esc(set.name)+' '+(favorite?'dos':'aos')+' favoritos" aria-pressed="'+favorite+'">'+(favorite?'★':'☆')+'</button>'+
  '</article>';
 }).join("");
}
function renderPreview(){
 const set=selectedSet();
 $("dressing-preview-image").src=set.src;
 $("dressing-preview-image").alt="Personagem usando o conjunto "+set.name;
 $("dressing-preview-title").textContent=set.name;
 $("dressing-preview-image").onerror=()=>{
  $("dressing-preview-image").hidden=true;
  $("dressing-preview-error").hidden=false;
 };
 $("dressing-preview-image").onload=()=>{
  $("dressing-preview-image").hidden=false;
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
 $("dressing-count").textContent=sets.length+" CONJUNTOS";
}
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
render();
})();