// Controladores de pantalla de TurnoYa. Cada página declara data-pagina en <body>.
import * as D from "./datos.js";

const $ = (s, r = document) => r.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const svg = (d, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  reloj: (s) => svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', s),
  check: (s) => svg('<path d="m5 12 5 5L20 7"/>', s),
  tijera: (s) => svg('<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12"/>', s),
  user: (s) => svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>', s),
  cal: (s) => svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>', s),
  dinero: (s) => svg('<path d="M12 3v18M17 7H9.5a3 3 0 0 0 0 6h5a3 3 0 0 1 0 6H6"/>', s),
  alerta: (s) => svg('<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>', s),
};
const iniciales = (n) => n.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
const param = (k) => new URLSearchParams(location.search).get(k);
const ir = (url) => location.assign(url);

function alerta(el, tipo, html) {
  el.className = `alerta alerta--${tipo}`;
  el.innerHTML = `${tipo === "exito" ? I.check() : I.alerta()} <span>${html}</span>`;
  el.hidden = false;
  if (tipo === "error") el.focus?.();
}

function opcion(nombre, valor, marcado, cuerpo) {
  return `<label class="opcion">
    <input class="requiere-seleccion" type="radio" name="${nombre}" value="${esc(valor)}" required${marcado ? " checked" : ""}>
    <span class="opcion__caja">${cuerpo}<span class="marca">${I.check(16)}</span></span>
  </label>`;
}

function filasResumen(r) {
  const s = D.servicio(r.servicioId), b = D.barbero(r.barberoId);
  const filas = [["tijera", "Servicio", s ? s.nombre : "Servicio retirado"],
    ["user", "Barbero", r.barberoId === "cualquiera" ? "Cualquier barbero disponible" : b ? b.nombre : ""],
    ["cal", "Fecha", D.fechaLarga(r.fecha)], ["reloj", "Hora", D.horaLegible(r.hora)],
    ["dinero", "Precio", D.pesos(r.precio ?? s?.precio ?? 0)]];
  return filas.map(([ic, k, v]) => `<div><dt><span class="icono-azul">${I[ic]()}</span> ${k}</dt><dd>${esc(v)}</dd></div>`).join("");
}

