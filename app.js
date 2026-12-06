/* =========================================================
   app.js — Frontend conectado a scrip_google_2.txt
   ========================================================= */

const SCRIPT_CONFIG = {
  webAppUrl: "", // Coloca aquí la URL /exec de tu Web App de Google Apps Script
  pin: "2026",
  fechaDefecto: "2026-12-04",
  obras: ["Los Olivos", "Nuevo Amanecer", "Los Heraldos", "SJL", "Belaunde"],
  estados: {
    PRESENTE: 1,
    JUSTIFICADA: 2,
    INJUSTIFICADA: 0
  }
};

const estadoApp = {
  fecha: SCRIPT_CONFIG.fechaDefecto,
  obraFiltro: "TODAS",
  matriculados: [],
  asistenciaPorId: {},
  evangelismoPorObra: {}
};

function inicializarEstadoBase() {
  SCRIPT_CONFIG.obras.forEach((obra) => {
    estadoApp.evangelismoPorObra[obra] = {
      obra,
      evangelizados: 0,
      tratados: 0,
      visitas: 0,
      modificado: false
    };
  });

  if (estadoApp.matriculados.length === 0) {
    estadoApp.matriculados = [
      { id_hermano: "H01", nombre: "Ronald Caruajulca", obra: "Los Olivos", estado_matricula: "Activo" },
      { id_hermano: "H02", nombre: "Yolita Cancio", obra: "Los Olivos", estado_matricula: "Activo" },
      { id_hermano: "H03", nombre: "Susana Chafloque", obra: "Los Olivos", estado_matricula: "Activo" },
      { id_hermano: "H04", nombre: "Lucero Caruajulca", obra: "Los Olivos", estado_matricula: "Activo" },
      { id_hermano: "H05", nombre: "Madeleine Sirlopu", obra: "Los Olivos", estado_matricula: "Activo" },
      { id_hermano: "H06", nombre: "Martha Rendiche", obra: "Los Olivos", estado_matricula: "Activo" },
      { id_hermano: "H07", nombre: "Nila Montalvo", obra: "Los Olivos", estado_matricula: "Activo" },
      { id_hermano: "H08", nombre: "Noemí Do Nascimento", obra: "Los Olivos", estado_matricula: "Activo" },
      { id_hermano: "H09", nombre: "Abigail Montalvo", obra: "Los Olivos", estado_matricula: "Activo" }
    ];
  }

  estadoApp.matriculados.forEach((h) => {
    const id = String(h.id_hermano || h.ID_Hermano || h.id || "").trim();
    const nombre = String(h.nombre || h.Nombres_Apellidos || "").trim();
    const obra = String(h.obra || h.Obra || "Los Olivos").trim();
    if (!id) return;

    if (!estadoApp.asistenciaPorId[id]) {
      estadoApp.asistenciaPorId[id] = {
        id_hermano: id,
        nombre,
        obra,
        codigo: id === "H03" || id === "H06" || id === "H07" ? 2 : (id === "H05" ? 0 : 1),
        polo: false,
        salio: id === "H01" || id === "H04" || id === "H08",
        en_van: false,
        sede_asistencia: obra,
        observacion: "",
        modificado: false
      };
    }
  });
}

function llamarScriptGoogle(payloadObj) {
  return new Promise((resolve, reject) => {
    if (!SCRIPT_CONFIG.webAppUrl) {
      resolve({ status: "ok", simulado: true, payload: payloadObj });
      return;
    }

    const callbackName = "cb_adalpe_" + Date.now() + "_" + Math.floor(Math.random() * 100000);
    const scriptEl = document.createElement("script");

    const timeoutId = setTimeout(() => {
      cleanup();
      reject(new Error("Tiempo de espera agotado al conectar con Google Apps Script."));
    }, 20000);

    function cleanup() {
      clearTimeout(timeoutId);
      if (window[callbackName]) {
        delete window[callbackName];
      }
      if (scriptEl && scriptEl.parentNode) {
        scriptEl.parentNode.removeChild(scriptEl);
      }
    }

    window[callbackName] = function (respuesta) {
      cleanup();
      if (!respuesta || respuesta.status === "error") {
        reject(new Error((respuesta && respuesta.message) || "Error devuelto por Google Apps Script."));
        return;
      }
      resolve(respuesta);
    };

    const fullPayload = Object.assign({ pin: SCRIPT_CONFIG.pin }, payloadObj);
    const sep = SCRIPT_CONFIG.webAppUrl.indexOf("?") === -1 ? "?" : "&";
    scriptEl.src =
      SCRIPT_CONFIG.webAppUrl +
      sep +
      "callback=" +
      encodeURIComponent(callbackName) +
      "&payload=" +
      encodeURIComponent(JSON.stringify(fullPayload));

    scriptEl.onerror = function () {
      cleanup();
      reject(new Error("Error de red al cargar el script de Google."));
    };

    document.body.appendChild(scriptEl);
  });
}

