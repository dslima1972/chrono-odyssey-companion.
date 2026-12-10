/* Calculadora de Crafting — expansão recursiva de componentes fabricáveis. */
(function(){
 "use strict";
 const root=document.getElementById("crafting-calculator-view");
 if(!root||root.dataset.ready==="true")return;
 root.dataset.ready="true";
 const $=id=>root.querySelector("#"+id);
 const state={index:new Map(),catalog:new Map(),products:[],queue:[],componentRecipes:{},expandedComponents:new Set(),inventory:{},search:"",rarityFilter:"",categoryFilter:"",activeProductId:"",pickerLimit:40,loading:true,error:""};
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
 /* Receitas funcionalmente idênticas (mesmo nome, produção, EXP, grau e
    ingredientes) aparecem duplicadas nos dados exportados; manter só a
    primeira evita opções indistinguíveis no seletor de receita. */
 const recipeSignature=entry=>{
  const inputs=(Array.isArray(entry.recipe.recipeInputItems)?entry.recipe.recipeInputItems:[]).map(input=>idOf(input?.id)+":"+numeric(input?.count)).sort();
  return [entry.recipe.name||"",outputCount(entry),numeric(entry.recipe.abilityRewardExp),entry.recipe.grade,inputs.join("|")].join("§");
 };
 /* Resumo curto dos ingredientes para distinguir receitas com o mesmo nome
    mas ingredientes diferentes (ex.: Red Lumber com Red Wood ou Mistletoe). */
 const recipeInputsLabel=entry=>{
  const inputs=Array.isArray(entry.recipe.recipeInputItems)?entry.recipe.recipeInputItems:[];
  if(!inputs.length)return "";
  const parts=inputs.slice(0,2).map(input=>(input?.name||"Ingrediente")+" × "+(numeric(input?.count)>0?numeric(input.count).toLocaleString("pt-BR"):"?"));
  return " — "+parts.join(", ")+(inputs.length>2?" +"+(inputs.length-2):"");
 };
 /* Quantas execuções da receita são necessárias para a quantidade pedida. */
 const queueRunsLabel=item=>{
  const product=selectedProduct(item.productId),chosen=product&&getRecipe(product,item.recipeId),produced=outputCount(chosen),quantity=Math.floor(numeric(item.quantity));
  if(!chosen||!(produced>0)||!(quantity>0))return "";
  const runs=Math.ceil(quantity/produced);
  return " · "+runs+(runs===1?" execução":" execuções");
 };
 function buildProducts(recipes){
  const index=new Map();
  recipes.forEach(recipe=>{
   (Array.isArray(recipe.recipeOutputItems)?recipe.recipeOutputItems:[]).forEach(output=>{
    const id=idOf(output.id);if(!id)return;
    if(!index.has(id))index.set(id,{id,name:output.name||"Item sem nome",icon:output.icon||"",grade:output.grade,category:output.mainCategory||"",subCategory:output.subCategory||"",recipes:[]});
    const product=index.get(id);
    product.recipes.push({recipe,output});
    if((!product.name||product.name==="Item sem nome")&&output.name)product.name=output.name;
   });
  });
  return [...index.values()].map(product=>{
   const seen=new Set();
   product.recipes=product.recipes.filter(entry=>{const key=recipeSignature(entry);if(seen.has(key))return false;seen.add(key);return true;});
   product.recipes.sort((a,b)=>String(a.recipe.name||"").localeCompare(String(b.recipe.name||""),"pt-BR"));
   return product;
  }).sort((a,b)=>a.name.localeCompare(b.name,"pt-BR"));
 }
 function selectedProduct(id){return state.products.find(product=>product.id===String(id));}
 function filteredProducts(){
  const query=state.search.trim().toLocaleLowerCase("pt-BR");
  return state.products.filter(product=>(!query||product.name.toLocaleLowerCase("pt-BR").includes(query)||product.id.includes(query))&&(!state.rarityFilter||String(product.grade)===state.rarityFilter)&&(!state.categoryFilter||product.subCategory===state.categoryFilter));
 }
 function renderStatus(){
  if(state.loading){$("crafting-status").textContent="Carregando receitas…";return;}
  if(state.error){$("crafting-status").textContent=state.error;return;}
  const total=state.products.length,shown=filteredProducts().length;
  $("crafting-status").textContent=shown===total?total+" itens disponíveis para fabricação.":shown+" de "+total+" itens encontrados.";
 }
 function renderPicker(){
  const host=$("crafting-product-results"),scrollTop=host.scrollTop;
  const rows=filteredProducts(),visibleRows=rows.slice(0,state.pickerLimit);
  host.innerHTML=visibleRows.length?visibleRows.map(product=>{const isQueued=state.queue.some(item=>item.productId===product.id);return '<button type="button" class="craft-calc-product-option '+(isQueued?"selected":"")+'" data-product-id="'+escape(product.id)+'" role="option" aria-selected="'+isQueued+'">'+imageMarkup(product)+'<span class="craft-calc-product-copy"><strong>'+escape(product.name)+'</strong><small>#'+escape(product.id)+'</small></span><span class="craft-calc-product-recipes">'+(isQueued?"Selecionado · ver na fila":product.recipes.length+' receita'+(product.recipes.length===1?"":"s"))+'</span></button>';}).join("")+(rows.length>visibleRows.length?'<button type="button" class="craft-calc-more" data-crafting-more>Exibir mais ('+(rows.length-visibleRows.length)+' restantes)</button>':""):'<div class="craft-calc-empty">'+(state.loading?"Carregando itens…":"Nenhum item encontrado para essa busca.")+'</div>';
  host.scrollTop=scrollTop;
  bindImageFallback(host);
  renderStatus();
 }
 function render(){
  renderPicker();
  renderQueue();
 }
 function renderQueue(){
  const host=$("crafting-selected-summary");
  if(!state.queue.length){
   host.innerHTML='<div class="craft-calc-empty">Selecione itens na lista de fabricação para adicioná-los aqui.</div>';
  }else{
   host.innerHTML=state.queue.map((item,index)=>{
    const product=selectedProduct(item.productId);
    if(!product)return "";
    const chosen=getRecipe(product,item.recipeId);
    const options=product.recipes.map(entry=>{
     const count=outputCount(entry);
     const countLabel=count>0?count+" por execução":"quantidade produzida não informada";
     return '<option value="'+escape(entry.recipe.id)+'" '+(String(entry.recipe.id)===String(chosen?.recipe.id)?"selected":"")+'>'+escape(entry.recipe.name||"Receita")+" · "+escape(countLabel)+escape(recipeInputsLabel(entry))+'</option>';
    }).join("");
    const recipeControl=product.recipes.length>1?'<label class="craft-calc-inline-recipe">Receita<select data-field="recipe"><option value="">Escolha…</option>'+options+'</select></label>':"";
    return '<article class="craft-calc-queue-item craft-calc-compact-row '+(product.recipes.length>1?"has-alternatives":"single-recipe")+'" data-queue-index="'+index+'">'+imageMarkup(product)+'<span class="craft-calc-queue-copy"><strong>'+escape(product.name)+'</strong><small>#'+escape(product.id)+escape(queueRunsLabel(item))+'</small></span><label class="craft-calc-inline-quantity">Qtd.<input type="number" min="1" step="1" value="'+escape(item.quantity)+'" data-field="quantity" aria-label="Quantidade desejada de '+escape(product.name)+'"></label>'+recipeControl+'<button type="button" class="craft-calc-remove" data-action="remove" aria-label="Remover '+escape(product.name)+'" title="Remover">×</button></article>';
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
   return '<option value="'+escape(entry.recipe.id)+'" '+(String(entry.recipe.id)===String(chosen?.recipe.id)?"selected":"")+'>'+escape(entry.recipe.name||"Receita")+" · "+escape(label)+escape(recipeInputsLabel(entry))+'</option>';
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
  const summary=$("crafting-summary");
  if(summary){
   const parts=[];
   if(state.queue.length){
    parts.push(state.queue.length+(state.queue.length===1?" item selecionado":" itens selecionados"));
    if(result.raw.length)parts.push(result.raw.length+(result.raw.length===1?" material":" materiais"));
    if(result.hasExp)parts.push("EXP total "+result.expTotal.toLocaleString("pt-BR"));
   }
   summary.textContent=parts.join(" · ");
  }
  const notes=[];
  if(result.invalid.length)notes.push("Dados incompletos ou inválidos: "+result.invalid.map(escape).join(", ")+".");
  $("crafting-calculation-notes").innerHTML=notes.map(note=>"<p>"+note+"</p>").join("");
 }
 function categoryLabel(value){
  const labels={greatsword:"Espadão",longsword:"Espada longa",dualswords:"Espadas duplas",longbow:"Arco",crossbows:"Bestas",rapier:"Rapieira",staff:"Cajado",magicorb:"Orbe mágico",spellbook:"Livro de feitiços",lance:"Lança",halberd:"Alabarda",mace:"Maça",chainswords:"Espadas encadeadas",hatchets:"Machadinhas",battleaxe:"Machado de batalha",sabre:"Sabre",wristblades:"Lâminas de pulso",musket:"Mosquete",head:"Elmo",chest:"Peitoral",hands:"Luvas",legs:"Calças",feet:"Botas",back:"Capa",ring:"Anéis",belt:"Cinto",necklace:"Colar",lumber:"Madeiras",cloth:"Tecidos",leather:"Couros",ingot:"Lingotes",resource:"Recursos",potions:"Poções",food:"Comidas",drink:"Bebidas",campfood:"Comida de acampamento",sickle:"Foice",pickaxe:"Picareta",axe:"Machado",skinningknife:"Faca de esfolar",fishingpole:"Vara de pesca",campmain:"Equipamentos de acampamento"};
  return labels[value]||String(value||"").replace(/([a-z])([A-Z])/g,"$1 $2").replace(/[-_]/g," ").replace(/^./,char=>char.toLocaleUpperCase("pt-BR"));
 }
 function renderCategoryOptions(){
  const select=$("crafting-product-category"),groups=new Map();
  state.products.forEach(product=>{const key=product.subCategory;if(!key)return;const main=product.category||"outros";if(!groups.has(main))groups.set(main,new Set());groups.get(main).add(key);});
  const groupLabels={weapon:"Armas",armor:"Armaduras",accessory:"Acessórios",material:"Materiais",consumable:"Consumíveis",misc:"Outros"};
  select.innerHTML='<option value="">Todos os tipos</option>'+[...groups.entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(([main,types])=>'<optgroup label="'+escape(groupLabels[main]||categoryLabel(main))+'">'+[...types].sort((a,b)=>categoryLabel(a).localeCompare(categoryLabel(b),"pt-BR")).map(type=>'<option value="'+escape(type)+'">'+escape(categoryLabel(type))+'</option>').join("")+'</optgroup>').join("");
  select.value=state.categoryFilter;
 }
 async function load(){
  try{
   const response=await fetch("./data/chrono-odyssey-recipes.json?v=20261204-calculator6",{cache:"no-cache"});
   if(!response.ok)throw new Error("Não foi possível carregar o arquivo de receitas (HTTP "+response.status+").");
   const payload=await response.json(),recipes=Array.isArray(payload.recipes)?payload.recipes:[];
   state.products=buildProducts(recipes);
   renderCategoryOptions();
   state.index=new Map(state.products.map(product=>[product.id,product]));
   try{const detailResponse=await fetch("./data/materials-and-chronotector-details.json?v=20261204-calculator6",{cache:"no-cache"});if(detailResponse.ok){const detailPayload=await detailResponse.json();state.catalog=new Map(Object.values(detailPayload.catalog||{}).map(item=>[idOf(item.id||item.compoundId),item]));}}catch(detailError){console.warn("Catálogo complementar de materiais indisponível.",detailError);}
  }catch(error){state.error=error.message||"Falha ao carregar as receitas.";}
  finally{state.loading=false;render();}
 }
 $("crafting-product-search").addEventListener("input",event=>{state.search=event.target.value;state.pickerLimit=40;renderPicker();});
 $("crafting-product-rarity").addEventListener("change",event=>{state.rarityFilter=event.target.value;state.pickerLimit=40;renderPicker();});
 $("crafting-product-category").addEventListener("change",event=>{state.categoryFilter=event.target.value;state.pickerLimit=40;renderPicker();});
 $("crafting-product-results").addEventListener("click",event=>{
  const more=event.target.closest("[data-crafting-more]");if(more){state.pickerLimit+=40;renderPicker();return;}
  const option=event.target.closest("[data-product-id]");if(!option||state.loading)return;
  const product=selectedProduct(option.dataset.productId);if(!product)return;
  const existingIndex=state.queue.findIndex(item=>item.productId===product.id);
  if(existingIndex<0){
   state.queue.push({productId:product.id,quantity:1,recipeId:product.recipes.length===1?String(product.recipes[0].recipe.id):""});
   renderPicker();renderQueue();
   return;
  }
  const row=$("crafting-selected-summary").querySelector('[data-queue-index="'+existingIndex+'"]');
  if(row)row.scrollIntoView({behavior:"smooth",block:"nearest"});
 });
 $("crafting-selected-summary").addEventListener("input",event=>{
  const input=event.target.closest('[data-field="quantity"]');if(!input)return;
  const item=state.queue[Number(input.closest("[data-queue-index]").dataset.queueIndex)];
  if(item){
   item.quantity=Math.max(1,Math.floor(numeric(input.value)||1));
   const row=input.closest("[data-queue-index]"),label=row&&row.querySelector(".craft-calc-queue-copy small");
   if(label)label.textContent="#"+item.productId+queueRunsLabel(item);
   renderTotals();
  }
 });
 $("crafting-selected-summary").addEventListener("change",event=>{
  const select=event.target.closest('[data-field="recipe"]');if(!select)return;
  const item=state.queue[Number(select.closest("[data-queue-index]").dataset.queueIndex)];
  if(item){item.recipeId=select.value;renderQueue();}
 });
 $("crafting-selected-summary").addEventListener("click",event=>{
  const button=event.target.closest('[data-action="remove"]');if(!button)return;
  state.queue.splice(Number(button.closest("[data-queue-index]").dataset.queueIndex),1);renderPicker();renderQueue();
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
 $("crafting-clear-inventory").addEventListener("click",()=>{
  state.inventory={};
  try{localStorage.removeItem(inventoryKey);}catch(error){}
  renderTotals();
 });
 render();load();
})();
