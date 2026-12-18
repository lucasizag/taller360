# Taller360 — sistema para talleres de autos y motos

Sistema web privado para talleres mecánicos (autos y motos). Funciona en el celular y en la compu.
Hosting en Netlify (plan gratis) y datos guardados como texto en Netlify Blobs. No usa Supabase ni otros servicios.

## Qué hace

- **Tablero del taller:** cada vehículo en su columna (Presupuesto, Aprobado, En reparación, Esperando repuesto, Listo para retirar), con días en el taller, fecha de entrega y total.
- **Ingreso del vehículo:** km, combustible, checklist de cómo entró (rayones, golpes, auxilio, documentación, llaves…) y la falla que cuenta el cliente. Sirve para evitar discusiones del tipo "eso ya estaba".
- **Presupuesto y orden de trabajo:** repuestos y mano de obra por separado, descuento, garantía y diagnóstico. Es el mismo documento: cuando se aprueba, el presupuesto pasa a ser la orden.
- **WhatsApp con un toque:** "te mando el presupuesto", "tu auto está listo (saldo $X)", aviso de cambio de estado y recordatorio de turno. El PDF se arma en el momento y no se guarda.
- **Cobros:** seña, pagos parciales y saldo de cada orden. El inicio muestra el total por cobrar y el historial se puede filtrar por "Con saldo".
- **Turnos:** agenda por día, recordatorio por WhatsApp y botón "Recibir" que crea el ingreso con los datos del turno.
- **Recordatorios:** service, VTV, distribución, frenos, cadena de moto, etc., cada uno con sus días. Cuando vencen aparecen en Alertas.
- **Clientes con varios vehículos** (autos y motos) e historial por patente.
- **Administrador general:** crea talleres, los suspende o reactiva, les cambia la clave y **carga datos de ejemplo** para hacer demos (botón "Demo", o la casilla al crear el taller).

## Subirlo a Netlify

Es un proyecto aparte del de lubricentros: necesita **un repositorio nuevo y un sitio nuevo** en Netlify.

1. Creá un repositorio nuevo en GitHub (por ejemplo `taller360`).
2. En VS Code, abrí esta carpeta y en la terminal corré:
   ```
   git init
   git add .
   git commit -m "Taller360"
   git branch -M main
   git remote add origin https://github.com/TU-USUARIO/taller360.git
   git push -u origin main
   ```
3. En Netlify: **Add new project → Import an existing project → GitHub →** elegí el repositorio → **Deploy**.
4. Al entrar por primera vez, creá el usuario administrador.

## Para hacer demos

1. Como administrador: **Nuevo taller →** nombre "Taller Demo", usuario `demo` → marcá **Cargar datos de ejemplo**.
2. Entrá con ese usuario desde el celular: vas a ver vehículos en el tablero, turnos de hoy, saldos y recordatorios vencidos.
3. Después de mostrarlo, desde el admin tocá **Demo** para dejarlo como nuevo.
