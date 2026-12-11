// Capa de datos de TurnoYa.
// Guarda todo en localStorage del navegador: es la persistencia del MVP (sin servidor).
// Las demás partes de la app solo hablan con estas funciones, así que cambiar
// localStorage por una API real más adelante no obliga a tocar las pantallas.

const CLAVE = "turnoya:v1";
const SESION = "turnoya:sesion";
const BORRADOR = "turnoya:borrador";

export const JORNADA = [
  ["08:00", "12:00"],
  ["14:00", "19:00"],
];
const PASO_MIN = 30;

// ---------- Fechas ----------
export const hoyISO = () => aISO(new Date());
export function aISO(d) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function deISO(iso) {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(a, m - 1, d);
}
export function sumarDias(iso, n) {
  const d = deISO(iso);
  d.setDate(d.getDate() + n);
  return aISO(d);
}
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export const nombreDia = (iso) => DIAS[deISO(iso).getDay()];
export const fechaLarga = (iso) => {
  const d = deISO(iso);
  const t = `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`;
  return t[0].toUpperCase() + t.slice(1);
};
export const mesAnio = (iso) => { const d = deISO(iso); return `${MESES[d.getMonth()]} de ${d.getFullYear()}`; };
export const abiertoEl = (iso) => deISO(iso).getDay() !== 0; // lunes a sábado

export function horaLegible(h) {
  const [hh, mm] = h.split(":").map(Number);
  const s = hh < 12 ? "a. m." : "p. m.";
  return `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, "0")} ${s}`;
}
export const pesos = (n) => "$" + Math.round(n).toLocaleString("es-CO");
const aMin = (h) => { const [a, b] = h.split(":").map(Number); return a * 60 + b; };
const deMin = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

// Franjas de 30 minutos de la jornada (RF-04)
export function franjas() {
  const out = [];
  for (const [a, b] of JORNADA) for (let m = aMin(a); m < aMin(b); m += PASO_MIN) out.push(deMin(m));
  return out;
}

// ---------- Almacenamiento ----------
function leer() {
  try {
    const raw = localStorage.getItem(CLAVE);
    if (raw) return JSON.parse(raw);
  } catch (e) { /* datos dañados: se vuelven a crear */ }
  const datos = semilla();
  escribir(datos);
  return datos;
}
function escribir(datos) {
  localStorage.setItem(CLAVE, JSON.stringify(datos));
}
export function restablecer() {
  localStorage.removeItem(CLAVE);
  return leer();
}

