/* Calculadora de Crafting — expansão recursiva de componentes fabricáveis. */
(function(){
 "use strict";
 const root=document.getElementById("crafting-calculator-view");
 if(!root||root.dataset.ready==="true")return;
 root.dataset.ready="true";
 const $=id=>root.querySelector("#"+id);
 const state={index:new Map(),products:[],queue:[],componentRecipes:{},inventory:{},search:"",rarityFilter:"",activeProductId:"",loading:true,error:""};
 const escape=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
 const rarityLabels=["Comum","Incomum","Raro","Épico","Lendário"];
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
  const raw=new Map(),plan=new Map(),pending=new Map(),invalid=[],cycles=new Set(),processedRuns=new Map();
  let expTotal=0,hasExp=false;
  const rootRecipes=new Map(state.queue.map(item=>[item.productId,item.recipeId]).filter(([,recipeId])=>!!recipeId));
  function addRaw(input,amount){
   const id=idOf(input.id),count=numeric(input.count);
   if(!id||!(count>=0)||!Number.isFinite(amount)){invalid.push(input.name||"Ingrediente sem identificação");return;}
   if(!raw.has(id))raw.set(id,{id,name:input.name||"Ingrediente sem nome",count:0,icon:input.icon||"",grade:input.grade});
   raw.get(id).count+=amount;
  }
  function expand(id,amount,path,depth,recipeOverride){
   if(!(amount>0))return;
   if(depth>24){cycles.add(id);return;}
   if(path.includes(id)){cycles.add(id);return;}
   const product=state.index.get(id);
   if(!product){addRaw({id,name:"Item sem nome",count:1},amount);return;}
   const entry=getRecipe(product,recipeOverride||rootRecipes.get(id)||state.componentRecipes[id]);
   if(!entry){
    if(!pending.has(id))pending.set(id,{id,name:product.name,quantity:0,product});
    pending.get(id).quantity+=amount;
    return;
   }
   const produced=outputCount(entry);
   if(!(produced>0)){invalid.push(product.name+" (quantidade produzida ausente)");return;}
   const previous=processedRuns.get(id)||0;
   const totalDemand=(plan.get(id)?.quantity||0)+amount;
   const requiredRuns=Math.ceil(totalDemand/produced);
   const additionalRuns=requiredRuns-previous;
   if(additionalRuns<=0){if(plan.has(id))plan.get(id).quantity=totalDemand;return;}
   processedRuns.set(id,requiredRuns);
   plan.set(id,{id,name:product.name,quantity:totalDemand,runs:requiredRuns,recipeName:entry.recipe.name||"Receita"});
   const inputs=Array.isArray(entry.recipe.recipeInputItems)?entry.recipe.recipeInputItems:[];
   if(!inputs.length){invalid.push(product.name+" (receita sem ingredientes)");return;}
   const nextPath=path.concat(id);
   inputs.forEach(input=>{
    const inputId=idOf(input.id),count=numeric(input.count);
    if(!inputId||!(count>=0)){invalid.push(product.name+" (ingrediente com quantidade inválida)");return;}
    expand(inputId,count*additionalRuns,nextPath,depth+1);
   });
   const exp=numeric(entry.recipe.abilityRewardExp);
   if(Number.isFinite(exp)){expTotal+=exp*additionalRuns;hasExp=true;}
  }
  state.queue.forEach(item=>{
   const product=selectedProduct(item.productId),entry=product&&getRecipe(product,item.recipeId);
   if(!product||!entry){invalid.push(product?.name||item.productId);return;}
   const quantity=Math.floor(numeric(item.quantity)),produced=outputCount(entry);
   if(!(quantity>0)||!(produced>0)){invalid.push(product.name+" (quantidade ou produção inválida)");return;}
   expand(product.id,quantity,[],0,item.recipeId);
  });
  return {raw:[...raw.values()].sort((a,b)=>a.name.localeCompare(b.name,"pt-BR")),plan:[...plan.values()].sort((a,b)=>a.name.localeCompare(b.name,"pt-BR")),pending:[...pending.values()].sort((a,b)=>a.name.localeCompare(b.name,"pt-BR")),cycles:[...cycles],expTotal,hasExp,invalid:[...new Set(invalid)]};
 }
 function renderTotals(){
  const result=calculate(),host=$("crafting-material-totals");
  if(!state.queue.length){
   host.innerHTML='<div class="craft-calc-empty">Os materiais necessários aparecerão aqui.</div>';
  }else{
   let html="";
   if(result.plan.length){
    html+='<h4 class="craft-calc-subheading">Componentes fabricados</h4><div class="craft-calc-total-list">'+result.plan.map(row=>'<div class="craft-calc-total-row"><span>'+escape(row.name)+'<small>'+escape(row.recipeName)+' · necessário: '+escape(row.quantity)+'</small></span><strong>'+escape(row.runs)+' exec.</strong></div>').join("")+'</div>';
   }
   if(result.pending.length){
    html+='<h4 class="craft-calc-subheading">Escolha as receitas dos componentes</h4><div class="craft-calc-pending-list">'+result.pending.map(row=>{
     const chosen=state.componentRecipes[row.id]||"";
     const options='<option value="">Selecione uma receita…</option>'+row.product.recipes.map(entry=>{
      const count=outputCount(entry),label=count>0?count+" por execução":"produção não informada";
      return '<option value="'+escape(entry.recipe.id)+'" '+(String(entry.recipe.id)===String(chosen)?"selected":"")+'>'+escape(entry.recipe.name||"Receita")+" · "+escape(label)+'</option>';
     }).join("");
     return '<div class="craft-calc-pending-row">'+imageMarkup(row.product)+'<span>'+escape(row.name)+'<small>#'+escape(row.id)+' · Quantidade necessária: '+escape(row.quantity)+'</small></span><select data-component-recipe="'+escape(row.id)+'" aria-label="Receita para '+escape(row.name)+'">'+options+'</select></div>';
    }).join("")+'</div>';
   }
   if(result.raw.length){
    html+='<h4 class="craft-calc-subheading">Materiais necessários</h4><div class="craft-calc-inventory-hint">Informe quanto você já possui de cada material. O saldo faltante é atualizado automaticamente e salvo neste navegador.</div><div class="craft-calc-total-list">'+result.raw.map(row=>{
     const owned=Math.max(0,numeric(state.inventory[row.id])||0),missing=Math.max(0,row.count-owned);
     return '<div class="craft-calc-inventory-row">'+imageMarkup(row)+'<span class="craft-calc-inventory-copy"><strong>'+escape(row.name)+'</strong><small>#'+escape(row.id)+' · Necessário: '+escape(row.count.toLocaleString("pt-BR"))+'</small></span><label class="craft-calc-owned">Possui<input type="number" min="0" step="1" inputmode="numeric" value="'+escape(owned)+'" data-inventory-id="'+escape(row.id)+'" aria-label="Quantidade que possui de '+escape(row.name)+'"></label><strong class="craft-calc-missing '+(missing===0?"complete":"")+'">'+(missing===0?"Completo":"Faltam "+escape(missing.toLocaleString("pt-BR")))+'</strong></div>';
    }).join("")+'</div>';
   }
   if(!html)html='<div class="craft-calc-warning">Não foi possível calcular ingredientes para os itens selecionados. Confira as receitas registradas.</div>';
   host.innerHTML=html;
   bindImageFallback(host);
  }
  const selectedHost=$("crafting-selected-summary");
  if(selectedHost){
   selectedHost.innerHTML=state.queue.length?state.queue.map(item=>{const product=selectedProduct(item.productId);if(!product)return "";const chosen=getRecipe(product,item.recipeId);return '<div class="craft-calc-selected-row">'+imageMarkup(product)+'<span><strong>'+escape(product.name)+'</strong><small>#'+escape(product.id)+' · Quantidade: '+escape(item.quantity)+(chosen?' · '+escape(chosen.recipe.name||"Receita"):" · Receita pendente")+'</small></span></div>';}).join(""):'<div class="craft-calc-empty">Nenhum item selecionado.</div>';
   bindImageFallback(selectedHost);
  }
  const notes=[];
  if(result.pending.length)notes.push("A expansão está aguardando a escolha de "+result.pending.length+" receita(s) alternativa(s) de componentes.");
  if(result.cycles.length)notes.push("Foi detectada uma dependência circular ou profundidade excessiva em: "+result.cycles.map(id=>escape(selectedProduct(id)?.name||id)).join(", ")+". Esses caminhos não foram expandidos.");
  if(result.invalid.length)notes.push("Dados incompletos ou inválidos: "+result.invalid.map(escape).join(", ")+".");
  if(result.hasExp)notes.push("EXP total estimada das execuções calculadas: "+result.expTotal.toLocaleString("pt-BR")+".");
  $("crafting-calculation-notes").innerHTML=notes.map(note=>"<p>"+note+"</p>").join("");
 }
 async function load(){
  try{
   const response=await fetch("./data/chrono-odyssey-recipes.json?v=20261204-calculator3",{cache:"no-store"});
   if(!response.ok)throw new Error("Não foi possível carregar o arquivo de receitas (HTTP "+response.status+").");
   const payload=await response.json(),recipes=Array.isArray(payload.recipes)?payload.recipes:[];
   state.products=buildProducts(recipes);
   state.index=new Map(state.products.map(product=>[product.id,product]));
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