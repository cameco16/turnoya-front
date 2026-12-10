# TurnoYa: MVP de reservas para barberías de barrio

Proyecto académico del curso Análisis y Diseño de Sistemas (Corporación Universitaria Iberoamericana). TurnoYa permite que un cliente reserve un turno con su barbero desde el celular, sin crear cuenta, y que la barbería vea y gestione su agenda.

**Sitio publicado:** https://cameco16.github.io/turnoya-front/

## Qué funciona

**Cliente**
- Reservar un turno: elegir servicio, barbero (o cualquiera disponible), día y hora libre, y escribir nombre y celular.
- Ver las horas ocupadas según las reservas reales y la duración de cada servicio. El sistema vuelve a comprobar el horario al confirmar para evitar dos reservas en la misma hora.
- Recibir un código de 6 caracteres, copiarlo, consultar la reserva y cancelarla.

**Barbería** (cuenta de demostración: `dueno@donfade.com` / `turnoya2026`)
- Iniciar sesión o registrar una barbería.
- Ver la agenda de cualquier día y marcar cada turno como atendido o no asistido.
- Agregar y editar servicios (el cliente ve el cambio de inmediato) y barberos.
- Ver reportes de los últimos 7 días calculados con las reservas guardadas.

## Cómo guarda los datos

El MVP no tiene servidor: guarda servicios, barberos, reservas y cuentas en `localStorage` del navegador (`js/datos.js`). La reserva en curso vive en `sessionStorage` y los datos personales nunca viajan en la URL. Las contraseñas se guardan como resumen SHA-256, pero el inicio de sesión es solo demostrativo: todo vive en el navegador de quien lo usa.

Toda la app accede a los datos por las funciones de `js/datos.js`, así que reemplazar `localStorage` por una API con base de datos no obliga a cambiar las pantallas.

## Estructura

```
index.html, servicios.html … cancelada.html   Flujo del cliente
admin/                                         Panel de la barbería
css/styles.css                                 Guía de estilos en código
js/datos.js                                    Datos y reglas de negocio
js/app.js                                      Controladores de cada pantalla
pruebas/e2e.mjs                                Pruebas de punta a punta
pruebas/capturas.mjs                           Capturas y video para la documentación
```

## Probarlo en local

Hace falta un servidor estático porque la app usa módulos de JavaScript:

```
python -m http.server 8000
```

Y abrir http://localhost:8000.

## Pruebas automáticas

Necesitan Node.js y Microsoft Edge (o Chrome con `NAVEGADOR=chrome`):

```
npm install
npm test
```

Recorren la reserva, la doble reserva, las validaciones, la consulta y cancelación, el panel, la gestión, el registro, los reportes, el diseño a 360, 768 y 1366 px y una auditoría WCAG 2.2 AA con axe-core.
