// Pruebas de punta a punta del MVP de TurnoYa.
// Uso: npm install && npm test   (usa Microsoft Edge o Chrome instalado)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TIPOS = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".png": "image/png" };
const servidor = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p.endsWith("/")) p += "index.html";
  const f = path.join(RAIZ, p);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { res.writeHead(404); return res.end("no"); }
  res.writeHead(200, { "Content-Type": TIPOS[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
}).listen(0);
const BASE = `http://localhost:${servidor.address().port}/`;

const canal = process.env.NAVEGADOR || "msedge";
const nav = await chromium.launch({ channel: canal, headless: true });
const resultados = [];
async function prueba(nombre, fn) {
  const ctx = await nav.newContext({ viewport: { width: 360, height: 740 }, permissions: ["clipboard-read", "clipboard-write"], reducedMotion: "reduce" });
  const page = await ctx.newPage();
  const errores = [];
  page.on("pageerror", (e) => errores.push(String(e)));
  try {
    await fn(page, ctx);
    if (errores.length) throw new Error("Error de JavaScript: " + errores[0]);
    resultados.push(["OK", nombre]);
  } catch (e) {
    resultados.push(["FALLA", nombre, e.message.split("\n")[0]]);
  }
  await ctx.close();
}
// Hace clic en la tarjeta como una persona: Playwright la desplaza a la vista si algo la tapa
const elegir = (page, sel) => page.locator(`label:has(${sel})`).first().click();
const esperar = (cond, msg) => { if (!cond) throw new Error(msg); };

// Reserva completa por la interfaz; devuelve el código
async function reservar(page, { servicio = "barba", barbero = "jhon", nombre = "Andrés Prueba", celular = "3001234567" } = {}) {
  await page.goto(BASE + "index.html");
  await page.click("text=Reservar turno");
  await elegir(page, `input[value="${servicio}"]`);
  await page.click("button:has-text('Continuar')");
  await elegir(page, `input[value="${barbero}"]`);
  await page.click("button:has-text('Continuar')");
  const hora = await page.locator("input[name=hora]:not([disabled])").first().getAttribute("value");
  const fecha = await page.locator("input[name=dia]:checked").getAttribute("value");
  await elegir(page, `input[name=hora][value="${hora}"]`);
  await page.click("button:has-text('Continuar')");
  await page.fill("#nombre", nombre);
  await page.fill("#celular", celular);
  await page.click("button:has-text('Continuar')");
  await page.waitForURL(/resumen\.html/);
  const resumen = await page.locator("[data-resumen]").innerText();
  await page.click("text=Confirmar reserva");
  await page.waitForURL(/confirmacion\.html/);
  const codigo = (await page.locator("[data-codigo]").innerText()).trim();
  return { codigo, hora, fecha, resumen };
}

await prueba("HU-01 a HU-07: reservar un turno y recibir un código", async (page) => {
  const { codigo, resumen } = await reservar(page);
  esperar(/^[A-Z0-9]{6}$/.test(codigo), "código inválido: " + codigo);
  esperar(resumen.includes("Barba") && resumen.includes("Jhon Mena"), "el resumen no refleja lo elegido");
  const guardada = await page.evaluate((c) => JSON.parse(localStorage.getItem("turnoya:v1")).reservas.some((r) => r.codigo === c), codigo);
  esperar(guardada, "la reserva no quedó guardada");
  esperar(!(await page.url()).includes("3001234567"), "datos personales en la URL");
});

await prueba("RF-04: la hora reservada aparece ocupada para el siguiente cliente", async (page) => {
  const { hora, fecha } = await reservar(page, { servicio: "corte", barbero: "camilo" });
  await page.goto(BASE + "servicios.html");
  await elegir(page, 'input[value="corte"]'); await page.click("button:has-text('Continuar')");
  await elegir(page, 'input[value="camilo"]'); await page.click("button:has-text('Continuar')");
  await elegir(page, `input[name=dia][value="${fecha}"]`);
  esperar(await page.locator(`input[name=hora][value="${hora}"]`).isDisabled(), "la hora sigue libre");
});

await prueba("Evita la doble reserva si el horario se ocupa mientras el cliente escribe", async (page) => {
  await page.goto(BASE + "servicios.html");
  await elegir(page, 'input[value="corte"]'); await page.click("button:has-text('Continuar')");
  await elegir(page, 'input[value="sebas"]'); await page.click("button:has-text('Continuar')");
  const hora = await page.locator("input[name=hora]:not([disabled])").first().getAttribute("value");
  const fecha = await page.locator("input[name=dia]:checked").getAttribute("value");
  await elegir(page, `input[name=hora][value="${hora}"]`); await page.click("button:has-text('Continuar')");
  await page.fill("#nombre", "Cliente Dos"); await page.fill("#celular", "3109876543"); await page.click("button:has-text('Continuar')");
  // Otra persona toma la misma hora antes de confirmar
  await page.evaluate(([f, h]) => import("./js/datos.js").then((D) => D.crearReserva({ servicioId: "corte", barberoId: "sebas", fecha: f, hora: h, cliente: "Otra persona", celular: "3000000000" })), [fecha, hora]);
  await page.click("text=Confirmar reserva");
  esperar((await page.locator("[data-mensaje]").innerText()).includes("se acaba de ocupar"), "no avisó que el horario se ocupó");
});

await prueba("RF-05: no deja avanzar con un celular inválido", async (page) => {
  await page.goto(BASE + "servicios.html");
  await elegir(page, 'input[value="cejas"]'); await page.click("button:has-text('Continuar')");
  await elegir(page, 'input[value="cualquiera"]'); await page.click("button:has-text('Continuar')");
  await elegir(page, "input[name=hora]:not([disabled])"); await page.click("button:has-text('Continuar')");
  await page.fill("#nombre", "An"); await page.fill("#celular", "123"); await page.click("button:has-text('Continuar')");
  esperar(page.url().includes("datos.html"), "avanzó con datos inválidos");
  esperar(await page.locator("#celular-error").isVisible(), "no mostró el error del celular");
});

await prueba("RF-08 y RF-09: consultar y cancelar con el código", async (page) => {
  const { codigo } = await reservar(page);
  await page.click("text=Copiar código");
  esperar((await page.evaluate(() => navigator.clipboard.readText())) === codigo, "no copió el código");
  await page.click(".enlace-barra");
  await page.fill("#codigo", codigo.toLowerCase());
  await page.click("button:has-text('Buscar')");
  await page.waitForURL(/detalle\.html/);
  await page.click("button:has-text('Cancelar reserva')");
  await page.click("text=Sí, cancelar");
  await page.waitForURL(/cancelada\.html/);
  const estado = await page.evaluate((c) => JSON.parse(localStorage.getItem("turnoya:v1")).reservas.find((r) => r.codigo === c).estado, codigo);
  esperar(estado === "cancelada", "no quedó cancelada");
});

await prueba("RF-08: código inexistente muestra un mensaje", async (page) => {
  await page.goto(BASE + "mis-reservas.html");
  await page.fill("#codigo", "ZZZZZZ"); await page.click("button:has-text('Buscar')");
  esperar((await page.locator("[data-mensaje]").innerText()).includes("No encontramos"), "sin mensaje de error");
});

await prueba("Panel: protege el acceso, rechaza contraseña errada y muestra la reserva nueva", async (page) => {
  const { codigo } = await reservar(page, { servicio: "combo", barbero: "camilo", nombre: "Cliente Panel" });
  const fecha = await page.evaluate((c) => JSON.parse(localStorage.getItem("turnoya:v1")).reservas.find((r) => r.codigo === c).fecha, codigo);
  await page.goto(BASE + "admin/panel.html");
  await page.waitForURL(/login\.html/);
  await page.fill("#correo", "dueno@donfade.com"); await page.fill("#clave", "equivocada"); await page.click("button:has-text('Ingresar')");
  esperar((await page.locator("[data-mensaje]").innerText()).includes("incorrectos"), "aceptó una contraseña errada");
  await page.fill("#clave", "turnoya2026"); await page.click("button:has-text('Ingresar')");
  await page.waitForURL(/panel\.html/);
  await page.fill("#fecha", fecha); await page.dispatchEvent("#fecha", "change");
  const fila = page.locator("tr", { hasText: "Cliente Panel" });
  esperar(await fila.count() === 1, "la reserva no aparece en el panel");
  await fila.locator("button", { hasText: "Atendido" }).click();
  esperar((await page.locator("tr", { hasText: "Cliente Panel" }).innerText()).includes("Atendido"), "no cambió el estado");
  await page.click("[data-deshacer]");
  esperar((await page.locator("tr", { hasText: "Cliente Panel" }).innerText()).includes("Pendiente"), "no deshizo el cambio");
  esperar((await page.locator("tr", { hasText: "Cliente Panel" }).innerText()).includes(codigo), "la agenda no muestra el código");
});

await prueba("Gestión: el precio editado se ve en el catálogo del cliente", async (page) => {
  await page.goto(BASE + "admin/login.html");
  await page.fill("#correo", "dueno@donfade.com"); await page.fill("#clave", "turnoya2026"); await page.click("button:has-text('Ingresar')");
  await page.waitForURL(/panel\.html/);
  await page.goto(BASE + "admin/gestion.html");
  await page.locator("tr", { hasText: "Barba" }).first().locator("button").click();
  await page.fill("#s-precio", "13000"); await page.click("button:has-text('Guardar servicio')");
  await page.goto(BASE + "servicios.html");
  esperar((await page.locator(".opcion", { hasText: "Barba" }).first().innerText()).includes("$13.000"), "el cliente no ve el precio nuevo");
});

await prueba("Registro de una barbería nueva", async (page) => {
  await page.goto(BASE + "admin/registro.html");
  await page.fill("#negocio", "Barbería Prueba"); await page.fill("#dueno", "Persona Prueba");
  await page.fill("#correo-r", "prueba@ejemplo.com"); await page.fill("#clave-r", "clave12345");
  await page.click("button:has-text('Crear cuenta')");
  await page.waitForURL(/panel\.html/);
  esperar((await page.locator("[data-saludo]").innerText()).includes("Persona"), "sin sesión tras registrarse");
});

await prueba("Reportes: se calculan con los datos guardados", async (page) => {
  await page.goto(BASE + "admin/login.html");
  await page.fill("#correo", "dueno@donfade.com"); await page.fill("#clave", "turnoya2026"); await page.click("button:has-text('Ingresar')");
  await page.waitForURL(/panel\.html/);
  await page.goto(BASE + "admin/reportes.html");
  const total = Number(await page.locator(".kpi__valor").first().innerText());
  esperar(total > 0, "reporte vacío");
  esperar(await page.locator("[data-por-dia] .barra-dato").count() >= 5, "faltan días en el gráfico");
});

await prueba("RNF-04: sin desplazamiento horizontal a 360, 768 y 1366 px", async (page) => {
  await page.goto(BASE + "admin/login.html");
  await page.fill("#correo", "dueno@donfade.com"); await page.fill("#clave", "turnoya2026"); await page.click("button:has-text('Ingresar')");
  await page.waitForURL(/panel\.html/);
  const paginas = ["index", "servicios", "mis-reservas", "admin/panel", "admin/gestion", "admin/gestion-barberos", "admin/reportes"];
  for (const ancho of [360, 768, 1366]) {
    await page.setViewportSize({ width: ancho, height: 800 });
    for (const p of paginas) {
      await page.goto(BASE + p + ".html");
      const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      esperar(sobra <= 0, `${p} se desborda ${sobra}px a ${ancho}px`);
    }
  }
});

await prueba("RNF-05: auditoría de accesibilidad WCAG 2.2 AA con axe-core", async (page) => {
  const axe = fs.readFileSync(path.join(RAIZ, "node_modules/axe-core/axe.min.js"), "utf8");
  const paginas = ["index", "servicios", "barberos", "agenda", "datos", "mis-reservas", "admin/login", "admin/registro", "admin/panel", "admin/gestion", "admin/gestion-barberos", "admin/reportes"];
  // Para ver Barberos, Agenda y Datos hace falta un borrador; para el panel, una sesión
  await page.goto(BASE + "admin/login.html");
  await page.fill("#correo", "dueno@donfade.com"); await page.fill("#clave", "turnoya2026"); await page.click("button:has-text('Ingresar')");
  await page.waitForURL(/panel\.html/);
  const fallas = [];
  for (const ancho of [360, 1366]) {
    await page.setViewportSize({ width: ancho, height: 800 });
    for (const p of paginas) {
      await page.evaluate(() => sessionStorage.setItem("turnoya:borrador", JSON.stringify({ servicioId: "corte", barberoId: "camilo", fecha: null, hora: "18:30", cliente: "Ana" })));
      await page.goto(BASE + p + ".html");
      await page.addScriptTag({ content: axe });
      const v = await page.evaluate(async () => (await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] })).violations.map((x) => x.id));
      if (v.length) fallas.push(`${p}@${ancho}: ${v.join(", ")}`);
    }
  }
  esperar(!fallas.length, fallas.join(" | "));
});

await nav.close();
servidor.close();
for (const r of resultados) console.log(r[0].padEnd(6), r[1], r[2] ? "→ " + r[2] : "");
const fallas = resultados.filter((r) => r[0] !== "OK").length;
console.log(`\n${resultados.length - fallas} de ${resultados.length} pruebas pasaron.`);
process.exit(fallas ? 1 : 0);
