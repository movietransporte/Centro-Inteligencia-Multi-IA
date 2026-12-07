/* ============================================================
   Mesa Multi-IA — lógica de la aplicación (vanilla JS)
   Requiere: index.html con los ids referenciados abajo.
   Incluir con: <script src="app.js" defer></script>
   Codificación: UTF-8
   ============================================================ */
"use strict";

(() => {

  /* ----------------------------------------------------------
     0. Constantes y utilidades base
     ---------------------------------------------------------- */

  const IA = [
    { id: "chatgpt",  nombre: "ChatGPT",  url: "https://chatgpt.com/" },
    { id: "gemini",   nombre: "Gemini",   url: "https://gemini.google.com/" },
    { id: "deepseek", nombre: "DeepSeek", url: "https://chat.deepseek.com/" }
  ];

  const KEY_PROYECTOS = "mesa_proyectos_v2";
const KEY_CONSULTAS = "mesa_consultas_rapidas_v2";
const KEY_HERRAMIENTAS = "mesa_herramientas_v2";

const ROLES = [
  "Investigador", "Especialista técnico", "Arquitecto",
  "Auditor crítico", "Analista", "Redactor", "Coordinador"
];

  const IDS_VALIDOS = IA.map(x => x.id);

  const $ = (id) => {
    const el = document.getElementById(id);
    if (!el) console.warn(`[mesa] Falta el elemento #${id} en el DOM`);
    return el;
  };

  function leer(clave, defecto) {
    try {
      const valor = JSON.parse(localStorage.getItem(clave));
      return valor ?? defecto;
    } catch (_) {
      return defecto;
    }
  }

  function idNuevo() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  function abrirUrl(url) {
    window.open(url, "_blank", "noopener");
  }

  async function copiar(texto) {
    try {
      await navigator.clipboard.writeText(texto);
      alert("Instrucción copiada. Ahora puedes pegarla en la IA.");
    } catch (error) {
      console.error("Error al copiar:", error);
      alert("No se pudo copiar automáticamente. Mantén pulsado el texto y cópialo.");
    }
  }

  function crearBoton(texto, accion, clase = "") {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = texto;
    if (clase) b.className = clase;
    b.addEventListener("click", accion);
    return b;
  }

  function descargarJSON(objeto, nombreArchivo) {
    const blob = new Blob([JSON.stringify(objeto, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = nombreArchivo;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  /* ----------------------------------------------------------
     1. Normalización de datos externos
     ---------------------------------------------------------- */

  function normalizarProyecto(bruto) {
    if (!bruto || typeof bruto !== "object") return null;

    const p = { ...bruto };

    p.id = (typeof p.id === "string" && p.id) ? p.id : idNuevo();
    p.nombre = (typeof p.nombre === "string" && p.nombre.trim())
      ? p.nombre.trim()
      : "Proyecto sin nombre";
    p.descripcion = typeof p.descripcion === "string" ? p.descripcion : "";
    p.instruccion = typeof p.instruccion === "string" ? p.instruccion : "";
    p.estado = (typeof p.estado === "string" && p.estado) ? p.estado : "En desarrollo";

    p.participantes = (Array.isArray(p.participantes) ? p.participantes : IDS_VALIDOS)
      .filter(id => IDS_VALIDOS.includes(id));

    p.roles = (p.roles && typeof p.roles === "object" && !Array.isArray(p.roles)) ? p.roles : {};
    p.respuestas = (p.respuestas && typeof p.respuestas === "object" && !Array.isArray(p.respuestas))
      ? p.respuestas
      : {};

    p.rondas = Array.isArray(p.rondas) ? p.rondas : [];

    p.coordinador = p.participantes.includes(p.coordinador) ? p.coordinador : "";
    p.planTrabajo = typeof p.planTrabajo === "string" ? p.planTrabajo : "";
    p.planAprobado = Boolean(p.planAprobado);
    p.actualizado = Number(p.actualizado) || Date.now();

    return p;
  }

  /* ----------------------------------------------------------
     2. Estado de la aplicación
     ---------------------------------------------------------- */

  let proyectos = (() => {
    const guardados = leer(KEY_PROYECTOS, []);
    return Array.isArray(guardados) ? guardados.map(normalizarProyecto).filter(Boolean) : [];
  })();

    let consultas = (() => {
    const guardadas = leer(KEY_CONSULTAS, []);
    return Array.isArray(guardadas) ? guardadas : [];
  })();

  let herramientas = (() => {
    const guardadas = leer(KEY_HERRAMIENTAS, []);
    return Array.isArray(guardadas) ? guardadas : [];
  })();

  let proyectoActual = null;
  let consultaActual = null;
  let equipoConsultaInicializado = false;
  let temporizadorGuardado = null;

  /* ----------------------------------------------------------
     3. Persistencia
     ---------------------------------------------------------- */

  function avisarCuota(mensaje) {
    if (!window.avisoErrorGuardado) {
      window.avisoErrorGuardado = true;
      alert(mensaje);
    }
  }

  function guardarProyectos() {
    try {
      if (proyectoActual) {
        const indice = proyectos.findIndex(p => p.id === proyectoActual.id);
        if (indice !== -1) proyectos[indice] = proyectoActual;
      }
      localStorage.setItem(KEY_PROYECTOS, JSON.stringify(proyectos));
      window.avisoErrorGuardado = false;
      return true;
    } catch (error) {
      console.error("Error al guardar proyectos:", error);
      avisarCuota("No se pudo guardar el proyecto. El navegador puede haber alcanzado el límite de almacenamiento.");
      return false;
    }
  }

    function guardarHerramientas() {
    try {
      localStorage.setItem(KEY_HERRAMIENTAS, JSON.stringify(herramientas));
      window.avisoErrorGuardado = false;
      return true;
    } catch (error) {
      console.error("Error al guardar herramientas:", error);
      avisarCuota("No se pudo guardar el catálogo de herramientas. El navegador puede haber alcanzado el límite de almacenamiento.");
      return false;
    }
  }
  /* ----------------------------------------------------------
     4. Constructores de UI reutilizables
     ---------------------------------------------------------- */

  function participantesSeleccionados(contenedor) {
    if (!contenedor) return [];
    return [...contenedor.querySelectorAll('input[type="checkbox"]:checked')].map(x => x.value);
  }

  function construirOpcionesEquipo(contenedor, seleccionados = [], roles = {}) {
    if (!contenedor) return;
    contenedor.replaceChildren();

    IA.forEach(ia => {
      const fila = document.createElement("div");
      fila.className = "ia-opcion";

      const check = document.createElement("input");
      check.type = "checkbox";
      check.value = ia.id;
      check.id = contenedor.id + "_" + ia.id;
      check.checked = seleccionados.includes(ia.id);

      const etiqueta = document.createElement("label");
      etiqueta.htmlFor = check.id;
      etiqueta.textContent = ia.nombre;
      etiqueta.style.margin = "0";

      const selector = document.createElement("select");
      selector.id = contenedor.id + "rol" + ia.id;
      selector.className = "rol-selector";
      selector.setAttribute("aria-label", "Rol de " + ia.nombre);

      ROLES.forEach(rol => {
        const op = document.createElement("option");
        op.value = rol;
        op.textContent = rol;
        selector.appendChild(op);
      });
      selector.value = roles[ia.id] || "Investigador";

      fila.append(check, etiqueta, selector);
      contenedor.appendChild(fila);
    });
  }

  function obtenerRoles(contenedor) {
    const resultado = {};
    if (!contenedor) return resultado;
    IA.forEach(ia => {
      const selector = document.getElementById(contenedor.id + "rol" + ia.id);
      if (selector) resultado[ia.id] = selector.value;
    });
    return resultado;
  }

  function llenarCoordinadores(select, seleccionados = [], valor = "") {
    if (!select) return;
    select.replaceChildren();

    const ninguno = document.createElement("option");
    ninguno.value = "";
    ninguno.textContent = "Sin coordinador";
    select.appendChild(ninguno);

    seleccionados.forEach(id => {
      const ia = IA.find(x => x.id === id);
      if (!ia) return;
      const op = document.createElement("option");
      op.value = id;
      op.textContent = ia.nombre;
      select.appendChild(op);
    });

    select.value = (valor && seleccionados.includes(valor)) ? valor : "";
  }

  /* ----------------------------------------------------------
     5. Prompts
     ---------------------------------------------------------- */

  function funcionPorRol(rol) {
    const r = String(rol || "").toLowerCase();
    if (r.includes("auditor"))      return "Audita la propuesta. Identifica riesgos, errores, contradicciones, problemas de seguridad y posibles mejoras. No asumas la coordinación.";
    if (r.includes("arquitecto"))   return "Diseña la estructura y arquitectura de la solución. Define componentes, funcionamiento, relaciones entre partes y requisitos técnicos. No asumas la coordinación.";
    if (r.includes("investigador")) return "Investiga el problema, identifica información necesaria, verifica hechos y presenta fundamentos. Distingue hechos de supuestos.";
    if (r.includes("especialista")) return "Desarrolla la solución desde tu especialidad técnica. Explica requisitos, procedimientos y alternativas.";
    if (r.includes("analista"))     return "Analiza el problema, compara alternativas, identifica ventajas, limitaciones y riesgos.";
    if (r.includes("redactor"))     return "Organiza y redacta la información con claridad, coherencia y estructura.";
    return "Desarrolla tu aporte desde tu especialidad y explica cómo complementa el trabajo del equipo.";
  }

  function equipoEnTexto(proyecto) {
    return (proyecto.participantes || []).map(id => {
      const ia = IA.find(x => x.id === id);
      return (ia ? ia.nombre : id) + " — Rol: " + (proyecto.roles?.[id] || "Investigador");
    }).join("\n");
  }

  function promptSinCoordinador(proyecto, rol) {
    return "Trabaja exclusivamente desde tu rol de " + rol +
      ". No asumas autoridad de coordinador.\n\n" +
      "PROYECTO: " + proyecto.nombre + "\n\n" +
      "TAREA ORIGINAL:\n" + proyecto.instruccion + "\n\n" +
      "EQUIPO Y ROLES:\n" + equipoEnTexto(proyecto) + "\n\n" +
      "TU RESPONSABILIDAD:\n" + funcionPorRol(rol) + "\n\n" +
      "Entrega tu aporte de forma clara, concreta y verificable. " +
      "Indica qué información necesitas de los demás participantes. " +
      "No inventes datos ni fuentes.";
  }

  function promptBase(pregunta, rol, tipo) {
    let instruccionRol = "Responde directamente a la pregunta con claridad, profundidad y fundamentos.";

    if (tipo === "analisis") {
      instruccionRol = "Analiza críticamente la pregunta desde tu especialidad. Identifica supuestos, riesgos, alternativas y conclusiones.";
    } else if (tipo === "mixto" && /auditor|crítico/i.test(rol)) {
      instruccionRol = "No repitas una respuesta general: audita el planteamiento, detecta errores, riesgos y contradicciones, y propone mejoras.";
    } else if (tipo === "mixto" && /investigador|especialista|arquitecto/i.test(rol)) {
      instruccionRol = "Investiga y desarrolla una respuesta sustancial desde tu especialidad, con ejemplos y fundamentos.";
    }

    return "Trabajas como integrante de una mesa de inteligencias artificiales.\n\n" +
      "PREGUNTA / TAREA:\n" + pregunta + "\n\n" +
      "TU ROL: " + rol + "\n\n" + instruccionRol +
      "\n\nDistingue hechos, supuestos y recomendaciones. No inventes fuentes ni datos.";
  }

  /* ----------------------------------------------------------
     6. Navegación entre vistas
     ---------------------------------------------------------- */

      function mostrarModo(modo) {
    const esProyectos = modo === "proyectos";
    const esConsulta = modo === "consulta";
    const esHerramientas = modo === "herramientas";

    $("vistaProyectos").classList.toggle("oculto", !esProyectos);
    $("vistaConsulta").classList.toggle("oculto", !esConsulta);
    $("vistaHerramientas").classList.toggle("oculto", !esHerramientas);

    $("modoProyectos").classList.toggle("activo", esProyectos);
    $("modoConsulta").classList.toggle("activo", esConsulta);
    $("modoHerramientas").classList.toggle("activo", esHerramientas);
  }

  /* ----------------------------------------------------------
     7. Lista de proyectos
     ---------------------------------------------------------- */

  function renderListaProyectos() {
    const lista = $("listaProyectos");
    lista.replaceChildren();

    if (!proyectos.length) {
      const p = document.createElement("p");
      p.className = "aviso";
      p.textContent = "Todavía no tienes proyectos. Pulsa «Nuevo proyecto» para comenzar.";
      lista.appendChild(p);
      return;
    }

    [...proyectos]
      .sort((a, b) => b.actualizado - a.actualizado)
      .forEach(p => {
        const tarjeta = document.createElement("div");
        tarjeta.className = "proyecto-tarjeta";

        const h = document.createElement("h3");
        h.textContent = p.nombre || "Proyecto sin nombre";

        const estado = document.createElement("div");
        estado.className = "estado";
        estado.textContent = p.estado;

        const desc = document.createElement("p");
        desc.textContent = p.descripcion || "Sin descripción";

        tarjeta.append(h, estado, desc, crearBoton("Abrir proyecto", () => abrirProyecto(p.id)));
        lista.appendChild(tarjeta);
      });
  }

  function nuevoProyecto() {
    const nombre = prompt("¿Cómo se llamará el proyecto?");
    if (!nombre || !nombre.trim()) return;

    const p = normalizarProyecto({
      id: idNuevo(),
      nombre: nombre.trim(),
      descripcion: "",
      estado: "En desarrollo",
      instruccion: "",
      participantes: IDS_VALIDOS,
      roles: {},
      coordinador: "",
      respuestas: {},
      rondas: [],
      actualizado: Date.now()
    });

    proyectos.push(p);
    guardarProyectos();
    renderListaProyectos();
    abrirProyecto(p.id);
  }

  /* ----------------------------------------------------------
     8. Abrir / cerrar / sincronizar proyecto
     ---------------------------------------------------------- */

  function abrirProyecto(id) {
    const indice = proyectos.findIndex(p => p.id === id);
    if (indice === -1) return;

    proyectoActual = normalizarProyecto(proyectos[indice]);
    proyectos[indice] = proyectoActual;

    $("listaProyectos").classList.add("oculto");
    $("crearProyecto").classList.add("oculto");
    $("areaProyecto").classList.remove("oculto");

    $("nombreProyecto").value = proyectoActual.nombre;
    $("tituloProyecto").textContent = proyectoActual.nombre;
    $("descripcionProyecto").value = proyectoActual.descripcion;
    $("estadoProyecto").value = proyectoActual.estado;
    $("instruccionProyecto").value = proyectoActual.instruccion;

    construirOpcionesEquipo($("equipoProyecto"), proyectoActual.participantes, proyectoActual.roles);
    llenarCoordinadores($("coordinadorProyecto"), proyectoActual.participantes, proyectoActual.coordinador);

    $("resultadoPlan").replaceChildren();
    $("aprobarPlan").classList.add("oculto");

    renderRespuestasProyecto();
    renderHistorialProyecto();
  }

  function cerrarProyecto() {
    clearTimeout(temporizadorGuardado);
    sincronizarProyecto();
    proyectoActual = null;

    $("areaProyecto").classList.add("oculto");
    $("listaProyectos").classList.remove("oculto");
    $("crearProyecto").classList.remove("oculto");
    renderListaProyectos();
  }

  function sincronizarProyecto() {
    if (!proyectoActual) return;

    const equipo = $("equipoProyecto");

    proyectoActual.nombre = ($("nombreProyecto").value || "").trim() || "Proyecto sin nombre";
    proyectoActual.descripcion = $("descripcionProyecto").value;
    proyectoActual.estado = $("estadoProyecto").value;
    proyectoActual.instruccion = $("instruccionProyecto").value;
    proyectoActual.participantes = participantesSeleccionados(equipo);
    proyectoActual.roles = obtenerRoles(equipo);
    proyectoActual.coordinador = $("coordinadorProyecto").value;
    proyectoActual.actualizado = Date.now();

    guardarProyectos();
    $("tituloProyecto").textContent = proyectoActual.nombre;
  }

  function sincronizarDiferido() {
    clearTimeout(temporizadorGuardado);
    temporizadorGuardado = setTimeout(sincronizarProyecto, 350);
  }

  /* ----------------------------------------------------------
     9. Cuadros de trabajo por IA
     ---------------------------------------------------------- */

  function renderRespuestasProyecto() {
    const cont = $("resultadosProyecto");
    cont.replaceChildren();
    if (!proyectoActual) return;

    proyectoActual.respuestas = proyectoActual.respuestas || {};
    const ids = proyectoActual.participantes || [];

    ids.forEach(id => {
      const ia = IA.find(x => x.id === id);
      if (!ia) return;

      const rol = proyectoActual.roles?.[id] || "Investigador";
      const hayCoordinador = Boolean(proyectoActual.coordinador);

      const prompt = hayCoordinador
        ? promptBase(proyectoActual.instruccion, rol, "todos")
        : promptSinCoordinador(proyectoActual, rol);

      const bloque = document.createElement("div");
      bloque.className = "ia";

      const h = document.createElement("h3");
      h.textContent = ia.nombre + " — " + rol;

      const instruccion = document.createElement("textarea");
      instruccion.value = prompt;
      instruccion.readOnly = true;

      const texto = document.createElement("textarea");
      texto.value = proyectoActual.respuestas[id] || "";
      texto.placeholder = "Pega aquí la respuesta de " + ia.nombre;
      texto.addEventListener("input", () => {
        proyectoActual.respuestas[id] = texto.value;
        proyectoActual.actualizado = Date.now();
        sincronizarDiferido();
      });

      bloque.append(
        h,
        instruccion,
        crearBoton("Copiar instrucción", () => copiar(prompt)),
        crearBoton("Abrir " + ia.nombre, () => abrirUrl(ia.url), "secundario"),
        texto
      );

      cont.appendChild(bloque);
    });
  }

  /* ----------------------------------------------------------
     10. Planificación
     ---------------------------------------------------------- */

  function planificar() {
    if (!proyectoActual) return;
    sincronizarProyecto();

    const ids = proyectoActual.participantes || [];
    if (!ids.length) return alert("Selecciona al menos una IA.");
    if (!proyectoActual.instruccion.trim()) return alert("Escribe primero la tarea del proyecto.");

    const cont = $("resultadoPlan");
    cont.replaceChildren();

    const sinCoordinador = !proyectoActual.coordinador;
    const coordinador = IA.find(x => x.id === proyectoActual.coordinador);

    if (!sinCoordinador && !coordinador) {
      return alert("El coordinador seleccionado no es válido. Vuelve a elegirlo.");
    }

    const aviso = document.createElement("p");
    aviso.className = "aviso";
    aviso.textContent = sinCoordinador
      ? "Cada IA recibirá una instrucción según su rol. Ninguna actuará como coordinadora."
      : "Envía la instrucción al coordinador y pega aquí su propuesta.";
    cont.appendChild(aviso);

    if (sinCoordinador) {
      ids.forEach(id => {
        const ia = IA.find(x => x.id === id);
        if (!ia) return;

        const rol = proyectoActual.roles?.[id] || "Investigador";
        const prompt = promptSinCoordinador(proyectoActual, rol);

        const bloque = document.createElement("div");
        bloque.className = "ia";

        const titulo = document.createElement("h3");
        titulo.textContent = ia.nombre + " — " + rol;

        const area = document.createElement("textarea");
        area.value = prompt;
        area.readOnly = true;

        bloque.append(
          titulo,
          area,
          crearBoton("Copiar instrucción para " + ia.nombre, () => copiar(prompt)),
          crearBoton("Abrir " + ia.nombre, () => abrirUrl(ia.url), "secundario")
        );

        cont.appendChild(bloque);
      });
    } else {
      const prompt =
        "Actúa como coordinador de una mesa de inteligencias artificiales.\n\n" +
        "PROYECTO: " + proyectoActual.nombre + "\n\n" +
        "TAREA ORIGINAL:\n" + proyectoActual.instruccion + "\n\n" +
        "EQUIPO Y ROLES:\n" + equipoEnTexto(proyectoActual) + "\n\n" +
        "TU FUNCIÓN: organiza el trabajo. Divide la tarea en actividades complementarias, " +
        "asigna una actividad concreta a cada participante según su rol, establece el resultado esperado " +
        "y señala cómo se integrarán los resultados.\n\n" +
        "Entrega un plan numerado, claro y verificable. No inventes datos ni fuentes. " +
        "No ejecutes las tareas: presenta primero el plan para su revisión y aprobación.";

      const area = document.createElement("textarea");
      area.value = prompt;
      area.readOnly = true;

      cont.append(
        area,
        crearBoton("Copiar instrucción para el coordinador", () => copiar(prompt)),
        crearBoton("Abrir " + coordinador.nombre, () => abrirUrl(coordinador.url), "secundario")
      );
    }

    const respuesta = document.createElement("textarea");
    respuesta.id = "respuestaCoordinador";
    respuesta.placeholder = sinCoordinador
      ? "Pega aquí las contribuciones de las IA para integrarlas..."
      : "Pega aquí el plan propuesto por el coordinador...";
    cont.appendChild(respuesta);

    $("aprobarPlan").classList.remove("oculto");
  }

  function aprobarPlan() {
    if (!proyectoActual) return;

    const respuesta = $("respuestaCoordinador");
    if (!respuesta || !respuesta.value.trim()) {
      return alert("Pega primero la propuesta del coordinador.");
    }

    proyectoActual.planTrabajo = respuesta.value.trim();
    proyectoActual.planAprobado = true;
    proyectoActual.actualizado = Date.now();
    guardarProyectos();

    $("aprobarPlan").classList.add("oculto");

    const nota = document.createElement("p");
    nota.className = "aviso ok";
    nota.textContent = "Plan guardado y aprobado para este proyecto.";
    $("resultadoPlan").appendChild(nota);

    alert("Plan de trabajo guardado y aprobado.");
  }

  /* ----------------------------------------------------------
     11. Rondas e historial
     ---------------------------------------------------------- */

  function prepararRonda() {
    if (!proyectoActual) return;
    sincronizarProyecto();
    if (!proyectoActual.instruccion.trim()) return alert("Escribe una instrucción para esta ronda.");
    if (!proyectoActual.participantes.length) return alert("Selecciona al menos una IA.");

    renderRespuestasProyecto();
    alert("Trabajo preparado. Copia la instrucción y pega cada respuesta en su espacio.");
  }

  function guardarRonda() {
    if (!proyectoActual) return;
    sincronizarProyecto();

    proyectoActual.rondas = Array.isArray(proyectoActual.rondas) ? proyectoActual.rondas : [];

    const respuestas = {};
    (proyectoActual.participantes || []).forEach(id => {
      respuestas[id] = proyectoActual.respuestas?.[id] || "";
    });

    proyectoActual.rondas.push({
      fecha: new Date().toISOString(),
      instruccion: proyectoActual.instruccion,
      participantes: [...proyectoActual.participantes],
      roles: { ...proyectoActual.roles },
      coordinador: proyectoActual.coordinador,
      respuestas
    });

    proyectoActual.actualizado = Date.now();
    guardarProyectos();
    renderHistorialProyecto();
    alert("Ronda guardada en este proyecto.");
  }

  function prepararDebate() {
    if (!proyectoActual) return;

    const ids = proyectoActual.participantes || [];
    const conRespuesta = ids.filter(id => (proyectoActual.respuestas?.[id] || "").trim());

    if (conRespuesta.length < 2) {
      return alert("Necesitamos al menos dos respuestas para preparar un debate.");
    }

    const partes = ids.map(id => {
      const ia = IA.find(x => x.id === id);
      const respuesta = proyectoActual.respuestas?.[id] || "";
      return (ia ? ia.nombre : id) + ":\n" + (respuesta || "Sin respuesta");
    });

    const prompt = "Actúa como coordinador de un equipo de inteligencias artificiales.\n\nPROYECTO: " +
      proyectoActual.nombre + "\n\nINSTRUCCIÓN ORIGINAL:\n" + proyectoActual.instruccion +
      "\n\nRESPUESTAS:\n" + partes.join("\n\n") +
      "\n\nCompara las propuestas, identifica coincidencias y contradicciones, cuestiona errores " +
      "y presenta una síntesis fundamentada.";

    const panel = document.createElement("div");
    panel.className = "ia";

    const h = document.createElement("h3");
    h.textContent = "Instrucción para el debate conjunto";

    const area = document.createElement("textarea");
    area.value = prompt;
    area.readOnly = true;

    panel.append(h, area, crearBoton("Copiar instrucción del debate", () => copiar(prompt)));

    const coord = IA.find(x => x.id === proyectoActual.coordinador);
    if (coord) {
      panel.appendChild(crearBoton("Abrir coordinador: " + coord.nombre, () => abrirUrl(coord.url), "secundario"));
    }

    $("resultadosProyecto").appendChild(panel);
    panel.scrollIntoView({ behavior: "smooth" });
  }

  function renderHistorialProyecto() {
    const cont = $("historialProyecto");
    cont.replaceChildren();

    if (!proyectoActual || !proyectoActual.rondas.length) return;

    const h = document.createElement("h3");
    h.textContent = "Historial de rondas (" + proyectoActual.rondas.length + ")";
    h.style.marginTop = "22px";
    cont.appendChild(h);

    proyectoActual.rondas.slice().reverse().forEach((r, i) => {
      const d = document.createElement("div");
      d.className = "consulta-tarjeta";

      const titulo = document.createElement("strong");
      titulo.textContent = "Ronda " + (proyectoActual.rondas.length - i);

      const fecha = document.createElement("p");
      fecha.textContent = new Date(r.fecha).toLocaleString();
      fecha.style.color = "var(--muted)";
      fecha.style.fontSize = "12px";

      const tarea = document.createElement("p");
      tarea.textContent = r.instruccion;

      const botonVer = crearBoton("Ver respuestas de esta ronda", () => {
        const detalle = d.querySelector(".detalle-ronda");
        const oculto = detalle.classList.toggle("oculto");
        botonVer.textContent = oculto ? "Ver respuestas de esta ronda" : "Ocultar respuestas";
      }, "secundario");

      const recuperar = crearBoton("Recuperar esta ronda", () => {
        if (!confirm("¿Recuperar esta ronda? El trabajo actual de los cuadros será reemplazado, pero la ronda guardada permanecerá intacta.")) return;

        proyectoActual.instruccion = r.instruccion || "";
        proyectoActual.participantes = [...(r.participantes || Object.keys(r.respuestas || {}))];
        proyectoActual.roles = { ...(r.roles || {}) };
        proyectoActual.coordinador = r.coordinador || "";
        proyectoActual.respuestas = { ...(r.respuestas || {}) };

        $("instruccionProyecto").value = proyectoActual.instruccion;

        construirOpcionesEquipo($("equipoProyecto"), proyectoActual.participantes, proyectoActual.roles);
        llenarCoordinadores($("coordinadorProyecto"), proyectoActual.participantes, proyectoActual.coordinador);

        proyectoActual.actualizado = Date.now();
        guardarProyectos();

        renderRespuestasProyecto();
        renderHistorialProyecto();

        alert("Ronda recuperada. Sus respuestas ya están en los cuadros de trabajo.");
      }, "secundario");

      const detalle = document.createElement("div");
      detalle.className = "detalle-ronda oculto";

      Object.keys(r.respuestas || {}).forEach(id => {
        const ia = IA.find(x => x.id === id);

        const nombre = document.createElement("h4");
        nombre.textContent = ia ? ia.nombre : id;

        const texto = document.createElement("textarea");
        texto.value = r.respuestas[id] || "";
        texto.readOnly = true;
        texto.rows = 8;

        detalle.append(nombre, texto);
      });

      const acciones = document.createElement("div");
      acciones.className = "acciones";
      acciones.append(botonVer, recuperar);

      d.append(titulo, fecha, tarea, acciones, detalle);
      cont.appendChild(d);
    });
  }

  /* ----------------------------------------------------------
     12. Exportar / importar
     ---------------------------------------------------------- */

  function exportar() {
    if (proyectoActual) {
      sincronizarProyecto();
      const nombre = (proyectoActual.nombre || "proyecto").replace(/[^a-z0-9-]/gi, "") || "proyecto";
      descargarJSON({ formato: "mesa-multiia-proyecto-v1", proyecto: proyectoActual }, nombre + ".json");
    } else {
      descargarJSON({ formato: "mesa-multiia-backup-v1", proyectos }, "mesa_multiia_backup.json");
    }
  }

  async function importarDesdeArchivo(evento) {
    const file = evento.target.files?.[0];
    if (!file) return;

    try {
      const data = JSON.parse(await file.text());

      const lista = Array.isArray(data?.proyectos) ? data.proyectos
                  : Array.isArray(data)              ? data
                  : data?.proyecto                   ? [data.proyecto]
                  : [data];

      const validos = lista
        .map(normalizarProyecto)
        .filter(p => p && typeof p.nombre === "string");

      if (!validos.length) throw new Error("Formato no reconocido");

      validos.forEach(p => {
        if (proyectos.some(x => x.id === p.id)) p.id = idNuevo();
        proyectos.push(p);
      });

      guardarProyectos();
      renderListaProyectos();
      abrirProyecto(proyectos[proyectos.length - 1].id);
      alert("Importado: " + validos.length + " proyecto(s).");
    } catch (error) {
      console.error("Error de importación:", error);
      alert("No se pudo importar. Selecciona un respaldo JSON de Mesa Multi-IA.");
    } finally {
      evento.target.value = "";
    }
  }

  /* ----------------------------------------------------------
     13. Consulta rápida
     ---------------------------------------------------------- */

  function renderEquipoConsulta(reiniciar = false) {
    if (equipoConsultaInicializado && !reiniciar) return;
    construirOpcionesEquipo($("equipoConsulta"), IDS_VALIDOS);
    actualizarCoordinadorConsulta();
    equipoConsultaInicializado = true;
  }

  function actualizarCoordinadorConsulta() {
    const select = $("coordinadorConsulta");
    llenarCoordinadores(select, participantesSeleccionados($("equipoConsulta")), select.value);
  }

  function prepararConsulta() {
    const pregunta = $("preguntaRapida").value.trim();
    const cont = $("resultadosConsulta");
    cont.replaceChildren();

    const ids = participantesSeleccionados($("equipoConsulta"));
    if (!pregunta) return alert("Escribe una pregunta.");
    if (!ids.length) return alert("Selecciona al menos una IA.");

    const tipo = $("modoConsultaTipo").value;
    const roles = obtenerRoles($("equipoConsulta"));

    consultaActual = {
      id: idNuevo(),
      pregunta,
      tipo,
      participantes: ids,
      roles,
      coordinador: $("coordinadorConsulta").value,
      respuestas: {}
    };

    ids.forEach(id => {
      const ia = IA.find(x => x.id === id);
      if (!ia) return;
      const rol = roles[id] || "Investigador";
      const prompt = promptBase(pregunta, rol, tipo);

      const bloque = document.createElement("div");
      bloque.className = "ia";

      const h = document.createElement("h3");
      h.textContent = ia.nombre + " — " + rol;

      const area = document.createElement("textarea");
      area.dataset.iaId = id;
      area.placeholder = "Pega aquí la respuesta de " + ia.nombre;
      area.addEventListener("input", () => {
        consultaActual.respuestas[id] = area.value;
      });

      bloque.append(
        h,
        crearBoton("Copiar instrucción", () => copiar(prompt)),
        crearBoton("Abrir " + ia.nombre, () => abrirUrl(ia.url), "secundario"),
        area
      );

      cont.appendChild(bloque);
    });

    const nota = document.createElement("p");
    nota.className = "aviso";
    nota.textContent = "La consulta no crea un proyecto. Puedes guardar una copia en el historial si quieres conservarla.";
    cont.prepend(nota);
  }

  function guardarConsulta() {
    if (!consultaActual) return alert("Primero prepara una consulta.");

    document.querySelectorAll('#resultadosConsulta .ia textarea[data-ia-id]').forEach(area => {
      consultaActual.respuestas[area.dataset.iaId] = area.value;
    });

    consultas.unshift({ ...consultaActual, fecha: new Date().toISOString() });
    guardarConsultas();
    renderHistorialConsultas();
    alert("Consulta guardada en el historial rápido.");
  }

  function renderHistorialConsultas() {
    const cont = $("historialConsultas");
    cont.replaceChildren();
    if (!consultas.length) return;

    const h = document.createElement("h3");
    h.textContent = "Historial de consultas guardadas";
    h.style.marginTop = "22px";
    cont.appendChild(h);

    consultas.slice(0, 20).forEach(c => {
      const d = document.createElement("div");
      d.className = "consulta-tarjeta";

      const q = document.createElement("p");
      q.textContent = c.pregunta;

      const f = document.createElement("small");
      f.textContent = new Date(c.fecha).toLocaleString();
      f.style.color = "var(--muted)";

      const b = crearBoton("Ver respuestas guardadas", () => {
        const resumen = (c.participantes || []).map(id => {
          const ia = IA.find(x => x.id === id);
          return (ia ? ia.nombre : id) + ":\n" + (c.respuestas?.[id] || "Sin respuesta guardada");
        }).join("\n\n");
        alert("Pregunta:\n" + c.pregunta + "\n\n" + resumen);
      }, "secundario");

      d.append(q, f, b);
      cont.appendChild(d);
    });
  }
     function renderHerramientas() {
    const cont = $("listaHerramientas");
    cont.replaceChildren();

    if (!herramientas.length) {
      const aviso = document.createElement("p");
      aviso.className = "aviso";
      aviso.textContent = "Todavía no hay herramientas registradas. Pulsa «Agregar herramienta» para comenzar.";
      cont.appendChild(aviso);
      return;
    }

    herramientas.forEach(herramienta => {
      const tarjeta = document.createElement("div");
      tarjeta.className = "consulta-tarjeta";

      const nombre = document.createElement("h3");
      nombre.textContent = herramienta.nombre || "Herramienta sin nombre";

      const categoria = document.createElement("p");
      categoria.textContent = "Categoría: " + (herramienta.categoria || "Sin categoría");

      const especialidad = document.createElement("p");
      especialidad.textContent = "Función: " + (herramienta.especialidad || "Sin especificar");

      const descripcion = document.createElement("p");
      descripcion.textContent = herramienta.descripcion || "";

      const estado = document.createElement("small");
      estado.textContent = herramienta.activa === false ? "Desactivada" : "Activa";
      estado.style.color = "var(--muted)";

      tarjeta.append(nombre, categoria, especialidad, descripcion, estado);

      if (herramienta.url) {
        tarjeta.appendChild(
          crearBoton("Abrir herramienta", () => abrirUrl(herramienta.url), "secundario")
        );
      }

      cont.appendChild(tarjeta);
    });
}

  /* ----------------------------------------------------------
     14. Wiring de eventos
     ---------------------------------------------------------- */

  $("modoProyectos").onclick = () => mostrarModo("proyectos");

$("modoConsulta").onclick = () => {
  mostrarModo("consulta");
  renderEquipoConsulta();
  renderHistorialConsultas();
};

$("modoHerramientas").onclick = () => {
  mostrarModo("herramientas");
  renderHerramientas();
};

$("agregarHerramienta").onclick = () => {
  $("formularioHerramienta").classList.remove("oculto");
};

$("cancelarHerramienta").onclick = () => {
  $("formularioHerramienta").classList.add("oculto");
};

  $("crearProyecto").onclick = nuevoProyecto;
  $("exportarProyecto").onclick = exportar;
  $("importarProyecto").onclick = () => $("archivoImportar").click();
  $("archivoImportar").addEventListener("change", importarDesdeArchivo);

  $("cerrarProyecto").onclick = cerrarProyecto;
  $("planificarProyecto").onclick = planificar;
  $("aprobarPlan").onclick = aprobarPlan;
  $("prepararProyecto").onclick = prepararRonda;
  $("guardarRonda").onclick = guardarRonda;
  $("debateProyecto").onclick = prepararDebate;

  ["nombreProyecto", "descripcionProyecto", "instruccionProyecto"].forEach(id => {
    $(id).addEventListener("input", sincronizarDiferido);
    $(id).addEventListener("change", sincronizarProyecto);
  });
  $("estadoProyecto").addEventListener("change", sincronizarProyecto);

  $("equipoProyecto").addEventListener("change", () => {
    const selectCoord = $("coordinadorProyecto");
    const ids = participantesSeleccionados($("equipoProyecto"));
    llenarCoordinadores(selectCoord, ids, selectCoord.value);
    sincronizarProyecto();
  });
  $("coordinadorProyecto").addEventListener("change", sincronizarProyecto);

  $("equipoConsulta").addEventListener("change", actualizarCoordinadorConsulta);
  $("prepararConsulta").onclick = prepararConsulta;
  $("guardarConsulta").onclick = guardarConsulta;

  /* ----------------------------------------------------------
     15. Render inicial
     ---------------------------------------------------------- */

  renderListaProyectos();
  renderEquipoConsulta();
  renderHistorialConsultas();

})();