// ---------- Datos de ejemplo ----------
function azar(semillaNum) {
  let s = semillaNum >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const NOMBRES = ["Juan P.", "Carlos M.", "Mateo R.", "Diego L.", "Laura G.", "Andrés T.", "Felipe C.", "Santiago V.", "Camila R.", "Julián O.", "Sergio B.", "Valentina H.", "Kevin A.", "Daniel S.", "Esteban M."];
const DEMO = { correo: "dueno@donfade.com", nombre: "Camilo Ríos", negocio: "Barbería Don Fade",
  // SHA-256 de "turnoya2026"
  hash: "8387cb6642ce041e63766ae3fa1e896c57ed86d0a64dac071fd2a5e064f802ea" };

function semilla() {
  const servicios = [
    { id: "corte", nombre: "Corte clásico", precio: 18000, duracion: 30 },
    { id: "barba", nombre: "Barba", precio: 12000, duracion: 20 },
    { id: "combo", nombre: "Corte + barba", precio: 28000, duracion: 45 },
    { id: "cejas", nombre: "Cejas", precio: 6000, duracion: 10 },
  ];
  const barberos = [
    { id: "camilo", nombre: "Camilo Ríos", especialidad: "Degradados y cortes clásicos" },
    { id: "jhon", nombre: "Jhon Mena", especialidad: "Barba y perfilado" },
    { id: "sebas", nombre: "Sebastián Ortiz", especialidad: "Cortes modernos" },
  ];
  const datos = { version: 1, creado: new Date().toISOString(), servicios, barberos, reservas: [], cuentas: [] };
  const rnd = azar(2026);
  const hoy = hoyISO();
  // Cantidad típica de turnos por día de la semana (lunes a sábado)
  const porDia = { 1: 8, 2: 9, 3: 11, 4: 13, 5: 21, 6: 26 };
  const peso = [0.4, 0.15, 0.3, 0.15]; // corte, barba, combo, cejas
  const elegirServicio = () => { let r = rnd(), a = 0; for (let i = 0; i < peso.length; i++) { a += peso[i]; if (r < a) return servicios[i]; } return servicios[0]; };
  for (let dd = -7; dd <= 13; dd++) {
    const f = sumarDias(hoy, dd);
    if (!abiertoEl(f)) continue;
    let meta = porDia[deISO(f).getDay()];
    if (dd > 0) meta = Math.round(meta * (0.55 - dd * 0.03)); // el futuro va menos lleno
    if (dd === 0) meta = Math.round(meta * 0.6);
    for (let k = 0, intentos = 0; k < meta && intentos < 200; intentos++) {
      const s = elegirServicio();
      const b = barberos[Math.floor(rnd() * barberos.length)];
      const libres = horasLibres(datos, b.id, f, s.duracion, false);
      if (!libres.length) continue;
      const h = libres[Math.floor(rnd() * libres.length)];
      let estado = "pendiente";
      if (dd < 0) { const r = rnd(); estado = r < 0.07 ? "cancelada" : r < 0.12 ? "no_asistio" : "atendida"; }
      datos.reservas.push({ codigo: nuevoCodigo(datos, rnd), fecha: f, hora: h, servicioId: s.id, barberoId: b.id,
        precio: s.precio, duracion: s.duracion, cliente: NOMBRES[Math.floor(rnd() * NOMBRES.length)],
        celular: "300" + String(Math.floor(rnd() * 1e7)).padStart(7, "0"), estado, creada: new Date().toISOString(), ejemplo: true });
      k++;
    }
  }
  datos.cuentas.push({ ...DEMO });
  return datos;
}

// ---------- Consultas ----------
export const servicios = () => leer().servicios;
export const barberos = () => leer().barberos;
export const servicio = (id) => leer().servicios.find((s) => s.id === id);
export const barbero = (id) => leer().barberos.find((b) => b.id === id);

function ocupa(r) {
  const ini = aMin(r.hora);
  return [ini, ini + r.duracion];
}
// Horas en que un barbero puede empezar un servicio de cierta duración
function horasLibres(datos, barberoId, fecha, duracion, quitarPasadas = true) {
  const tomadas = datos.reservas.filter((r) => r.barberoId === barberoId && r.fecha === fecha && r.estado !== "cancelada").map(ocupa);
  const ahora = new Date();
  const minAhora = fecha === aISO(ahora) ? ahora.getHours() * 60 + ahora.getMinutes() : -1;
  const out = [];
  for (const [a, b] of JORNADA) {
    for (let m = aMin(a); m + duracion <= aMin(b); m += PASO_MIN) {
      if (quitarPasadas && m <= minAhora) continue;
      if (tomadas.some(([x, y]) => m < y && x < m + duracion)) continue;
      out.push(deMin(m));
    }
  }
  return out;
}
// Estado de cada franja para la agenda del cliente. barberoId "cualquiera" = libre si algún barbero puede.
export function disponibilidad(barberoId, fecha, duracion) {
  const datos = leer();
  const ids = barberoId === "cualquiera" ? datos.barberos.map((b) => b.id) : [barberoId];
  const libres = new Set(ids.flatMap((id) => horasLibres(datos, id, fecha, duracion)));
  return franjas().map((h) => ({ hora: h, libre: libres.has(h) }));
}

// ---------- Reservas ----------
const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function nuevoCodigo(datos, rnd = Math.random) {
  let c;
  do { c = Array.from({ length: 6 }, () => LETRAS[Math.floor(rnd() * LETRAS.length)]).join(""); }
  while (datos.reservas.some((r) => r.codigo === c));
  return c;
}
export function crearReserva({ servicioId, barberoId, fecha, hora, cliente, celular }) {
  const datos = leer();
  const s = datos.servicios.find((x) => x.id === servicioId);
  if (!s) throw new Error("servicio");
  const candidatos = barberoId === "cualquiera" ? datos.barberos.map((b) => b.id) : [barberoId];
  // Se vuelve a comprobar justo antes de guardar: el horario pudo ocuparse mientras el cliente llenaba sus datos
  const libre = candidatos.find((id) => horasLibres(datos, id, fecha, s.duracion).includes(hora));
  if (!libre) { const e = new Error("ocupado"); e.codigo = "ocupado"; throw e; }
  const r = { codigo: nuevoCodigo(datos), fecha, hora, servicioId, barberoId: libre, precio: s.precio, duracion: s.duracion,
    cliente: cliente.trim(), celular, estado: "pendiente", creada: new Date().toISOString() };
  datos.reservas.push(r);
  escribir(datos);
  return r;
}
export function buscarReserva(codigo) {
  const c = (codigo || "").trim().toUpperCase();
  return leer().reservas.find((r) => r.codigo === c) || null;
}
export function cambiarEstado(codigo, estado) {
  const datos = leer();
  const r = datos.reservas.find((x) => x.codigo === codigo);
  if (!r) return null;
  r.estado = estado;
  r.actualizada = new Date().toISOString();
  escribir(datos);
  return r;
}
export const cancelarReserva = (codigo) => cambiarEstado(codigo, "cancelada");
export function reservasDelDia(fecha) {
  return leer().reservas.filter((r) => r.fecha === fecha).sort((a, b) => a.hora.localeCompare(b.hora));
}

// ---------- Gestión ----------
const slug = (t) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "item";
export function guardarServicio({ id, nombre, precio, duracion }) {
  const datos = leer();
  const s = id && datos.servicios.find((x) => x.id === id);
  if (s) Object.assign(s, { nombre: nombre.trim(), precio: Number(precio), duracion: Number(duracion) });
  else {
    let nid = slug(nombre), n = 2;
    while (datos.servicios.some((x) => x.id === nid)) nid = slug(nombre) + "-" + n++;
    datos.servicios.push({ id: nid, nombre: nombre.trim(), precio: Number(precio), duracion: Number(duracion) });
  }
  escribir(datos);
}
export function guardarBarbero({ id, nombre, especialidad }) {
  const datos = leer();
  const b = id && datos.barberos.find((x) => x.id === id);
  if (b) Object.assign(b, { nombre: nombre.trim(), especialidad: especialidad.trim() });
  else {
    let nid = slug(nombre), n = 2;
    while (datos.barberos.some((x) => x.id === nid)) nid = slug(nombre) + "-" + n++;
    datos.barberos.push({ id: nid, nombre: nombre.trim(), especialidad: especialidad.trim() });
  }
  escribir(datos);
}

// ---------- Reportes ----------
export function reporte(desde, hasta) {
  const datos = leer();
  const rs = datos.reservas.filter((r) => r.fecha >= desde && r.fecha <= hasta);
  const validas = rs.filter((r) => r.estado !== "cancelada" && r.estado !== "no_asistio");
  const porDia = [];
  for (let f = desde; f <= hasta; f = sumarDias(f, 1)) {
    if (abiertoEl(f)) porDia.push([fechaLarga(f).split(" ")[0], rs.filter((r) => r.fecha === f && r.estado !== "cancelada").length]);
  }
  const porServicio = datos.servicios.map((s) => [s.nombre, rs.filter((r) => r.servicioId === s.id && r.estado !== "cancelada").length])
    .sort((a, b) => b[1] - a[1]);
  return {
    total: rs.length,
    ingreso: validas.reduce((a, r) => a + r.precio, 0),
    canceladas: rs.filter((r) => r.estado === "cancelada").length,
    noAsistio: rs.filter((r) => r.estado === "no_asistio").length,
    porDia, porServicio,
  };
}

// ---------- Cuentas (demostración) ----------
// La contraseña nunca se guarda en texto: se guarda su resumen SHA-256.
// No es un inicio de sesión seguro (todo vive en el navegador); solo demuestra el flujo.
export async function resumen(texto) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export async function ingresar(correo, clave) {
  const c = leer().cuentas.find((x) => x.correo === correo.trim().toLowerCase());
  if (!c || c.hash !== (await resumen(clave))) return null;
  sessionStorage.setItem(SESION, JSON.stringify({ correo: c.correo, nombre: c.nombre }));
  return c;
}
export async function registrar({ negocio, nombre, correo, clave }) {
  const datos = leer();
  const mail = correo.trim().toLowerCase();
  if (datos.cuentas.some((x) => x.correo === mail)) { const e = new Error("existe"); e.codigo = "existe"; throw e; }
  const c = { correo: mail, nombre: nombre.trim(), negocio: negocio.trim(), hash: await resumen(clave) };
  datos.cuentas.push(c);
  escribir(datos);
  sessionStorage.setItem(SESION, JSON.stringify({ correo: c.correo, nombre: c.nombre }));
  return c;
}
export const sesion = () => { try { return JSON.parse(sessionStorage.getItem(SESION)); } catch (e) { return null; } };
export const salir = () => sessionStorage.removeItem(SESION);

// ---------- Borrador de la reserva en curso ----------
// Vive en sessionStorage: se borra al cerrar la pestaña y nunca viaja en la URL.
export const borrador = () => { try { return JSON.parse(sessionStorage.getItem(BORRADOR)) || {}; } catch (e) { return {}; } };
export const guardarBorrador = (cambios) => sessionStorage.setItem(BORRADOR, JSON.stringify({ ...borrador(), ...cambios }));
export const limpiarBorrador = () => sessionStorage.removeItem(BORRADOR);
