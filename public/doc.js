// Presupuesto / Orden de trabajo: render + PDF (se arma en el navegador, no se guarda)
window.OT = (() => {
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (n) => {
    const v = Number(n || 0);
    const dec = Number.isInteger(v) ? 0 : 2;
    return "$ " + v.toLocaleString("es-AR", { minimumFractionDigits: dec, maximumFractionDigits: dec });
  };
  const kmf = (n) => (n ? Number(n).toLocaleString("es-AR") + " km" : "—");
  const fdate = (iso) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "");
  const addDays = (iso, d) => {
    const x = new Date(iso.slice(0, 10) + "T12:00:00");
    x.setDate(x.getDate() + Number(d || 0));
    return x.toISOString().slice(0, 10);
  };
  const CHECK = { rayones: "Rayones", golpes: "Golpes / abolladuras", auxilio: "Rueda de auxilio", gato: "Gato / llave", documentacion: "Documentación", llaves: "Llaves", objetos: "Objetos de valor" };

  function itemsTable(title, items) {
    if (!items.length) return "";
    const sub = items.reduce((a, i) => a + i.cant * i.precio, 0);
    return `<table class="ot-table">
      <thead><tr><th style="width:46px">CANT.</th><th style="width:90px">CÓDIGO</th><th>${title}</th><th class="r" style="width:96px">P. UNIT.</th><th class="r" style="width:100px">TOTAL</th></tr></thead>
      <tbody>${items.map((i) => `<tr><td>${esc(i.cant)}</td><td class="ot-mono ot-muted">${esc(i.codigo)}</td><td>${esc(i.desc)}</td><td class="r ot-mono">${money(i.precio)}</td><td class="r ot-mono"><b>${money(i.cant * i.precio)}</b></td></tr>`).join("")}
      <tr class="ot-subrow"><td colspan="4" class="r">Subtotal ${title.toLowerCase()}</td><td class="r ot-mono"><b>${money(sub)}</b></td></tr></tbody>
    </table>`;
  }

  function render({ taller = {}, cliente = {}, vehiculo = {}, order = {} }) {
    const color = /^#[0-9a-f]{6}$/i.test(taller.color || "") ? taller.color : "#2563eb";
    const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    const soft = `rgb(${rgb.map((v) => Math.round(v * 0.1 + 255 * 0.9)).join(",")})`;
    const esPres = order.estado === "Presupuesto";
    const dirs = String(taller.direcciones || "").split(/\n|;/).map((x) => x.trim()).filter(Boolean);
    const items = order.items || [];
    const rep = items.filter((i) => i.tipo !== "mo");
    const mo = items.filter((i) => i.tipo === "mo");
    const nro = String(order.numero || 0).padStart(5, "0");
    const checks = Object.entries(order.checklist || {}).filter(([, v]) => v).map(([k]) => CHECK[k]).filter(Boolean);
    const base = order.fechaEntrega || order.fechaIngreso;
    const garantiaHasta = !esPres && order.garantiaDias ? fdate(addDays(base, order.garantiaDias)) : "";
    const recs = (order.recordatorios || []).map((r) => `${esc(r.tipo)} (${fdate(addDays(base, r.dias))})`);
    return `
<div class="ot" style="--ot:${color};--ot-soft:${soft}">
  <div class="ot-bar"></div>
  <div class="ot-head">
    <div class="ot-brand">
      ${taller.logo ? `<img class="ot-logo" src="${esc(taller.logo)}" alt="">` : `<div class="ot-logo ot-logo-ph">${esc((taller.nombre || "T").slice(0, 2).toUpperCase())}</div>`}
      <div>
        <div class="ot-name">${esc(taller.nombre)}</div>
        ${taller.subtitulo ? `<div class="ot-sub">${esc(taller.subtitulo)}</div>` : ""}
        ${dirs.map((d) => `<div class="ot-small">${esc(d)}</div>`).join("")}
        ${taller.telefono || taller.email ? `<div class="ot-small">${esc([taller.telefono, taller.email].filter(Boolean).join(" • "))}</div>` : ""}
        ${taller.leyenda ? `<div class="ot-small ot-it">${esc(taller.leyenda)}</div>` : ""}
      </div>
    </div>
    <div class="ot-box">
      <div class="ot-nro">${esPres ? "PRESUPUESTO" : "ORDEN DE TRABAJO"}</div>
      <div class="ot-nro-big">N° ${nro}</div>
      <div class="ot-small">Ingreso: <b>${fdate(order.fechaIngreso)}</b></div>
      ${order.fechaEntrega ? `<div class="ot-small">Entrega: <b>${fdate(order.fechaEntrega)}</b></div>` : order.fechaEntregaEst ? `<div class="ot-small">Entrega estimada: <b>${fdate(order.fechaEntregaEst)}</b></div>` : ""}
      <div class="ot-pill">${esc(order.estado).toUpperCase()}</div>
    </div>
  </div>

  <div class="ot-grid">
    <div>
      <div class="ot-label">CLIENTE</div>
      <div class="ot-val">${esc([cliente.nombre, cliente.apellido].filter(Boolean).join(" "))}</div>
      ${cliente.telefono ? `<div class="ot-small">Tel / WhatsApp: ${esc(cliente.telefono)}</div>` : ""}
      ${cliente.dni ? `<div class="ot-small">DNI/CUIT: ${esc(cliente.dni)}</div>` : ""}
    </div>
    <div>
      <div class="ot-label">${vehiculo.tipo === "moto" ? "MOTO" : "VEHÍCULO"}</div>
      <div class="ot-val">${esc(vehiculo.modelo || "—")}${vehiculo.anio ? ` (${esc(vehiculo.anio)})` : ""}</div>
      <div class="ot-row">
        ${vehiculo.patente ? `<span class="ot-plate">${esc(vehiculo.patente)}</span>` : ""}
        <span class="ot-mono">KM: ${kmf(order.km)}</span>
        ${order.combustible ? `<span class="ot-mono">Comb.: ${esc(order.combustible)}</span>` : ""}
      </div>
    </div>
  </div>

  ${order.falla || order.diagnostico || checks.length || order.recepcionObs ? `
  <div class="ot-info">
    ${order.falla ? `<div><div class="ot-label">MOTIVO / FALLA INFORMADA</div><div class="ot-txt">${esc(order.falla)}</div></div>` : ""}
    ${order.diagnostico ? `<div><div class="ot-label">DIAGNÓSTICO</div><div class="ot-txt">${esc(order.diagnostico)}</div></div>` : ""}
    ${checks.length || order.recepcionObs ? `<div class="ot-wide"><div class="ot-label">ESTADO AL INGRESO</div><div class="ot-txt">${checks.map((c) => `✓ ${esc(c)}`).join("&nbsp;&nbsp; ")}${order.recepcionObs ? `${checks.length ? "<br>" : ""}${esc(order.recepcionObs)}` : ""}</div></div>` : ""}
  </div>` : ""}

  ${itemsTable("REPUESTOS E INSUMOS", rep)}
  ${itemsTable("MANO DE OBRA", mo)}
  ${!items.length ? `<div class="ot-small" style="padding:14px 0">Sin ítems cargados.</div>` : ""}

  <div class="ot-totals">
    <div class="ot-terms">
      ${esPres && taller.validezPresupuesto ? `<div>Presupuesto válido por ${esc(taller.validezPresupuesto)} días.</div>` : ""}
      ${garantiaHasta ? `<div><b>Garantía:</b> ${esc(order.garantiaDias)} días (hasta el ${garantiaHasta}).</div>` : ""}
      ${recs.length ? `<div><b>Próximos services:</b> ${recs.join(" • ")}</div>` : ""}
      ${order.mecanico ? `<div><b>Mecánico:</b> ${esc(order.mecanico)}</div>` : ""}
    </div>
    <div class="ot-sum">
      ${order.descuento ? `<div><span>Subtotal</span><b>${money(order.subtotal)}</b></div><div><span>Descuento</span><b>- ${money(order.descuento)}</b></div>` : ""}
      <div class="ot-total"><span>TOTAL</span><b>${money(order.total)}</b></div>
      ${!esPres && order.pagado ? `<div><span>Pagado</span><b>${money(order.pagado)}</b></div><div class="ot-saldo"><span>SALDO</span><b>${money(order.saldo)}</b></div>` : ""}
    </div>
  </div>
  ${order.observaciones ? `<div class="ot-obs"><div class="ot-label">OBSERVACIONES</div><div class="ot-txt">${esc(order.observaciones).replace(/\n/g, "<br>")}</div></div>` : ""}

  <div class="ot-signs">
    <div><div class="ot-line"></div><b>${esPres ? "FIRMA DEL TALLER" : "FIRMA RESPONSABLE"}</b></div>
    <div><div class="ot-line"></div><b>${esPres ? "CONFORME / APROBACIÓN DEL CLIENTE" : "CONFORME DEL CLIENTE / RETIRO"}</b></div>
  </div>
  <div class="ot-foot">${esc(taller.nombre)} • Documento no válido como factura</div>
</div>`;
  }

  async function toPdfBlob(el) {
    // Se clona en un contenedor fijo del ancho de la hoja para que no salga cortado
    const holder = document.createElement("div");
    holder.style.cssText = "position:fixed;left:0;top:0;width:748px;z-index:-1;pointer-events:none;background:#fff";
    const clone = el.cloneNode(true);
    clone.style.cssText += ";zoom:1;margin:0;width:748px;max-width:none";
    holder.appendChild(clone);
    document.body.appendChild(holder);
    const opt = {
      margin: [6, 6, 6, 6],
      image: { type: "jpeg", quality: 0.95 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff", scrollX: 0, scrollY: 0 },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
      pagebreak: { mode: ["css", "legacy"], avoid: ["tr", ".ot-totals", ".ot-signs", ".ot-info"] },
    };
    try {
      return await html2pdf().set(opt).from(clone).outputPdf("blob");
    } finally {
      holder.remove();
    }
  }

  function fileName(order, vehiculo = {}) {
    const tipo = order.estado === "Presupuesto" ? "Presupuesto" : "Orden";
    const pat = String(vehiculo.patente || "").normalize("NFD").replace(/[^A-Za-z0-9]/g, "");
    return `${tipo}-${String(order.numero || 0).padStart(5, "0")}${pat ? "-" + pat : ""}.pdf`;
  }

  return { render, toPdfBlob, fileName, esc, money, fdate, addDays, kmf };
})();
