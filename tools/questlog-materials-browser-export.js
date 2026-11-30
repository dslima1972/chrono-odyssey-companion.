/*
 * Chrono Odyssey Companion — exportador de fichas de Materiais e Recursos + Chronotector
 *
 * Como usar:
 * 1. Abra qualquer página do Questlog em questlog.gg e aguarde carregar.
 * 2. F12 > Console.
 * 3. Cole este arquivo inteiro e pressione Enter.
 *
 * O script baixa o catálogo compactado do repositório, descompacta no navegador,
 * testa database.getItem com o primeiro registro e só então inicia a coleta.
 * O progresso fica no IndexedDB e pode ser retomado executando o script novamente.
 */
(async () => {
  "use strict";

  const API = "/chrono-odyssey/api/trpc/database.getItem";
  const CATALOG_URL = "https://raw.githubusercontent.com/dslima1972/chrono-odyssey-companion./main/data/materials-export.json.gz.b64";
  const DB_NAME = "chrono-odyssey-materials-export";
  const DB_VERSION = 1;
  const STORE = "items";
  const DELAY_MS = 700;
  const MAX_ATTEMPTS = 3;
  const EXPECTED_COUNT = 243;
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

  if (location.hostname !== "questlog.gg") {
    alert("Abra primeiro uma página do Questlog (questlog.gg) e execute o script novamente.");
    return;
  }
  if (document.getElementById("chrono-materials-export-panel")) {
    console.warn("[Materials Export] O exportador já está em execução.");
    return;
  }

  const panel = document.createElement("div");
  panel.id = "chrono-materials-export-panel";
  panel.style.cssText = "position:fixed;z-index:2147483647;right:18px;bottom:18px;width:min(410px,calc(100vw - 36px));padding:16px;background:#111e29;color:#e6e5df;border:1px solid #c3a36a;border-radius:10px;box-shadow:0 8px 32px #0009;font:14px/1.45 Arial,sans-serif";
  panel.innerHTML = '<div style="font-weight:700;color:#e0c58f;margin-bottom:8px">Chrono Odyssey — Materiais e Recursos</div><div id="chrono-materials-status">Preparando...</div><div style="height:8px;background:#344552;border-radius:8px;margin:12px 0;overflow:hidden"><div id="chrono-materials-bar" style="height:100%;width:0;background:#c3a36a"></div></div><div id="chrono-materials-detail" style="font-size:12px;color:#b7c2c9">Mantenha esta aba aberta durante a coleta.</div><button id="chrono-materials-close" style="margin-top:12px;padding:6px 12px;background:#344552;color:#fff;border:0;border-radius:5px;cursor:pointer">Fechar painel</button>';
  document.body.appendChild(panel);

  const statusEl = panel.querySelector("#chrono-materials-status");
  const detailEl = panel.querySelector("#chrono-materials-detail");
  const barEl = panel.querySelector("#chrono-materials-bar");
  panel.querySelector("#chrono-materials-close").onclick = () => panel.remove();
  const show = (status, detail, done = 0, total = 0) => {
    statusEl.textContent = status;
    detailEl.textContent = detail;
    barEl.style.width = total ? Math.min(100, done / total * 100) + "%" : "0%";
  };

  const openDB = () => new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  const db = await openDB();
  const dbRequest = (method, value) => new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, method === "get" ? "readonly" : "readwrite");
    const store = tx.objectStore(STORE);
    const request = method === "get" ? store.get(value) : method === "getAll" ? store.getAll() : store.put(value);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  const unwrap = payload =>
    payload?.result?.data?.json ??
    payload?.result?.data ??
    payload?.data?.json ??
    payload?.data ??
    payload;
  const isDetail = value =>
    value && typeof value === "object" &&
    !Array.isArray(value) &&
    (value.id !== undefined || value.itemInfo || value.itemStats);
  const download = (filename, data) => {
    const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  const getId = entry => String(entry.id ?? entry.compoundId ?? "").replace(/^item-/, "");

  try {
    show("Baixando catálogo do projeto...", "O arquivo está compactado (gzip + Base64).");
    const catalogResponse = await fetch(CATALOG_URL, { cache: "no-store" });
    if (!catalogResponse.ok) throw new Error("Não foi possível baixar materials-export.json.gz.b64 (HTTP " + catalogResponse.status + ").");
    const encoded = (await catalogResponse.text()).trim();
    const binary = atob(encoded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    if (typeof DecompressionStream === "undefined") {
      throw new Error("Este navegador não oferece descompactação gzip. Atualize o Chrome/Edge e tente novamente.");
    }
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    const catalogText = await new Response(stream).text();
    const catalog = JSON.parse(catalogText);
    const raw = Array.isArray(catalog) ? catalog : (catalog.items || catalog.records || []);
    const unique = new Map();
    for (const entry of raw) {
      const id = getId(entry);
      if (id && !unique.has(id)) unique.set(id, entry);
    }

    // Os cinco Chronotectors não fazem parte do catálogo de 238 materiais.
    // Incluímos seus IDs conhecidos como candidatos e validamos cada um pela API
    // database.getItem antes de considerar a ficha recebida.
    const CHRONOTECTOR_CANDIDATES = [
      { id: "22260121", name: "Isolation Movement" },
      { id: "22260221", name: "Reversal Movement" },
      { id: "22260321", name: "Resistance Movement" },
      { id: "22260421", name: "Specter Summon Movement" },
      { id: "22260521", name: "Tuning Movement" }
    ];
    for (const candidate of CHRONOTECTOR_CANDIDATES) {
      if (!unique.has(candidate.id)) {
        unique.set(candidate.id, {
          compoundId: "item-" + candidate.id,
          id: candidate.id,
          name: candidate.name,
          grade: 1,
          dbType: "item",
          mainCategory: "material",
          subCategory: "chronotector",
          isDisabled: false
        });
      }
    }
    const items = [...unique.values()];
    if (!items.length) throw new Error("O catálogo descompactado não contém registros com ID.");
    if (items.length !== EXPECTED_COUNT) {
      console.warn("[Materials Export] Esperados " + EXPECTED_COUNT + " registros; encontrados " + items.length + ". A coleta seguirá com todos os IDs encontrados.");
    }

    const firstEntry = items[0];
    const firstId = getId(firstEntry);
    show("Testando ficha individual...", (firstEntry.name || firstId) + " · " + items.length + " registros no catálogo", 0, items.length);
    const testUrl = API + "?input=" + encodeURIComponent(JSON.stringify({ id: firstId, language: "en" }));
    const testResponse = await fetch(testUrl, {
      credentials: "same-origin",
      headers: { accept: "application/json" }
    });
    if (!testResponse.ok) {
      const body = (await testResponse.text()).slice(0, 180).replace(/\s+/g, " ");
      throw new Error("O teste de database.getItem falhou (HTTP " + testResponse.status + "). " + body);
    }
    const firstDetail = unwrap(await testResponse.json());
    if (!isDetail(firstDetail)) {
      console.error("[Materials Export] Resposta de teste recebida:", firstDetail);
      throw new Error("A API respondeu, mas o primeiro registro não retornou uma ficha reconhecível. A coleta completa não foi iniciada.");
    }
    await dbRequest("put", { id: firstId, detail: firstDetail, catalogItem: firstEntry });
    console.log("[Materials Export] Teste individual aprovado. Registro:", firstEntry, "Ficha retornada:", firstDetail);

    let failed = 0;
    let consecutiveFailures = 0;
    const failures = [];
    for (let index = 0; index < items.length; index++) {
      const entry = items[index];
      const id = getId(entry);
      const cached = await dbRequest("get", id);
      if (cached) {
        if (index % 10 === 0) {
          show("Coletando fichas...", "Já salvas: " + (index + 1) + "/" + items.length + " · " + (entry.name || id), index + 1, items.length);
        }
        continue;
      }

      let saved = false;
      let lastError = "";
      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        try {
          const url = API + "?input=" + encodeURIComponent(JSON.stringify({ id, language: "en" }));
          const response = await fetch(url, { credentials: "same-origin", headers: { accept: "application/json" } });
          if (!response.ok) {
            const body = (await response.text()).slice(0, 180).replace(/\s+/g, " ");
            throw new Error("HTTP " + response.status + ": " + body);
          }
          const detail = unwrap(await response.json());
          if (!isDetail(detail)) throw new Error("Resposta sem os detalhes esperados");
          await dbRequest("put", { id, detail, catalogItem: entry });
          saved = true;
          consecutiveFailures = 0;
          break;
        } catch (error) {
          lastError = String(error?.message || error);
          if (lastError.includes("HTTP 403") || lastError.includes("HTTP 429")) break;
          if (attempt < MAX_ATTEMPTS) await sleep(1200 * attempt);
        }
      }

      if (!saved) {
        failed++;
        consecutiveFailures++;
        failures.push({ id, name: entry.name || "", error: lastError });
        console.warn("[Materials Export] Falha " + id + " (" + (entry.name || "sem nome") + "): " + lastError);
      }
      const completed = index + 1;
      if (completed % 5 === 0 || completed === items.length) {
        show("Coletando fichas...", "Processados: " + completed + "/" + items.length + " · Falhas nesta execução: " + failed, completed, items.length);
      }
      if (lastError.includes("HTTP 403") || lastError.includes("HTTP 429") || consecutiveFailures >= 5) {
        show("Coleta pausada por limite/bloqueio", "O progresso está salvo. Aguarde e execute o script novamente para retomar. Último erro: " + lastError, completed, items.length);
        console.warn("[Materials Export] Pausado; nenhum registro salvo foi perdido.");
        return;
      }
      if (completed < items.length) await sleep(DELAY_MS);
    }

    const records = await dbRequest("getAll");
    const byId = new Map(records.map(record => [String(record.id), record]));
    const details = {};
    const catalogItems = {};
    let received = 0;
    for (const entry of items) {
      const id = getId(entry);
      const record = byId.get(id);
      if (!record) continue;
      details[id] = record.detail;
      catalogItems[id] = record.catalogItem || entry;
      received++;
    }
    const output = {
      source: "Questlog database.getItem (browser session)",
      language: "en",
      category: "materials-and-chronotector",
      generatedAt: new Date().toISOString(),
      requested: items.length,
      received,
      failed: items.length - received,
      failures,
      catalog: catalogItems,
      items: details
    };
    download("materials-and-chronotector-details.json", output);
    show("Exportação concluída!", "Fichas: " + received + "/" + items.length + " · Pendentes/falhas: " + (items.length - received) + ". Arquivo JSON baixado.", items.length, items.length);
    console.log("[Materials Export] Exportação concluída:", output);
  } catch (error) {
    show("Não foi possível concluir a coleta", String(error?.message || error));
    console.error("[Materials Export]", error);
  }
})();
