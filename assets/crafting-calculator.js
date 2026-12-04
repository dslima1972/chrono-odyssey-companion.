/* Calculadora de Crafting — expansão recursiva de componentes fabricáveis. */
(function(){
 "use strict";
 const root=document.getElementById("crafting-calculator-view");
 if(!root||root.dataset.ready==="true")return;
 root.dataset.ready="true";
 const $=id=>root.querySelector("#"+id);
 const state={index:new Map(),products:[],queue:[],componentRecipes:{},loading:true,error:""};
 const escape=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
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
    if(!index.has(id))index.set(id,{id,name:output.name||"Item sem nome",icon:output.icon||"",category:output.mainCategory||"",recipes:[]});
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
 function render(){
  const select=$("crafting-product-select");
  if(select){
   const previous=select.value;
   select.innerHTML='<option value="">Selecione um item para fabricar…</option>'+state.products.map(product=>'<option value="'+escape(product.id)+'">'+escape(product.name)+' · #'+escape(product.id)+'</option>').join("");
   if(state.products.some(product=>product.id===previous))select.value=previous;
   select.disabled=state.loading||!state.products.length;
  }
  $("crafting-add").disabled=state.loading||!state.products.length||!select?.value||!(numeric($("crafting-quantity").value)>0);
  $("crafting-status").textContent=state.loading?"Carregando receitas…":state.error||state.products.length+" itens com receitas identificadas.";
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
    return '<article class="craft-calc-queue-item" data-queue-index="'+index+'"><div class="craft-calc-item-heading"><strong>'+escape(product.name)+'</strong><button type="button" class="craft-calc-remove" data-action="remove" aria-label="Remover '+escape(product.name)+'">Remover</button></div><div class="craft-calc-item-controls"><label>Quantidade desejada<input type="number" min="1" step="1" value="'+escape(item.quantity)+'" data-field="quantity"></label><label>Receita<select data-field="recipe">'+options+'</select></label></div></article>';
   }).join("");
  }
  renderTotals();
 }
 function calculate(){
  const raw=new Map(),plan=new Map(),pending=new Map(),invalid=[],cycles=new Set(),processedRuns=new Map();
  let expTotal=0,hasExp=false;
  const rootRecipes=new Map(state.queue.map(item=>[item.productId,item.recipeId]).filter(([,recipeId])=>!!recipeId));
  function addRaw(input,amount){
   const id=idOf(input.id),count=numeric(input.count);
   if(!id||!(count>=0)||!Number.isFinite(amount)){invalid.push(input.name||"Ingrediente sem identificação");return;}
   if(!raw.has(id))raw.set(id,{id,name:input.name||"Ingrediente sem nome",count:0,icon:input.icon||""});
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
     return '<div class="craft-calc-pending-row"><span>'+escape(row.name)+'<small>Quantidade necessária: '+escape(row.quantity)+'</small></span><select data-component-recipe="'+escape(row.id)+'" aria-label="Receita para '+escape(row.name)+'">'+options+'</select></div>';
    }).join("")+'</div>';
   }
   if(result.raw.length){
    html+='<h4 class="craft-calc-subheading">Materiais não fabricáveis</h4><div class="craft-calc-total-list">'+result.raw.map(row=>'<div class="craft-calc-total-row"><span>'+escape(row.name)+'</span><strong>× '+escape(Number.isInteger(row.count)?row.count:row.count.toLocaleString("pt-BR"))+'</strong></div>').join("")+'</div>';
   }
   if(!html)html='<div class="craft-calc-warning">Não foi possível calcular ingredientes para os itens selecionados. Confira as receitas registradas.</div>';
   host.innerHTML=html;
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
   const response=await fetch("./data/chrono-odyssey-recipes.json?v=20261204-calculator2",{cache:"no-store"});
   if(!response.ok)throw new Error("Não foi possível carregar o arquivo de receitas (HTTP "+response.status+").");
   const payload=await response.json(),recipes=Array.isArray(payload.recipes)?payload.recipes:[];
   state.products=buildProducts(recipes);
   state.index=new Map(state.products.map(product=>[product.id,product]));
  }catch(error){state.error=error.message||"Falha ao carregar as receitas.";}
  finally{state.loading=false;render();}
 }
 $("crafting-product-select").addEventListener("change",render);
 $("crafting-quantity").addEventListener("input",render);
 $("crafting-add").addEventListener("click",()=>{
  const product=selectedProduct($("crafting-product-select").value),quantity=Math.floor(numeric($("crafting-quantity").value));
  if(!product||!(quantity>0))return;
  const existing=state.queue.find(item=>item.productId===product.id);
  if(existing)existing.quantity+=quantity;
  else state.queue.push({productId:product.id,quantity,recipeId:product.recipes.length===1?String(product.recipes[0].recipe.id):""});
  $("crafting-product-select").value="";$("crafting-quantity").value="1";render();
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
  const select=event.target.closest("[data-component-recipe]");if(!select)return;
  const id=select.dataset.componentRecipe;
  if(select.value)state.componentRecipes[id]=select.value;else delete state.componentRecipes[id];
  renderTotals();
 });
 $("crafting-clear").addEventListener("click",()=>{state.queue=[];state.componentRecipes={};renderQueue();});
 render();load();
})();