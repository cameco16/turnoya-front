// Toma capturas y graba recorridos del MVP para la documentación y el video.
// Uso: node pruebas/capturas.mjs <carpeta-de-salida>
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.resolve(process.argv[2] || "capturas");
fs.mkdirSync(OUT, { recursive: true });
const TIPOS = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript" };
const srv = http.createServer((q, s) => {
  let p = decodeURIComponent(new URL(q.url, "http://x").pathname);
  if (p.endsWith("/")) p += "index.html";
  const f = path.join(RAIZ, p);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { "Content-Type": TIPOS[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(s);
}).listen(0);
const BASE = `http://localhost:${srv.address().port}/`;
const nav = await chromium.launch({ channel: "msedge" });
const pausa = (p, ms = 900) => p.waitForTimeout(ms);
const elegir = (p, sel) => p.locator(`label:has(${sel})`).first().click();

async function foto(p, nombre) {
  const alto = await p.evaluate(() => document.documentElement.scrollHeight);
  const vp = p.viewportSize();
  await p.setViewportSize({ width: vp.width, height: Math.max(vp.height, alto) });
  await p.screenshot({ path: path.join(OUT, nombre + ".png") });
  await p.setViewportSize(vp);
}

// 1. Cliente en celular (con video)
{
  const ctx = await nav.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, reducedMotion: "reduce",
    permissions: ["clipboard-read", "clipboard-write"], recordVideo: { dir: OUT, size: { width: 390, height: 780 } } });
  const p = await ctx.newPage();
  await p.goto(BASE + "index.html"); await pausa(p, 1500); await foto(p, "c01_inicio");
  await p.click("text=Reservar turno"); await pausa(p);
  await elegir(p, 'input[value="combo"]'); await pausa(p); await foto(p, "c02_servicios");
  await p.click("button:has-text('Continuar')"); await pausa(p);
  await elegir(p, 'input[value="camilo"]'); await pausa(p); await foto(p, "c03_barberos");
  await p.click("button:has-text('Continuar')"); await pausa(p);
  // Elige el día siguiente al propuesto que tenga horas libres
  const dias = p.locator("label.dia");
  const libres = p.locator("label.hora:has(input:not([disabled]))");
  const ini = await dias.evaluateAll((ls) => ls.findIndex((l) => l.querySelector("input").checked));
  for (let i = ini + 1; i < (await dias.count()); i++) { await dias.nth(i).click(); if (await libres.count() > 2) break; }
  await pausa(p);
  await libres.nth(Math.min(2, (await libres.count()) - 1)).click(); await pausa(p); await foto(p, "c04_agenda");
  await p.click("button:has-text('Continuar')"); await pausa(p);
  await p.fill("#nombre", "An"); await p.fill("#celular", "300"); await p.click("button:has-text('Continuar')"); await p.locator("#celular").blur(); await pausa(p, 1200); await foto(p, "c05_datos_error");
  await p.fill("#nombre", "Andrés Gómez"); await pausa(p, 400); await p.fill("#celular", "3001234567"); await pausa(p, 400);
  await p.click("button:has-text('Continuar')"); await pausa(p, 1300); await foto(p, "c06_resumen");
  await p.click("text=Confirmar reserva"); await pausa(p, 1000);
  await p.click("text=Copiar código"); await pausa(p, 1300); await foto(p, "c07_confirmacion");
  const codigo = (await p.locator("[data-codigo]").innerText()).trim();
  await p.click(".enlace-barra"); await pausa(p);
  await p.fill("#codigo", "ZZZZZZ"); await p.click("button:has-text('Buscar')"); await pausa(p, 1200); await foto(p, "c08_codigo_no_encontrado");
  await p.fill("#codigo", codigo); await p.click("button:has-text('Buscar')"); await pausa(p, 1200); await foto(p, "c09_detalle");
  await p.click("button:has-text('Cancelar reserva')"); await pausa(p, 1200);
  await p.screenshot({ path: path.join(OUT, "c10_dialogo_cancelar.png") });
  await p.click("text=Sí, cancelar"); await pausa(p, 1500); await foto(p, "c11_cancelada");
  const video = p.video();
  await ctx.close();
  fs.renameSync(await video.path(), path.join(OUT, "video_cliente_celular.webm"));
  fs.writeFileSync(path.join(OUT, "codigo_de_prueba.txt"), codigo);
}

// 2. Barbería en computador (con video)
{
  const ctx = await nav.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: "reduce", recordVideo: { dir: OUT, size: { width: 1366, height: 768 } } });
  const p = await ctx.newPage();
  await p.goto(BASE + "admin/panel.html"); await pausa(p, 1500); await foto(p, "b01_login");
  await p.fill("#correo", "dueno@donfade.com"); await pausa(p, 400); await p.fill("#clave", "turnoya2026"); await pausa(p, 400);
  await p.click("button:has-text('Ingresar')"); await pausa(p, 1800); await foto(p, "b02_panel");
  const pendiente = p.locator("button:has-text('Atendido')").first();
  if (await pendiente.count()) { await pendiente.click(); await pausa(p, 1500); await foto(p, "b03_panel_estado"); }
  await p.click("nav >> text=Gestión"); await pausa(p, 1200);
  await p.locator("tr", { hasText: "Barba" }).first().locator("button").click(); await pausa(p, 800);
  await p.fill("#s-precio", "13000"); await pausa(p, 600); await p.click("button:has-text('Guardar servicio')"); await pausa(p, 1500); await foto(p, "b04_gestion");
  await p.click("text=Barberos"); await pausa(p, 1500); await foto(p, "b05_barberos");
  await p.click("nav >> text=Reportes"); await pausa(p, 2000); await foto(p, "b06_reportes");
  await p.goto(BASE + "servicios.html"); await pausa(p, 1800); await foto(p, "b07_precio_visto_por_cliente");
  const video = p.video();
  await ctx.close();
  fs.renameSync(await video.path(), path.join(OUT, "video_barberia_computador.webm"));
}
await nav.close();
srv.close();
console.log("listo:", fs.readdirSync(OUT).length, "archivos en", OUT);