// ---------- Cliente ----------
const paginas = {
  servicios() {
    const b = D.borrador();
    $("[data-lista]").innerHTML = D.servicios().map((s) => opcion("servicio", s.id, s.id === b.servicioId,
      `<span class="opcion__texto"><span class="opcion__nombre">${esc(s.nombre)}</span>
       <span class="opcion__fila"><span class="precio">${D.pesos(s.precio)}</span><span class="duracion">${I.reloj(16)} ${s.duracion} min</span></span></span>`)).join("");
    $("form").addEventListener("submit", (e) => {
      e.preventDefault();
      D.guardarBorrador({ servicioId: new FormData(e.target).get("servicio"), hora: null });
      ir("barberos.html");
    });
  },

  barberos() {
    const b = D.borrador();
    if (!b.servicioId) return ir("servicios.html");
    const todos = [{ id: "cualquiera", nombre: "Cualquier barbero disponible", especialidad: "Te mostramos más horarios", ini: "Todos" }, ...D.barberos()];
    $("[data-lista]").innerHTML = todos.map((x) => opcion("barbero", x.id, x.id === b.barberoId,
      `<span class="avatar" aria-hidden="true">${esc(x.ini || iniciales(x.nombre))}</span>
       <span class="opcion__texto"><span class="opcion__nombre">${esc(x.nombre)}</span><span class="opcion__detalle">${esc(x.especialidad)}</span></span>`)).join("");
    $("form").addEventListener("submit", (e) => {
      e.preventDefault();
      D.guardarBorrador({ barberoId: new FormData(e.target).get("barbero"), hora: null });
      ir("agenda.html");
    });
  },

  agenda() {
    const b = D.borrador();
    if (!b.servicioId) return ir("servicios.html");
    if (!b.barberoId) return ir("barberos.html");
    const s = D.servicio(b.servicioId);
    const bar = b.barberoId === "cualquiera" ? "cualquier barbero" : D.barbero(b.barberoId).nombre;
    $("[data-contexto]").textContent = `${s.nombre} (${s.duracion} min) con ${bar}.`;
    // Próximos 14 días de atención (RF-04)
    const dias = [];
    for (let f = D.hoyISO(); dias.length < 14; f = D.sumarDias(f, 1)) if (D.abiertoEl(f)) dias.push(f);
    let fecha = dias.includes(b.fecha) ? b.fecha : dias.find((f) => D.disponibilidad(b.barberoId, f, s.duracion).some((x) => x.libre)) || dias[0];
    $("[data-mes]").textContent = `${D.mesAnio(fecha)[0].toUpperCase()}${D.mesAnio(fecha).slice(1)}. Desliza para ver más días.`;
    $("[data-dias]").innerHTML = dias.map((f) => {
      const d = D.deISO(f), nd = D.nombreDia(f), letra = nd[0].toUpperCase() + nd.slice(1, 3);
      return `<label class="dia"><input type="radio" name="dia" value="${f}" aria-label="${D.fechaLarga(f)}"${f === fecha ? " checked" : ""}><span>${letra}<b>${d.getDate()}</b></span></label>`;
    }).join("");
    const pintar = () => {
      const lista = D.disponibilidad(b.barberoId, fecha, s.duracion);
      $("[data-titulo-horas]").textContent = `Horarios del ${D.fechaLarga(fecha).toLowerCase()}`;
      const vacio = !lista.some((x) => x.libre);
      $("[data-vacio]").hidden = !vacio;
      $("[data-horas]").innerHTML = lista.map((x) => `<label class="hora"><input class="requiere-seleccion" type="radio" name="hora" value="${x.hora}"${x.libre ? " required" : " disabled"}${x.libre && x.hora === b.hora && fecha === b.fecha ? " checked" : ""}><span>${x.hora}${x.libre ? "" : '<span class="sr"> ocupado</span>'}</span></label>`).join("");
    };
    pintar();
    $("[data-dias]").addEventListener("change", (e) => { fecha = e.target.value; pintar(); });
    $("form").addEventListener("submit", (e) => {
      e.preventDefault();
      const hora = new FormData(e.target).get("hora");
      if (!hora) return;
      D.guardarBorrador({ fecha, hora });
      ir("datos.html");
    });
  },

  datos() {
    const b = D.borrador();
    if (!b.hora) return ir("agenda.html");
    if (b.cliente) $("#nombre").value = b.cliente;
    if (b.celular) $("#celular").value = b.celular;
    $("form").addEventListener("submit", (e) => {
      e.preventDefault();
      D.guardarBorrador({ cliente: $("#nombre").value.trim(), celular: $("#celular").value.trim() });
      ir("resumen.html");
    });
  },

  resumen() {
    const b = D.borrador();
    if (!b.cliente) return ir("datos.html");
    const s = D.servicio(b.servicioId);
    $("[data-resumen]").innerHTML = filasResumen({ ...b, precio: s.precio });
    $("[data-confirmar]").addEventListener("click", () => {
      try {
        const r = D.crearReserva(b);
        D.limpiarBorrador();
        ir(`confirmacion.html?codigo=${r.codigo}`);
      } catch (e) {
        if (e.codigo === "ocupado") alerta($("[data-mensaje]"), "error", 'Ese horario se acaba de ocupar. <a href="agenda.html">Elige otra hora</a>.');
        else alerta($("[data-mensaje]"), "error", "No pudimos guardar la reserva. Inténtalo de nuevo.");
      }
    });
  },

  confirmacion() {
    const r = D.buscarReserva(param("codigo"));
    if (!r) { $("[data-contenido]").hidden = true; $("[data-sin-reserva]").hidden = false; return; }
    const b = D.barbero(r.barberoId);
    $("[data-detalle]").textContent = `${D.fechaLarga(r.fecha)}, ${D.horaLegible(r.hora)} con ${b ? b.nombre : "tu barbero"}.`;
    $("[data-codigo]").textContent = r.codigo;
    $("#copiar").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(r.codigo); $("#copiado").hidden = false; } catch (e) { /* el código sigue visible */ }
    });
  },

  "mis-reservas"() {
    const campo = $("#codigo");
    if (param("codigo")) campo.value = param("codigo");
    $("form").addEventListener("submit", (e) => {
      e.preventDefault();
      const r = D.buscarReserva(campo.value);
      if (r) return ir(`detalle.html?codigo=${r.codigo}`);
      alerta($("[data-mensaje]"), "error", "No encontramos una reserva con ese código. Revisa las letras y números e inténtalo de nuevo.");
    });
  },

  detalle() {
    const r = D.buscarReserva(param("codigo"));
    if (!r) return ir("mis-reservas.html");
    $("[data-codigo]").textContent = r.codigo;
    $("[data-resumen]").innerHTML = filasResumen(r);
    const pasada = r.fecha < D.hoyISO();
    if (r.estado !== "pendiente" || pasada) {
      $("[data-cancelar]").hidden = true;
      const txt = r.estado === "cancelada" ? "Esta reserva fue cancelada." : r.estado === "atendida" ? "Este turno ya fue atendido." : "Este turno ya pasó, así que no se puede cancelar.";
      alerta($("[data-mensaje]"), "info", txt);
    }
    $("[data-si-cancelar]").addEventListener("click", () => {
      D.cancelarReserva(r.codigo);
      ir("cancelada.html");
    });
  },
};