function construirRegistroAsistencia(reg) {
  const esPresente = Number(reg.codigo) === SCRIPT_CONFIG.estados.PRESENTE;
  const obsPartes = [];
  if (reg.polo) obsPartes.push("Con polo");
  if (esPresente && reg.salio) obsPartes.push("Salió a evangelizar");
  if (reg.observacion) obsPartes.push(String(reg.observacion).trim());

  return {
    id_hermano: reg.id_hermano,
    nombre: reg.nombre,
    obra: reg.obra,
    codigo: Number(reg.codigo),
    sede_asistencia: esPresente ? (reg.sede_asistencia || reg.obra) : reg.obra,
    en_van: esPresente ? Boolean(reg.en_van) : false,
    observacion: obsPartes.join(" | ")
  };
}

function obtenerRegistrosAsistenciaModificados() {
  return Object.values(estadoApp.asistenciaPorId)
    .filter((r) => r.modificado === true)
    .map(construirRegistroAsistencia);
}

function obtenerEvangelismoModificado() {
  return Object.values(estadoApp.evangelismoPorObra)
    .filter((ev) => ev.modificado === true)
    .map((ev) => ({
      obra: ev.obra,
      evangelizados: Number(ev.evangelizados) || 0,
      tratados: Number(ev.tratados) || 0,
      visitas: Number(ev.visitas) || 0
    }));
}

function marcarAsistenciaComoGuardada(ids) {
  ids.forEach((id) => {
    if (estadoApp.asistenciaPorId[id]) {
      estadoApp.asistenciaPorId[id].modificado = false;
    }
    const row = document.querySelector(`[data-row-id="${id}"]`);
    if (row) row.classList.remove("is-dirty");
  });
}

function marcarEvangelismoComoGuardado(obras) {
  obras.forEach((obra) => {
    if (estadoApp.evangelismoPorObra[obra]) {
      estadoApp.evangelismoPorObra[obra].modificado = false;
    }
  });
}

function setEstadoHermano(idHermano, nuevoCodigo) {
  const reg = estadoApp.asistenciaPorId[idHermano];
  if (!reg) return;
  reg.codigo = Number(nuevoCodigo);
  if (reg.codigo !== SCRIPT_CONFIG.estados.PRESENTE) {
    reg.salio = false;
    reg.en_van = false;
  }
  reg.modificado = true;
  renderizarLista();
}

function toggleCampoHermano(idHermano, campo) {
  const reg = estadoApp.asistenciaPorId[idHermano];
  if (!reg) return;
  if (reg.codigo !== SCRIPT_CONFIG.estados.PRESENTE && (campo === "salio" || campo === "en_van")) {
    return;
  }
  reg[campo] = !reg[campo];
  reg.modificado = true;
  const row = document.querySelector(`[data-row-id="${idHermano}"]`);
  if (row) row.classList.add("is-dirty");
}

function cambiarSedeHermano(idHermano, nuevaSede) {
  const reg = estadoApp.asistenciaPorId[idHermano];
  if (!reg) return;
  reg.sede_asistencia = nuevaSede;
  reg.modificado = true;
  const row = document.querySelector(`[data-row-id="${idHermano}"]`);
  if (row) row.classList.add("is-dirty");
}

