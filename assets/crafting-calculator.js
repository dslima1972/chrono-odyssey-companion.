/* Calculadora de Crafting — expansão recursiva de componentes fabricáveis. */
(function(){
 "use strict";
 const root=document.getElementById("crafting-calculator-view");
 if(!root||root.dataset.ready==="true")return;
 root.dataset.ready="true";
 const $=id=>root.querySelector("#"+id);
 const state={index:new Map(),catalog:new Map(),products:[],queue:[],componentRecipes:{},expandedComponents:new Set(),inventory:{},search:"",rarityFilter:"",activeProductId:"",loading:true,error:""};
 const escape=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
 const rarityColor=item=>{const grade=Number(item?.grade);return Number.isInteger(grade)&&grade>=0&&grade<=4?["var(--common)","var(--uncommon)","var(--rare)","var(--epic)","var(--legendary)"][grade]:"var(--common)"};
 const imageMarkup=(item,extraClass="")=>{
  let path=String(item&&item.icon||"").trim();if(!path)return '<span class="craft-calc-image-placeholder">✧</span>';
  if(path.startsWith("http")){try{path=new URL(path).pathname}catch(e){return '<span class="craft-calc-image-placeholder">✧</span>'}}
  if(path.startsWith("/chrono-odyssey/"))path=path.slice(16);else if(path.startsWith("/"))path=path.slice(1);
  const suffixes=[".png",".jpg",".jpeg",".webp"];for(const suffix of suffixes)if(path.toLowerCase().endsWith(suffix)){path=path.slice(0,-suffix.length);break;}
  const parts=path.split("/"),file=parts.pop()||"",dot=file.lastIndexOf(".");
  const normalized=dot>0&&file.slice(0,dot)===file.slice(dot+1)?[...parts,file.slice(0,dot)].join("/"):path;
  const bases=[normalized,...(normalized!==path?[path]:[])],formats=[".webp",".png",".jpg",".jpeg"],candidates=[];
  bases.forEach(base=>formats.forEach(ext=>candidates.push("https://cdn.questlog.gg/chrono-odyssey/"+base+ext)));
  return '<span class="craft-calc-image" style="--rarity:'+escape(rarityColor(item))+'"><img class="'+escape(extraClass)+'" src="'+escape(candidates[0])+'" data-image-candidates="'+escape(JSON.stringify(candidates))+'" data-image-index="0" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"></span>';
 };
 function advanceImage(img){
  let candidates=[];try{candidates=JSON.parse(img.dataset.imageCandidates||"[]")}catch(e){}
  const next=Number(img.dataset.imageIndex||0)+1;
  if(next<candidates.length){img.dataset.imageIndex=String(next);img.src=candidates[next];}
  else img.closest(".craft-calc-image")?.classList.add("image-missing");
 }
 function bindImageFallback(host){
  host.querySelectorAll("img[data-image-candidates]").forEach(img=>{
   if(img.dataset.fallbackBound!=="true"){
    img.dataset.fallbackBound="true";img.addEventListener("error",()=>advanceImage(img));
   }
   if(img.complete&&img.naturalWidth===0&&!img.dataset.imageRetried){img.dataset.imageRetried="true";advanceImage(img);}
  });
 }
 const inventoryKey="chrono-odyssey-crafting-inventory-v1";
 try{const saved=JSON.parse(localStorage.getItem(inventoryKey)||"{}");if(saved&&typeof saved==="object"&&!Array.isArray(saved))state.inventory=saved;}catch(e){}
 const numeric=value=>{
  if(typeof value==="number")return Number.isFinite(value)?value:NaN;
  const text=String(value??"").trim().replace(/\s/g,"").replace(/\.(?=\d{3}(?:\D|$))/g,"").replace(",",".");
  const number=Number(text);return Number.isFinite(number)?number:NaN;
 };
 const idOf=value=>String(value??"").replace(/^item-/,"");
 const outputCount=entry=>numeric(entry?.output?.count);
 const getRecipe=(product,recipeId)=>{
  if(!product)return null;
  if(recipeId)return product.recipes.find(entry=>String(entry.recipe.id)===String(recipeId))||null;
  return product.recipes.length===1?product.recipes[0]:null;
 };
 function buildProducts(recipes){
  const index=new Map();
  recipes.forEach(recipe=>{
   (Array.isArray(recipe.recipeOutputItems)?recipe.recipeOutputItems:[]).forEach(output=>{
    const id=idOf(output.id);if(!id)return;
    if(!index.has(id))index.set(id,{id,name:output.name||"Item sem nome",icon:output.icon||"",grade:output.grade,category:output.mainCategory||"",recipes:[]});
    const product=index.get(id);
    product.recipes.push({recipe,output});
    if((!product.name||product.name==="Item sem nome")&&output.name)product.name=output.name;
   });
  });
  return [...index.values()].map(product=>{
   product.recipes.sort((a,b)=>String(a.recipe.name||"").localeCompare(String(b.recipe.name||""),"pt-BR"));
   return product;
  }).sort((a,b)=>a.name.localeCompare(b.name,"pt-BR"));
 }
 function selectedProduct(id){return state.products.find(product=>product.id===String(id));}
 function renderPicker(){
  const host=$("crafting-product-results"),selected=selectedProduct(state.activeProductId),scrollTop=host.scrollTop;
  const query=state.search.trim().toLocaleLowerCase("pt-BR");
  const rows=state.products.filter(product=>(!query||product.name.toLocaleLowerCase("pt-BR").includes(query)||product.id.includes(query))&&(!state.rarityFilter||String(product.grade)===state.rarityFilter));
  host.innerHTML=rows.length?rows.map(product=>'<button type="button" class="craft-calc-product-option '+(product.id===state.activeProductId?"selected":"")+'" data-product-id="'+escape(product.id)+'" role="option" aria-selected="'+(product.id===state.activeProductId)+'">'+imageMarkup(product)+'<span class="craft-calc-product-copy"><strong>'+escape(product.name)+'</strong><small>#'+escape(product.id)+'</small></span><span class="craft-calc-product-recipes">'+product.recipes.length+' receita'+(product.recipes.length===1?"":"s")+'</span></button>').join(""):'<div class="craft-calc-empty">'+(state.loading?"Carregando itens…":"Nenhum item encontrado para essa busca.")+'</div>';
  host.scrollTop=scrollTop;
  bindImageFallback(host);
  const selectedHost=$("crafting-product-selected");
  selectedHost.innerHTML=selected?'<div class="craft-calc-selected-product">'+imageMarkup(selected)+'<span><strong>'+escape(selected.name)+'</strong><small>#'+escape(selected.id)+'</small></span></div>':'<div class="craft-calc-selected-placeholder">Selecione um item na lista acima.</div>';
  bindImageFallback(selectedHost);
  $("crafting-add").disabled=state.loading||!selected||!(numeric($("crafting-quantity").value)>0);
 }
 function render(){
  renderPicker();
  $("crafting-status").textContent=state.loading?"Carregando receitas…":state.error||state.products.length+" itens disponíveis para fabricação.";
  renderQueue();
 }
 function renderQueue(){
  const host=$("crafting-queue");
  if(!state.queue.length){
   host.innerHTML='<div class="craft-calc-empty">Adicione um ou mais itens para começar a calcular os materiais.</div>';
  }else{
   host.innerHTML=state.queue.map((item,index)=>{
    const product=selectedProduct(item.productId);
    if(!product)return "";
    const chosen=getRecipe(product,item.recipeId);
    const options=(product.recipes.length>1?'<option value="">Escolha uma receita…</option>':"")+product.recipes.map(entry=>{
     const count=outputCount(entry);
     const countLabel=count>0?count+" por execução":"quantidade produzida não informada";
     return '<option value="'+escape(entry.recipe.id)+'" '+(String(entry.recipe.id)===String(chosen?.recipe.id)?"selected":"")+'>'+escape(entry.recipe.name||"Receita")+" · "+escape(countLabel)+'</option>';
    }).join("");
    return '<article class="craft-calc-queue-item" data-queue-index="'+index+'"><div class="craft-calc-item-heading">'+imageMarkup(product)+'<span class="craft-calc-queue-copy"><strong>'+escape(product.name)+'</strong><small>#'+escape(product.id)+'</small></span><button type="button" class="craft-calc-remove" data-action="remove" aria-label="Remover '+escape(product.name)+'">Remover</button></div><div class="craft-calc-item-controls"><label>Quantidade desejada<input type="number" min="1" step="1" value="'+escape(item.quantity)+'" data-field="quantity"></label><label>Receita<select data-field="recipe">'+options+'</select></label></div></article>';
   }).join("");
  }
  bindImageFallback(host);
  renderTotals();
 }
 function calculate(){
  const raw=new Map(),invalid=[];
  let expTotal=0,hasExp=false;
  function addRaw(input,amount){
   const id=idOf(input?.id),catalog=state.catalog.get(id)||{},product=state.index.get(id);
   const count=numeric(input?.count);
   if(!id||!(count>=0)||!Number.isFinite(amount)){invalid.push(input?.name||"Ingrediente sem identificação");return;}
   const metadata={...catalog,...input,id,name:input?.name||product?.name||catalog.name||"Item sem nome",icon:input?.icon||product?.icon||catalog.icon||"",grade:input?.grade??product?.grade??catalog.grade};
   if(!raw.has(id))raw.set(id,{...metadata,count:0});
   raw.get(id).count+=amount;
  }
  state.queue.forEach(item=>{
   const product=selectedProduct(item.productId),entry=product&&getRecipe(product,item.recipeId);
   if(!product||!entry){invalid.push(product?.name||item.productId);return;}
   const quantity=Math.floor(numeric(item.quantity)),produced=outputCount(entry);
   if(!(quantity>0)||!(produced>0)){invalid.push(product.name+" (quantidade ou produção inválida)");return;}
   const runs=Math.ceil(quantity/produced),inputs=Array.isArray(entry.recipe.recipeInputItems)?entry.recipe.recipeInputItems:[];
   if(!inputs.length){invalid.push(product.name+" (receita sem ingredientes)");return;}
   inputs.forEach(input=>addRaw(input,numeric(input.count)*runs));
   const exp=numeric(entry.recipe.abilityRewardExp);
   if(Number.isFinite(exp)){expTotal+=exp*runs;hasExp=true;}
  });
  return {raw:[...raw.values()].sort((a,b)=>a.name.localeCompare(b.name,"pt-BR")),invalid:[...new Set(invalid)],expTotal,hasExp};
 }
 function componentRecipeOptions(product,chosen){
  return '<option value="">Escolha uma receita…</option>'+product.recipes.map(entry=>{
   const count=outputCount(entry),label=count>0?count+" por execução":"produção não informada";
   return '<option value="'+escape(entry.recipe.id)+'" '+(String(entry.recipe.id)===String(chosen?.recipe.id)?"selected":"")+'>'+escape(entry.recipe.name||"Receita")+" · "+escape(label)+'</option>';
  }).join("");
 }
 function renderRecipeIngredients(entry,amount,path,depth){
  const produced=outputCount(entry),inputs=Array.isArray(entry.recipe.recipeInputItems)?entry.recipe.recipeInputItems:[];
  if(!(produced>0)||!inputs.length)return '<p class="craft-calc-component-empty">Os ingredientes desta receita não estão disponíveis.</p>';
  const runs=Math.ceil(amount/produced);
  return '<div class="craft-calc-component-ingredients">'+inputs.map(input=>{
   const id=idOf(input.id),catalog=state.catalog.get(id)||{},product=state.index.get(id);
   const child={...catalog,...input,id,name:input.name||product?.name||catalog.name||"Item sem nome",icon:input.icon||product?.icon||catalog.icon||"",grade:input.grade??product?.grade??catalog.grade,count:numeric(input.count)*runs};
   return '<div class="craft-calc-component-ingredient">'+imageMarkup(child)+'<span><strong>'+escape(child.name)+'</strong><small>#'+escape(child.id)+'</small></span><b>× '+escape(child.count.toLocaleString("pt-BR"))+'</b></div>'+componentDetailsMarkup(child,path,depth+1);
  }).join("")+'</div>';
 }
 function componentDetailsMarkup(row,path=[],depth=0){
  const id=idOf(row.id),product=state.index.get(id);
  if(!product||!product.recipes.length||depth>=5||path.includes(id))return "";
  const chosen=getRecipe(product,state.componentRecipes[id]),isOpen=state.expandedComponents.has(id);
  const selector=product.recipes.length>1
   ?'<label class="craft-calc-component-recipe">Receita para '+escape(row.name)+'<select data-component-recipe="'+escape(id)+'">'+componentRecipeOptions(product,chosen)+'</select></label>'
   :"";
  const body=chosen
   ?renderRecipeIngredients(chosen,row.count,path.concat(id),depth)
   :'<p class="craft-calc-component-empty">Selecione uma das receitas disponíveis para ver os materiais necessários.</p>';
  return '<details class="craft-calc-component-details" data-component-id="'+escape(id)+'" '+(isOpen?"open":"")+'><summary>Ver materiais para fabricar '+escape(row.name)+'</summary>'+selector+body+'</details>';
 }
 function renderTotals(){
  const result=calculate(),host=$("crafting-material-totals");
  if(!state.queue.length){
   host.innerHTML='<div class="craft-calc-empty">Os materiais necessários aparecerão aqui.</div>';
  }else if(result.raw.length){
   host.innerHTML='<div class="craft-calc-inventory-hint">Materiais usados diretamente nas receitas selecionadas. Informe quanto você já possui; o saldo faltante é atualizado automaticamente e salvo neste navegador.</div><div class="craft-calc-total-list">'+result.raw.map(row=>{
    const owned=Math.max(0,numeric(state.inventory[row.id])||0),missing=Math.max(0,row.count-owned);
    return '<div class="craft-calc-material-item"><div class="craft-calc-inventory-row">'+imageMarkup(row)+'<span class="craft-calc-inventory-copy"><strong>'+escape(row.name)+'</strong><small>#'+escape(row.id)+' · Necessário: '+escape(row.count.toLocaleString("pt-BR"))+'</small></span><label class="craft-calc-owned">Possui<input type="number" min="0" step="1" inputmode="numeric" value="'+escape(owned)+'" data-inventory-id="'+escape(row.id)+'" aria-label="Quantidade que possui de '+escape(row.name)+'"></label><strong class="craft-calc-missing '+(missing===0?"complete":"")+'">'+(missing===0?"Completo":"Faltam "+escape(missing.toLocaleString("pt-BR")))+'</strong></div>'+componentDetailsMarkup(row);
   }).join("")+'</div>';
  }else{
   host.innerHTML='<div class="craft-calc-warning">Não foi possível calcular ingredientes para os itens selecionados. Confira as receitas registradas.</div>';
  }
  bindImageFallback(host);
  const selectedHost=$("crafting-selected-summary");
  if(selectedHost){
   selectedHost.innerHTML=state.queue.length?state.queue.map(item=>{const product=selectedProduct(item.productId);if(!product)return "";const chosen=getRecipe(product,item.recipeId);return '<div class="craft-calc-selected-row">'+imageMarkup(product)+'<span><strong>'+escape(product.name)+'</strong><small>#'+escape(product.id)+' · Quantidade: '+escape(item.quantity)+(chosen?' · '+escape(chosen.recipe.name||"Receita"):" · Receita pendente")+'</small></span></div>';}).join(""):'<div class="craft-calc-empty">Nenhum item selecionado.</div>';
   bindImageFallback(selectedHost);
  }
  const notes=[];
  if(result.invalid.length)notes.push("Dados incompletos ou inválidos: "+result.invalid.map(escape).join(", ")+".");
  if(result.hasExp)notes.push("EXP total estimada das execuções calculadas: "+result.expTotal.toLocaleString("pt-BR")+".");
  $("crafting-calculation-notes").innerHTML=notes.map(note=>"<p>"+note+"</p>").join("");
 }
 async function load(){
  try{
   const response=await fetch("./data/chrono-odyssey-recipes.json?v=20261204-calculator5",{cache:"no-store"});
   if(!response.ok)throw new Error("Não foi possível carregar o arquivo de receitas (HTTP "+response.status+").");
   const payload=await response.json(),recipes=Array.isArray(payload.recipes)?payload.recipes:[];
   state.products=buildProducts(recipes);
   state.index=new Map(state.products.map(product=>[product.id,product]));
   try{const detailResponse=await fetch("./data/materials-and-chronotector-details.json?v=20261204-calculator5",{cache:"no-store"});if(detailResponse.ok){const detailPayload=await detailResponse.json();state.catalog=new Map(Object.values(detailPayload.catalog||{}).map(item=>[idOf(item.id||item.compoundId),item]));}}catch(detailError){console.warn("Catálogo complementar de materiais indisponível.",detailError);}
  }catch(error){state.error=error.message||"Falha ao carregar as receitas.";}
  finally{state.loading=false;render();}
 }
 $("crafting-product-search").addEventListener("input",event=>{state.search=event.target.value;renderPicker();});
 $("crafting-product-rarity").addEventListener("change",event=>{state.rarityFilter=event.target.value;renderPicker();});
 $("crafting-product-results").addEventListener("click",event=>{const option=event.target.closest("[data-product-id]");if(!option)return;state.activeProductId=option.dataset.productId;renderPicker();});
 $("crafting-quantity").addEventListener("input",()=>{const selected=selectedProduct(state.activeProductId);$("crafting-add").disabled=state.loading||!selected||!(numeric($("crafting-quantity").value)>0);});
 $("crafting-add").addEventListener("click",()=>{
  const product=selectedProduct(state.activeProductId),quantity=Math.floor(numeric($("crafting-quantity").value));
  if(!product||!(quantity>0))return;
  const existing=state.queue.find(item=>item.productId===product.id);
  if(existing)existing.quantity+=quantity;
  else state.queue.push({productId:product.id,quantity,recipeId:product.recipes.length===1?String(product.recipes[0].recipe.id):""});
  state.activeProductId="";$("crafting-quantity").value="1";render();
 });
 $("crafting-queue").addEventListener("input",event=>{
  const input=event.target.closest('[data-field="quantity"]');if(!input)return;
  const item=state.queue[Number(input.closest("[data-queue-index]").dataset.queueIndex)];
  if(item){item.quantity=Math.max(1,Math.floor(numeric(input.value)||1));renderTotals();}
 });
 $("crafting-queue").addEventListener("change",event=>{
  const select=event.target.closest('[data-field="recipe"]');if(!select)return;
  const item=state.queue[Number(select.closest("[data-queue-index]").dataset.queueIndex)];
  if(item){item.recipeId=select.value;renderQueue();}
 });
 $("crafting-queue").addEventListener("click",event=>{
  const button=event.target.closest('[data-action="remove"]');if(!button)return;
  state.queue.splice(Number(button.closest("[data-queue-index]").dataset.queueIndex),1);renderQueue();
 });
 $("crafting-material-totals").addEventListener("toggle",event=>{const details=event.target.closest("details[data-component-id]");if(!details)return;const id=details.dataset.componentId;if(details.open)state.expandedComponents.add(id);else state.expandedComponents.delete(id);},true);
 $("crafting-material-totals").addEventListener("change",event=>{
  const inventoryInput=event.target.closest("[data-inventory-id]");
  if(inventoryInput){
   const id=inventoryInput.dataset.inventoryId,value=Math.max(0,Math.floor(numeric(inventoryInput.value)||0));
   if(value>0)state.inventory[id]=value;else delete state.inventory[id];
   try{localStorage.setItem(inventoryKey,JSON.stringify(state.inventory));}catch(error){console.warn("Não foi possível salvar o inventário neste navegador.",error);}
   renderTotals();return;
  }
  const select=event.target.closest("[data-component-recipe]");if(!select)return;
  const id=select.dataset.componentRecipe;
  if(select.value)state.componentRecipes[id]=select.value;else delete state.componentRecipes[id];
  renderTotals();
 });
 $("crafting-clear").addEventListener("click",()=>{state.queue=[];state.componentRecipes={};state.activeProductId="";renderPicker();renderQueue();});
 render();load();
})();