// ---------- Barbería ----------
const ESTADOS = { pendiente: ["Pendiente", "pendiente"], atendida: ["Atendido", "atendido"], cancelada: ["Cancelado", "cancelado"], no_asistio: ["No llegó", "cancelado"] };

function protegida(fn) {
  return () => {
    if (!D.sesion()) return ir(`login.html?volver=${encodeURIComponent(location.pathname.split("/").pop())}`);
    const s = D.sesion();
    const saludo = $("[data-saludo]");
    if (saludo) saludo.textContent = `Hola, ${s.nombre.split(" ")[0]}`;
    fn();
  };
}

Object.assign(paginas, {
  login() {
    if (D.sesion()) return ir("panel.html");
    $("form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const ok = await D.ingresar($("#correo").value, $("#clave").value);
      if (!ok) return alerta($("[data-mensaje]"), "error", "Correo o contraseña incorrectos.");
      const v = param("volver");
      ir(v && /^[a-z-]+\.html$/.test(v) ? v : "panel.html");
    });
  },

  registro() {
    $("form").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await D.registrar({ negocio: $("#negocio").value, nombre: $("#dueno").value, correo: $("#correo-r").value, clave: $("#clave-r").value });
        ir("panel.html");
      } catch (err) {
        alerta($("[data-mensaje]"), "error", err.codigo === "existe" ? 'Ya existe una cuenta con ese correo. <a href="login.html">Ingresa</a>.' : "No pudimos crear la cuenta.");
      }
    });
  },

  panel: protegida(() => {
    const campoFecha = $("#fecha");
    campoFecha.value = D.hoyISO();
    const pintar = () => {
      const f = campoFecha.value || D.hoyISO();
      const rs = D.reservasDelDia(f);
      const cuenta = (e) => rs.filter((r) => r.estado === e).length;
      const ingreso = rs.filter((r) => r.estado === "pendiente" || r.estado === "atendida").reduce((a, r) => a + r.precio, 0);
      $("[data-titulo]").textContent = f === D.hoyISO() ? "Agenda de hoy" : "Agenda del día";
      $("[data-fecha-larga]").textContent = D.fechaLarga(f);
      $("[data-kpis]").innerHTML = [[rs.length, "Turnos del día"], [cuenta("atendida"), "Atendidos"], [cuenta("pendiente"), "Pendientes"], [D.pesos(ingreso), "Ingreso estimado"]]
        .map(([v, n]) => `<li class="kpi"><span class="kpi__valor">${v}</span><span class="kpi__nombre">${n}</span></li>`).join("");
      $("[data-vacio]").hidden = rs.length > 0;
      $("[data-filas]").innerHTML = rs.map((r) => {
        const [et, cl] = ESTADOS[r.estado];
        const s = D.servicio(r.servicioId), b = D.barbero(r.barberoId);
        const acc = r.estado === "pendiente" ? `<button class="btn btn--secundario btn--chico" type="button" data-accion="atendida" data-codigo="${r.codigo}">Atendido<span class="sr"> ${esc(r.cliente)}</span></button>
          <button class="btn btn--secundario btn--chico" type="button" data-accion="no_asistio" data-codigo="${r.codigo}">No llegó<span class="sr"> ${esc(r.cliente)}</span></button>` : "";
        return `<tr><th scope="row">${D.horaLegible(r.hora)}</th><td>${esc(r.cliente)}<span class="solo-movil">${esc(s?.nombre || "")} con ${esc(b?.nombre || "")} · ${r.codigo}</span></td>
          <td class="solo-escritorio codigo-celda">${r.codigo}</td>
          <td class="solo-escritorio">${esc(s?.nombre || "")}</td><td class="solo-escritorio">${esc(b?.nombre || "")}</td>
          <td><span class="estado estado--${cl}">${et}</span></td><td><div class="acciones-fila">${acc}</div></td></tr>`;
      }).join("");
    };
    pintar();
    campoFecha.addEventListener("change", pintar);
    $("[data-filas]").addEventListener("click", (e) => {
      const bt = e.target.closest("[data-accion]");
      if (!bt) return;
      const r = D.cambiarEstado(bt.dataset.codigo, bt.dataset.accion);
      pintar();
      alerta($("[data-mensaje]"), "exito", `Turno de ${esc(r.cliente)} marcado como «${ESTADOS[r.estado][0]}». <button class="btn btn--secundario btn--chico" type="button" data-deshacer="${r.codigo}">Deshacer</button>`);
    });
    $("[data-mensaje]").addEventListener("click", (e) => {
      const bt = e.target.closest("[data-deshacer]");
      if (!bt) return;
      D.cambiarEstado(bt.dataset.deshacer, "pendiente");
      pintar();
      alerta($("[data-mensaje]"), "exito", "Se deshizo el cambio: el turno vuelve a estar pendiente.");
    });
    $("[data-restablecer]").addEventListener("click", () => {
      D.restablecer();
      $("#confirmar-restablecer").hidePopover?.();
      pintar();
      alerta($("[data-mensaje]"), "exito", "Se restauraron los datos de demostración.");
    });
  }),

  gestion: protegida(() => {
    const form = $("form"), msg = $("[data-mensaje]");
    const pintar = () => {
      $("[data-filas]").innerHTML = D.servicios().map((s) => `<tr><th scope="row">${esc(s.nombre)}<span class="solo-movil">${s.duracion} min</span></th><td class="num">${D.pesos(s.precio)}</td><td class="num solo-escritorio">${s.duracion} min</td>
        <td><button class="btn btn--secundario btn--chico" type="button" data-editar="${s.id}">Editar<span class="sr"> ${esc(s.nombre)}</span></button></td></tr>`).join("");
    };
    const limpiar = () => { form.reset(); $("#s-id").value = ""; $("#titulo-form").textContent = "Agregar un servicio"; };
    pintar();
    $("[data-nuevo]").addEventListener("click", () => { limpiar(); $("#s-nombre").focus(); });
    $("[data-filas]").addEventListener("click", (e) => {
      const bt = e.target.closest("[data-editar]");
      if (!bt) return;
      const s = D.servicio(bt.dataset.editar);
      $("#s-id").value = s.id; $("#s-nombre").value = s.nombre; $("#s-precio").value = s.precio; $("#s-dur").value = String(s.duracion);
      $("#titulo-form").textContent = `Editar «${s.nombre}»`;
      $("#s-nombre").focus();
    });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      D.guardarServicio({ id: $("#s-id").value, nombre: $("#s-nombre").value, precio: $("#s-precio").value, duracion: $("#s-dur").value });
      pintar(); limpiar();
      alerta(msg, "exito", "Servicio guardado. Los clientes ya ven el cambio.");
    });
  }),

  "gestion-barberos": protegida(() => {
    const form = $("form"), msg = $("[data-mensaje]");
    const pintar = () => {
      $("[data-lista]").innerHTML = D.barberos().map((b) => `<li class="tarjeta pila"><span class="avatar" aria-hidden="true">${esc(iniciales(b.nombre))}</span>
        <div><h2>${esc(b.nombre)}</h2><p class="apoyo">${esc(b.especialidad)}</p></div>
        <button class="btn btn--secundario btn--chico" type="button" data-editar="${b.id}">Editar<span class="sr"> ${esc(b.nombre)}</span></button></li>`).join("");
    };
    const limpiar = () => { form.reset(); $("#b-id").value = ""; $("#titulo-form").textContent = "Agregar un barbero"; };
    pintar();
    $("[data-nuevo]").addEventListener("click", () => { limpiar(); $("#b-nombre").focus(); });
    $("[data-lista]").addEventListener("click", (e) => {
      const bt = e.target.closest("[data-editar]");
      if (!bt) return;
      const b = D.barbero(bt.dataset.editar);
      $("#b-id").value = b.id; $("#b-nombre").value = b.nombre; $("#b-esp").value = b.especialidad;
      $("#titulo-form").textContent = `Editar a ${b.nombre}`;
      $("#b-nombre").focus();
    });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      D.guardarBarbero({ id: $("#b-id").value, nombre: $("#b-nombre").value, especialidad: $("#b-esp").value });
      pintar(); limpiar();
      alerta(msg, "exito", "Barbero guardado.");
    });
  }),

  reportes: protegida(() => {
    const hasta = D.hoyISO(), desde = D.sumarDias(hasta, -6);
    const r = D.reporte(desde, hasta);
    $("[data-rango]").textContent = `Del ${D.fechaLarga(desde).toLowerCase()} al ${D.fechaLarga(hasta).toLowerCase()}`;
    $("[data-kpis]").innerHTML = [[r.total, "Turnos reservados"], [D.pesos(r.ingreso), "Ingreso estimado"], [r.canceladas, "Cancelaciones"], [r.noAsistio, "No llegaron"]]
      .map(([v, n]) => `<li class="kpi"><span class="kpi__valor">${v}</span><span class="kpi__nombre">${n}</span></li>`).join("");
    const barras = (d) => { const max = Math.max(1, ...d.map((x) => x[1])); return d.map(([k, v]) => `<div class="barra-dato"><span>${esc(k)}</span><span class="barra-dato__pista"><span class="barra-dato__valor" style="width:${Math.round((v / max) * 100)}%"></span></span><b>${v}</b></div>`).join(""); };
    $("[data-por-dia]").innerHTML = barras(r.porDia);
    $("[data-por-servicio]").innerHTML = barras(r.porServicio);
  }),
});

document.addEventListener("click", (e) => {
  if (e.target.closest("[data-salir]")) { e.preventDefault(); D.salir(); ir("login.html"); }
});

const p = document.body.dataset.pagina;
if (paginas[p]) paginas[p]();