function cambiarMetricaObra(obra, campo, valor) {
  const ev = estadoApp.evangelismoPorObra[obra];
  if (!ev) return;
  ev[campo] = Math.max(0, parseInt(valor, 10) || 0);
  ev.modificado = true;
}

async function guardarFilaIndividual(idHermano) {
  const reg = estadoApp.asistenciaPorId[idHermano];
  if (!reg) return;

  const btn = document.querySelector(`[data-save-row="${idHermano}"]`);
  if (btn) btn.disabled = true;

  try {
    const registroPayload = construirRegistroAsistencia(reg);
    await llamarScriptGoogle({
      action: "saveAsistencia",
      fecha: estadoApp.fecha,
      obraFiltro: estadoApp.obraFiltro,
      registros: [registroPayload]
    });
    marcarAsistenciaComoGuardada([idHermano]);
    mostrarAviso(`Guardado: ${reg.nombre}`);
  } catch (err) {
    console.error(err);
    mostrarAviso(err.message || "Error al guardar el registro.", true);
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function guardarAsistenciaGeneral() {
  const registrosMod = obtenerRegistrosAsistenciaModificados();
  const evangelismoMod = obtenerEvangelismoModificado();

  if (registrosMod.length === 0 && evangelismoMod.length === 0) {
    mostrarAviso("No hay cambios pendientes por guardar.");
    return;
  }

  const btnGeneral = document.getElementById("btn-guardar-asistencia-general");
  if (btnGeneral) btnGeneral.disabled = true;

  try {
    if (registrosMod.length > 0) {
      await llamarScriptGoogle({
        action: "saveAsistencia",
        fecha: estadoApp.fecha,
        obraFiltro: estadoApp.obraFiltro,
        registros: registrosMod
      });
      marcarAsistenciaComoGuardada(registrosMod.map((r) => r.id_hermano));
    }

    if (evangelismoMod.length > 0) {
      await llamarScriptGoogle({
        action: "saveEvangelismo",
        fecha: estadoApp.fecha,
        evangelismo: evangelismoMod
      });
      marcarEvangelismoComoGuardado(evangelismoMod.map((e) => e.obra));
    }

    mostrarAviso(
      `Guardado general listo (${registrosMod.length} asistencia(s), ${evangelismoMod.length} obra(s)).`
    );
  } catch (err) {
    console.error(err);
    mostrarAviso(err.message || "Error en el guardado general.", true);
  } finally {
    if (btnGeneral) btnGeneral.disabled = false;
  }
}

async function guardarEvangelismoObras() {
  const listaCompleta = SCRIPT_CONFIG.obras.map((obra) => {
    const ev = estadoApp.evangelismoPorObra[obra] || {};
    return {
      obra,
      evangelizados: Number(ev.evangelizados) || 0,
      tratados: Number(ev.tratados) || 0,
      visitas: Number(ev.visitas) || 0
    };
  });

  try {
    await llamarScriptGoogle({
      action: "saveEvangelismo",
      fecha: estadoApp.fecha,
      evangelismo: listaCompleta
    });
    marcarEvangelismoComoGuardado(SCRIPT_CONFIG.obras);
    mostrarAviso("Evangelizados, tratados y visitas guardados.");
  } catch (err) {
    console.error(err);
    mostrarAviso(err.message || "Error al guardar métricas por obra.", true);
  }
}

function crearSimboloGuardar() {
  const span = document.createElement("span");
  span.textContent = "💾";
  span.setAttribute("aria-hidden", "true");
  return span;
}

function renderizarObras() {
  const cont = document.getElementById("obras-metricas-grid");
  if (!cont) return;
  cont.innerHTML = "";

  SCRIPT_CONFIG.obras.forEach((obra) => {
    const ev = estadoApp.evangelismoPorObra[obra] || {
      evangelizados: 0,
      tratados: 0,
      visitas: 0
    };

    const card = document.createElement("div");
    card.className = "rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs";

    const titulo = document.createElement("div");
    titulo.className = "font-semibold text-slate-800 mb-2.5 text-sm";
    titulo.textContent = obra;

    const grid = document.createElement("div");
    grid.className = "grid grid-cols-3 gap-2";

    const campos = [
      { key: "evangelizados", label: "Evang.", val: ev.evangelizados, esVisitas: false },
      { key: "tratados", label: "Tratados", val: ev.tratados, esVisitas: false },
      { key: "visitas", label: "Visitas", val: ev.visitas, esVisitas: true }
    ];

    campos.forEach((c) => {
      const col = document.createElement("div");
      const lbl = document.createElement("label");
      lbl.className = c.esVisitas
        ? "block text-xs font-semibold text-sky-700 mb-1"
        : "block text-xs text-slate-500 mb-1";
      lbl.textContent = c.label;

      const inp = document.createElement("input");
      inp.type = "number";
      inp.min = "0";
      inp.value = String(c.val);
      inp.className = c.esVisitas
        ? "w-full rounded-lg border border-sky-400 px-2 py-1.5 text-sm text-slate-800 focus:outline-none"
        : "w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm text-slate-800 focus:outline-none";

      inp.addEventListener("input", (e) => cambiarMetricaObra(obra, c.key, e.target.value));

      col.appendChild(lbl);
      col.appendChild(inp);
      grid.appendChild(col);
    });

    card.appendChild(titulo);
    card.appendChild(grid);
    cont.appendChild(card);
  });
}

function renderizarLista() {
  const tbody = document.getElementById("lista-matriculados-body");
  if (!tbody) return;
  tbody.innerHTML = "";

  estadoApp.matriculados.forEach((h) => {
    const id = String(h.id_hermano || h.ID_Hermano || h.id || "").trim();
    const reg = estadoApp.asistenciaPorId[id];
    if (!reg) return;

    const esPresente = Number(reg.codigo) === SCRIPT_CONFIG.estados.PRESENTE;
    const esJustif = Number(reg.codigo) === SCRIPT_CONFIG.estados.JUSTIFICADA;
    const esInjust = Number(reg.codigo) === SCRIPT_CONFIG.estados.INJUSTIFICADA;

    const tr = document.createElement("tr");
    tr.setAttribute("data-row-id", id);
    if (reg.modificado) tr.classList.add("is-dirty");
    tr.className = "border-b border-slate-100 hover:bg-slate-50/70";

    const tdNombre = document.createElement("td");
    tdNombre.className = "py-3 px-3 whitespace-nowrap";

    const spanId = document.createElement("span");
    spanId.className = "text-xs font-mono text-slate-400 mr-2";
    spanId.textContent = id;

    const spanNom = document.createElement("span");
    spanNom.className = "font-semibold text-slate-800 mr-2";
    spanNom.textContent = reg.nombre;

    const spanObra = document.createElement("span");
    spanObra.className = "text-xs text-slate-500";
    spanObra.textContent = `(${reg.obra})`;

    tdNombre.appendChild(spanId);
    tdNombre.appendChild(spanNom);
    tdNombre.appendChild(spanObra);

    const tdAcciones = document.createElement("td");
    tdAcciones.className = "py-3 px-3 text-right whitespace-nowrap";

    const wrap = document.createElement("div");
    wrap.className = "inline-flex items-center gap-2";

    const btnPres = document.createElement("button");
    btnPres.type = "button";
    btnPres.textContent = "Presente";
    btnPres.className = esPresente
      ? "px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white"
      : "px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50";
    btnPres.addEventListener("click", () => setEstadoHermano(id, SCRIPT_CONFIG.estados.PRESENTE));

    const btnJust = document.createElement("button");
    btnJust.type = "button";
    btnJust.textContent = "Justif.";
    btnJust.className = esJustif
      ? "px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 text-white"
      : "px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50";
    btnJust.addEventListener("click", () => setEstadoHermano(id, SCRIPT_CONFIG.estados.JUSTIFICADA));

    const btnInj = document.createElement("button");
    btnInj.type = "button";
    btnInj.textContent = "Injust.";
    btnInj.className = esInjust
      ? "px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 text-white"
      : "px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50";
    btnInj.addEventListener("click", () => setEstadoHermano(id, SCRIPT_CONFIG.estados.INJUSTIFICADA));

    wrap.appendChild(btnPres);
    wrap.appendChild(btnJust);
    wrap.appendChild(btnInj);

    const lblPolo = document.createElement("label");
    lblPolo.className = esPresente
      ? "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 cursor-pointer"
      : "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-100 bg-slate-50 text-xs text-slate-400 cursor-not-allowed";

    const chkPolo = document.createElement("input");
    chkPolo.type = "checkbox";
    chkPolo.checked = Boolean(reg.polo);
    chkPolo.disabled = !esPresente;
    chkPolo.addEventListener("change", () => toggleCampoHermano(id, "polo"));

    const txtPolo = document.createElement("span");
    txtPolo.textContent = "Polo";

    lblPolo.appendChild(chkPolo);
    lblPolo.appendChild(txtPolo);
    wrap.appendChild(lblPolo);

    if (esPresente) {
      const btnSalio = document.createElement("button");
      btnSalio.type = "button";
      btnSalio.textContent = reg.salio ? "✕ Salió" : "Salió";
      btnSalio.className = reg.salio
        ? "px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 text-white"
        : "px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50";
      btnSalio.addEventListener("click", () => toggleCampoHermano(id, "salio"));
      wrap.appendChild(btnSalio);

      const lblVan = document.createElement("label");
      lblVan.className = "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 cursor-pointer";

      const chkVan = document.createElement("input");
      chkVan.type = "checkbox";
      chkVan.checked = Boolean(reg.en_van);
      chkVan.addEventListener("change", () => toggleCampoHermano(id, "en_van"));

      const txtVan = document.createElement("span");
      txtVan.textContent = "Van";

      lblVan.appendChild(chkVan);
      lblVan.appendChild(txtVan);
      wrap.appendChild(lblVan);

      const selSede = document.createElement("select");
      selSede.className = "rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700";
      SCRIPT_CONFIG.obras.forEach((obra) => {
        const opt = document.createElement("option");
        opt.value = obra;
        opt.textContent = `📍 ${obra}`;
        if (reg.sede_asistencia === obra) opt.selected = true;
        selSede.appendChild(opt);
      });
      selSede.addEventListener("change", (e) => cambiarSedeHermano(id, e.target.value));
      wrap.appendChild(selSede);
    }

    // Solo el símbolo universal de guardar (sin palabra "Guardar")
    const btnGuardar = document.createElement("button");
    btnGuardar.type = "button";
    btnGuardar.setAttribute("data-save-row", id);
    btnGuardar.setAttribute("aria-label", `Guardar ${reg.nombre}`);
    btnGuardar.setAttribute("title", "Guardar");
    btnGuardar.className = "px-3 py-1.5 rounded-lg border border-emerald-600 bg-emerald-50/50 hover:bg-emerald-100/70 text-xs font-semibold leading-none";
    btnGuardar.appendChild(crearSimboloGuardar());
    btnGuardar.addEventListener("click", () => guardarFilaIndividual(id));

    wrap.appendChild(btnGuardar);
    tdAcciones.appendChild(wrap);

    tr.appendChild(tdNombre);
    tr.appendChild(tdAcciones);
    tbody.appendChild(tr);
  });
}

function mostrarAviso(msg, esError = false) {
  let el = document.getElementById("adalpe-toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "adalpe-toast";
    el.className = "fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl text-xs font-semibold text-white shadow-lg";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.style.backgroundColor = esError ? "#dc2626" : "#135830";
  el.style.display = "block";
  clearTimeout(mostrarAviso._t);
  mostrarAviso._t = setTimeout(() => {
    el.style.display = "none";
  }, 2500);
}

document.addEventListener("DOMContentLoaded", () => {
  inicializarEstadoBase();

  const btnEv = document.getElementById("btn-guardar-visitas-obras");
  if (btnEv) btnEv.addEventListener("click", guardarEvangelismoObras);

  const btnGen = document.getElementById("btn-guardar-asistencia-general");
  if (btnGen) btnGen.addEventListener("click", guardarAsistenciaGeneral);

  renderizarObras();
  renderizarLista();
});
