/* Taller360 — sistema para talleres de autos y motos (una sola página, sin frameworks) */
(() => {
  const { esc, money, fdate, addDays, kmf } = OT;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const root = $("#root");
  const today = () => {
    const d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  };
  const daysBetween = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5);
  const parseMoney = (v) => {
    let t = String(v ?? "").replace(/[^\d.,-]/g, "");
    if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
    else if (/\.\d{3}$/.test(t)) t = t.replace(/\./g, "");
    const n = Number(t);
    return Number.isFinite(n) ? n : 0;
  };
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  const S = { token: localStorage.getItem("t3_token"), user: null, data: null, view: "inicio", q: "", tab: "board", filtro: "todas" };

  // ---------- API ----------
  async function api(path, opts = {}) {
    const res = await fetch("/api/" + path, {
      method: opts.method || "GET",
      headers: { "content-type": "application/json", ...(S.token ? { authorization: "Bearer " + S.token } : {}) },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    let data = {};
    try { data = await res.json(); } catch {}
    if (res.status === 401 && S.token && path !== "login") { logout(); throw new Error(data.error || "Sesión vencida"); }
    if (!res.ok) throw new Error(data.error || "Error " + res.status);
    return data;
  }

  function toast(msg) {
    const t = document.createElement("div");
    t.className = "toast";
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2600);
  }
  async function busy(btn, fn) {
    const txt = btn?.innerHTML;
    if (btn) { btn.disabled = true; btn.innerHTML = "Procesando…"; }
    try { return await fn(); }
    catch (e) { toast("⚠️ " + e.message); }
    finally { if (btn) { btn.disabled = false; btn.innerHTML = txt; } }
  }

  // ---------- Iconos ----------
  const I = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>',
    wa: '<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.39-1.47-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35M12.05 21.5h-.01a9.4 9.4 0 0 1-4.8-1.32l-.34-.2-3.56.93.95-3.47-.22-.36a9.4 9.4 0 0 1-1.44-5.02c0-5.2 4.23-9.43 9.44-9.43 2.52 0 4.89.98 6.67 2.77a9.37 9.37 0 0 1 2.76 6.67c0 5.2-4.24 9.43-9.45 9.43m8.03-17.46A11.27 11.27 0 0 0 12.05.72C5.8.72.7 5.8.7 12.07c0 2 .52 3.95 1.52 5.67L.6 23.62l6.02-1.58a11.33 11.33 0 0 0 5.42 1.38h.01c6.25 0 11.34-5.09 11.35-11.35 0-3.03-1.18-5.88-3.32-8.03"/></svg>',
    plus: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    shop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l1.5-5h15L21 9M3 9h18v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM9 21v-6h6v6"/></svg>',
    board: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="5" height="18" rx="1.5"/><rect x="10" y="3" width="5" height="12" rx="1.5"/><rect x="17" y="3" width="4" height="8" rx="1.5"/></svg>',
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
  };

  function waNumber(tel) {
    let d = String(tel || "").replace(/\D/g, "");
    const pre = String(S.data?.config?.prefijoWhatsapp || "549").replace(/\D/g, "");
    if (!d) return "";
    d = d.replace(/^00/, "");
    if (pre && d.startsWith(pre)) return d;
    if (pre === "549" && d.startsWith("54")) return "549" + d.slice(2).replace(/^9/, "");
    d = d.replace(/^0/, "");
    return pre + d;
  }
  const waMode = () => (isMobile ? "app" : localStorage.getItem("t3_wa"));
  const waLabel = () => ({ web: "WhatsApp Web", app: "WhatsApp Escritorio" }[waMode()] || "Elegir WhatsApp");
  function chooseWhatsApp(then) {
    modal({
      title: "¿Qué WhatsApp usás en esta computadora?",
      body: `<p class="hint" style="margin-top:0">El sistema va a abrir siempre el que elijas. Lo podés cambiar después desde el menú.</p>
        <div class="row">
          <button class="btn" data-m="web" style="padding:18px;flex-direction:column;gap:4px">🌐 <b>WhatsApp Web</b><span class="muted">En el navegador</span></button>
          <button class="btn" data-m="app" style="padding:18px;flex-direction:column;gap:4px">💻 <b>WhatsApp Escritorio</b><span class="muted">La aplicación instalada</span></button>
        </div>`,
      onMount: (el, close) => $$("[data-m]", el).forEach((b) => (b.onclick = () => {
        localStorage.setItem("t3_wa", b.dataset.m);
        close();
        const lbl = $("#wamode"); if (lbl) lbl.textContent = waLabel();
        then && then();
      })),
    });
  }
  function openWhatsApp(tel, text) {
    const n = waNumber(tel);
    if (!n) { toast("⚠️ El cliente no tiene teléfono cargado"); return false; }
    if (!waMode()) { chooseWhatsApp(() => openWhatsApp(tel, text)); return true; }
    const t = encodeURIComponent(text);
    if (isMobile) window.open(`https://wa.me/${n}?text=${t}`, "_blank");
    else if (waMode() === "app") location.href = `whatsapp://send?phone=${n}&text=${t}`;
    else window.open(`https://web.whatsapp.com/send?phone=${n}&text=${t}`, "whatsapp_web");
    return true;
  }

  // ---------- Modales ----------
  function modal({ title, body, foot = "", wide = false, onMount }) {
    const bg = document.createElement("div");
    bg.className = "modal-bg";
    bg.innerHTML = `<div class="modal ${wide ? "wide" : ""}"><div class="modal-h"><h3>${title}</h3><button class="btn ghost sm" data-close>✕</button></div><div class="modal-b">${body}</div>${foot ? `<div class="modal-f">${foot}</div>` : ""}</div>`;
    const close = () => bg.remove();
    // Se cierra sólo con un clic completo en el fondo oscuro (no al usar la barra de desplazamiento ni al soltar un arrastre)
    let downOnBg = false;
    const onBg = (e) => e.target === bg && e.clientX < bg.clientWidth - (bg.offsetWidth - bg.clientWidth > 0 ? 0 : 18); // la barra (también la "flotante") no cuenta como fondo
    bg.addEventListener("mousedown", (e) => { downOnBg = onBg(e); });
    bg.addEventListener("mouseup", (e) => { if (downOnBg && onBg(e)) close(); downOnBg = false; });
    bg.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) close(); });
    document.body.appendChild(bg);
    onMount && onMount(bg, close);
    return { el: bg, close };
  }
  function confirmBox(text, okLabel = "Eliminar") {
    return new Promise((res) => {
      modal({
        title: "Confirmar",
        body: `<p style="margin:0">${text}</p>`,
        foot: `<button class="btn" data-close>Cancelar</button><button class="btn pri" id="ok">${okLabel}</button>`,
        onMount: (el, close) => { $("#ok", el).onclick = () => { close(); res(true); }; },
      });
    });
  }

  // ---------- Auth ----------
  function logout() {
    localStorage.removeItem("t3_token");
    S.token = null; S.user = null; S.data = null;
    $$(".modal-bg").forEach((m) => m.remove());
    renderLogin();
  }

  function authShell(inner) {
    root.innerHTML = `
    <div class="auth">
      <div class="auth-art">
        <div class="logo-mark"><b>T3</b> Taller360</div>
        <div style="position:relative;z-index:1">
          <h1>Tu taller ordenado. Tus clientes, avisados.</h1>
          <p>Presupuestos, órdenes de trabajo, estado de cada vehículo, cobros, turnos y recordatorios. Todo desde el celular o la compu.</p>
          <div class="auth-feats">
            <div><i>🧰</i> Tablero con cada vehículo y su estado</div>
            <div><i>📄</i> Presupuesto y orden en PDF con tu logo</div>
            <div><i>💬</i> "Tu auto está listo" por WhatsApp con un toque</div>
          </div>
        </div>
        <div style="color:#64748b;font-size:13px;position:relative;z-index:1">© ${new Date().getFullYear()} Taller360</div>
      </div>
      <div class="auth-form"><div class="auth-card">${inner}</div></div>
    </div>`;
  }

  function renderLogin() {
    authShell(`
      <h2>Ingresar</h2><p class="lead">Accedé con el usuario de tu taller.</p>
      <div id="m"></div>
      <form id="f">
        <label class="f"><span>Usuario</span><input class="in" name="username" autocomplete="username" autocapitalize="none" required></label>
        <label class="f"><span>Contraseña</span><input class="in" type="password" name="password" autocomplete="current-password" required></label>
        <button class="btn pri block" style="padding:13px">Ingresar</button>
      </form>`);
    $("#f").onsubmit = async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target));
      const btn = $("button", e.target);
      btn.disabled = true; btn.textContent = "Ingresando…";
      try {
        const r = await api("login", { method: "POST", body: fd });
        S.token = r.token; S.user = r.user; localStorage.setItem("t3_token", r.token);
        await boot();
      } catch (er) {
        $("#m").innerHTML = `<div class="msg err">${esc(er.message)}</div>`;
        btn.disabled = false; btn.textContent = "Ingresar";
      }
    };
  }

  function renderSetup() {
    authShell(`
      <h2>Primer inicio</h2><p class="lead">Creá la cuenta de <b>administrador</b>. Con ella vas a dar de alta a cada taller.</p>
      <div id="m"></div>
      <form id="f">
        <label class="f"><span>Usuario administrador</span><input class="in" name="username" autocapitalize="none" required placeholder="ej: admin"></label>
        <label class="f"><span>Contraseña (mín. 6)</span><input class="in" type="password" name="password" required minlength="6"></label>
        <button class="btn pri block" style="padding:13px">Crear administrador</button>
      </form>`);
    $("#f").onsubmit = async (e) => {
      e.preventDefault();
      try {
        const r = await api("setup", { method: "POST", body: Object.fromEntries(new FormData(e.target)) });
        S.token = r.token; S.user = r.user; localStorage.setItem("t3_token", r.token);
        await boot();
      } catch (er) { $("#m").innerHTML = `<div class="msg err">${esc(er.message)}</div>`; }
    };
  }

  // ---------- Modelo del taller ----------
  const ESTADOS = ["Presupuesto", "Aprobado", "En reparación", "Esperando repuesto", "Listo para retirar", "Entregado", "Rechazado"];
  const ACTIVOS = ESTADOS.slice(0, 5);
  const COLOR = { "Presupuesto": "#9333ea", "Aprobado": "#0284c7", "En reparación": "#d97706", "Esperando repuesto": "#ea580c", "Listo para retirar": "#16a34a" };
  const slug = (e) => "e-" + e.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, "-");
  const estBadge = (e) => `<span class="est ${slug(e)}">${esc(e)}</span>`;
  const fullName = (c) => [c.nombre, c.apellido].filter(Boolean).join(" ");
  const initials = (c) => (((c.nombre || "")[0] || "") + ((c.apellido || "")[0] || "")).toUpperCase() || "?";
  const clientById = (id) => S.data.clients.find((c) => c.id === id) || { vehiculos: [] };
  const vehOf = (o) => { const c = clientById(o.clienteId); return { c, v: (c.vehiculos || []).find((x) => x.id === o.vehiculoId) || {} }; };
  const vIcon = (v) => (v.tipo === "moto" ? "🏍️" : "🚗");
  const plate = (v) => `<span class="plate">${esc(v.patente || "S/P")}</span>`;
  const byDate = (a, b) => (b.fechaIngreso + b.createdAt).localeCompare(a.fechaIngreso + a.createdAt);
  const ordersOfClient = (id) => S.data.orders.filter((o) => o.clienteId === id).sort(byDate);
  const daysIn = (o) => daysBetween(o.fechaIngreso, today());
  const sumItems = (items) => items.reduce((a, i) => a + (parseMoney(i.cant) || 0) * parseMoney(i.precio), 0);

  function fillTpl(tpl, c, v = {}, extra = {}) {
    const vars = {
      nombre: c.nombre || "", apellido: c.apellido || "", vehiculo: v.modelo || (v.tipo === "moto" ? "moto" : "vehículo"),
      patente: v.patente || "", taller: S.data.config.nombre || "", ...extra,
    };
    return String(tpl || "").replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)).replace(/\(\)/g, "").replace(/ {2,}/g, " ");
  }

  // Recordatorios: por vehículo y tipo vale el más reciente
  function reminders() {
    const latest = new Map();
    for (const o of S.data.orders) {
      if (o.estado === "Presupuesto" || o.estado === "Rechazado") continue;
      const base = o.fechaEntrega || o.fechaIngreso;
      for (const r of o.recordatorios || []) {
        const key = o.vehiculoId + "|" + r.tipo.trim().toLowerCase();
        const prev = latest.get(key);
        if (!prev || base > prev.base) latest.set(key, { o, r, base });
      }
    }
    return [...latest.values()].map((x) => {
      const due = addDays(x.base, x.r.dias);
      const left = daysBetween(today(), due);
      const kind = x.r.avisadoAt ? "avisado" : left <= 0 ? "late" : left <= 15 ? "soon" : "ok";
      return { ...x, due, left, kind, ...vehOf(x.o) };
    }).filter((x) => x.c.id);
  }

  async function saveOrder(body) {
    const r = await api("orders", { method: "POST", body });
    const i = S.data.orders.findIndex((x) => x.id === r.id);
    if (i >= 0) S.data.orders[i] = r; else S.data.orders.push(r);
    return r;
  }
  async function saveClient(body) {
    const r = await api("clients", { method: "POST", body });
    const i = S.data.clients.findIndex((x) => x.id === r.id);
    if (i >= 0) S.data.clients[i] = r; else S.data.clients.push(r);
    return r;
  }

  // ---------- Shell ----------
  function shell() {
    const isAdmin = S.user.role === "admin";
    const c = S.data?.config || {};
    const nAlert = isAdmin ? 0 : reminders().filter((x) => x.kind === "late").length;
    const nListo = isAdmin ? 0 : S.data.orders.filter((o) => o.estado === "Listo para retirar").length;
    const nav = isAdmin
      ? [["talleres", I.shop, "Talleres"], ["cuenta", I.gear, "Mi cuenta"]]
      : [["inicio", I.home, "Inicio"], ["taller", I.board, "Taller"], ["turnos", I.cal, "Turnos"], ["clientes", I.users, "Clientes"], ["alertas", I.bell, "Alertas"], ["config", I.gear, "Ajustes"]];
    const cnt = { alertas: nAlert, taller: nListo };
    root.innerHTML = `
      <div class="app">
        <aside class="side">
          <div class="logo-mark">${c.logo ? `<img src="${esc(c.logo)}" alt="">` : "<b>T3</b>"}<span>${esc(isAdmin ? "Administración" : c.nombre)}</span></div>
          ${nav.map(([k, ic, t]) => `<button class="nav ${S.view === k ? "on" : ""}" data-nav="${k}">${ic}<span>${t}</span>${cnt[k] ? `<span class="cnt" ${k === "taller" ? 'style="background:#16a34a"' : ""}>${cnt[k]}</span>` : ""}</button>`).join("")}
          <div class="bottom">
            <div class="who lbl">Conectado como <b>${esc(S.user.username)}</b></div>
            ${isAdmin || isMobile ? "" : `<button class="nav" data-wamode title="Cambiar qué WhatsApp se abre">${I.wa}<span id="wamode">${waLabel()}</span></button>`}
            <button class="nav" data-logout>${I.out}<span>Salir</span></button>
          </div>
        </aside>
        <main id="main"></main>
      </div>`;
    $$("[data-nav]").forEach((b) => (b.onclick = () => go(b.dataset.nav)));
    $("[data-logout]").onclick = logout;
    if ($("[data-wamode]")) $("[data-wamode]").onclick = () => chooseWhatsApp();
  }
  function go(view) { S.view = view; S.q = ""; render(); }
  function render() {
    shell();
    const v = { inicio: vInicio, taller: vTaller, turnos: vTurnos, clientes: vClientes, alertas: vAlertas, config: vConfig, talleres: vTalleres, cuenta: vCuenta }[S.view];
    (v || vInicio)($("#main"));
  }
  async function reload() { S.data = await api("data"); }

  // ---------- Inicio ----------
  function vInicio(m) {
    const os = S.data.orders;
    const activos = os.filter((o) => ACTIVOS.includes(o.estado) && o.estado !== "Presupuesto");
    const listos = os.filter((o) => o.estado === "Listo para retirar");
    const pres = os.filter((o) => o.estado === "Presupuesto");
    const conSaldo = os.filter((o) => o.saldo > 0 && !["Presupuesto", "Rechazado"].includes(o.estado));
    const aCobrar = conSaldo.reduce((a, o) => a + o.saldo, 0);
    const turnosHoy = S.data.turnos.filter((t) => t.fecha === today() && t.estado === "pendiente").sort((a, b) => a.hora.localeCompare(b.hora));
    const recs = reminders().filter((x) => x.kind === "late").sort((a, b) => a.left - b.left);
    m.innerHTML = `
      <div class="top"><div><h1>Hola 👋</h1><div class="sub">${(() => { const t = new Date().toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" }); return t[0].toUpperCase() + t.slice(1); })()}</div></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="nt">${I.plus} Turno</button><button class="btn pri" id="no">${I.plus} Ingreso de vehículo</button></div></div>
      <div class="stats">
        <div class="card stat blu click" data-go="taller"><div class="ic">${I.board}</div><div class="k">En el taller</div><div class="v">${activos.length}</div></div>
        <div class="card stat grn click" data-go="taller"><div class="ic">✅</div><div class="k">Listos para retirar</div><div class="v">${listos.length}</div></div>
        <div class="card stat amb click" data-go="taller"><div class="ic">📝</div><div class="k">Presupuestos sin aprobar</div><div class="v">${pres.length}</div></div>
        <div class="card stat red click" id="cobrar"><div class="ic">💰</div><div class="k">Saldo por cobrar</div><div class="v vmoney">${money(aCobrar)}</div></div>
      </div>
      <div class="grid2">
        <div style="display:grid;gap:18px;align-content:start">
          <div>
            <div class="sect-title">✅ Listos para retirar</div>
            <div class="card">${listos.length ? listos.map((o) => { const { c, v } = vehOf(o); return `
              <div class="turno"><div class="hr" style="background:#dcfce7;color:#15803d">${vIcon(v)}</div>
                <div class="body click" data-o="${o.id}"><div class="name">${esc(v.modelo || "")} ${plate(v)}</div><div class="muted">${esc(fullName(c))}${o.saldo > 0 ? ` · <span class="saldo">Saldo ${money(o.saldo)}</span>` : " · Pagado"}</div></div>
                <div class="acts"><button class="btn sm wa" data-avisar="${o.id}">${I.wa} Avisar</button></div></div>`; }).join("") : `<div class="empty" style="padding:26px">Nada para retirar por ahora.</div>`}</div>
          </div>
          <div>
            <div class="sect-title">📅 Turnos de hoy</div>
            <div class="card">${turnosHoy.length ? turnosHoy.map(turnoRow).join("") : `<div class="empty" style="padding:26px">No hay turnos para hoy.</div>`}</div>
          </div>
        </div>
        <div>
          <div class="sect-title">🔔 Recordatorios para enviar ${recs.length > 4 ? `<button class="btn ghost sm" data-go="alertas" style="margin-left:auto">Ver todos →</button>` : ""}</div>
          <div class="alerts" id="al"></div>
        </div>
      </div>`;
    recList($("#al"), recs.slice(0, 4), `<div class="card empty">✅ No hay recordatorios vencidos.</div>`);
    bindTurnoRows(m);
    $("#nt").onclick = () => turnoForm();
    $("#no").onclick = () => orderForm();
    $("#cobrar").onclick = () => { S.view = "taller"; S.tab = "hist"; S.filtro = "saldo"; render(); };
    $$("[data-go]", m).forEach((b) => (b.onclick = () => { if (b.dataset.go === "taller") S.tab = "board"; go(b.dataset.go); }));
    $$("[data-o]", m).forEach((r) => (r.onclick = () => orderView(r.dataset.o)));
    $$("[data-avisar]", m).forEach((b) => (b.onclick = () => avisarEstado(S.data.orders.find((o) => o.id === b.dataset.avisar))));
  }

  // ---------- Taller: tablero + historial ----------
  function vTaller(m) {
    S.tab = S.tab === "hist" ? "hist" : "board";
    m.innerHTML = `
      <div class="top"><div><h1>Taller</h1><div class="sub">Todos los vehículos y su estado, de un vistazo.</div></div><button class="btn pri" id="no">${I.plus} Ingreso de vehículo</button></div>
      <div class="tabs" style="display:inline-flex;margin-bottom:16px"><button data-t="board" class="${S.tab === "board" ? "on" : ""}">Tablero</button><button data-t="hist" class="${S.tab === "hist" ? "on" : ""}">Historial de órdenes</button></div>
      <div id="tv"></div>`;
    $$("[data-t]", m).forEach((b) => (b.onclick = () => { S.tab = b.dataset.t; render(); }));
    $("#no").onclick = () => orderForm();
    S.tab === "board" ? board($("#tv")) : history($("#tv"));
  }
  function board(el) {
    el.innerHTML = `<div class="board">${ACTIVOS.map((e) => {
      const os = S.data.orders.filter((o) => o.estado === e).sort((a, b) => a.fechaIngreso.localeCompare(b.fechaIngreso));
      return `<div class="col"><div class="col-h"><span class="dot" style="background:${COLOR[e]}"></span>${e}<span class="n">${os.length}</span></div>
        ${os.map((o) => { const { c, v } = vehOf(o); const late = o.fechaEntregaEst && o.fechaEntregaEst < today() && e !== "Listo para retirar";
          return `<div class="vcard" data-o="${o.id}" style="border-left:4px solid ${COLOR[e]}">
            <div class="t"><span class="m">${vIcon(v)} ${esc(v.modelo || "Vehículo")}</span>${plate(v)}</div>
            <div class="muted">${esc(fullName(c))}</div>
            ${o.falla ? `<div class="muted" style="margin-top:4px;color:var(--ink-2)">${esc(o.falla.slice(0, 70))}</div>` : ""}
            <div class="s"><span>${daysIn(o) === 0 ? "Ingresó hoy" : `Hace ${daysIn(o)} d`}${o.fechaEntregaEst ? ` · <span class="${late ? "warn" : ""}">Entrega ${fdate(o.fechaEntregaEst).slice(0, 5)}</span>` : ""}</span><b style="color:var(--ink)">${money(o.total)}</b></div>
          </div>`; }).join("") || `<div class="empty-col">Vacío</div>`}
      </div>`;
    }).join("")}</div>`;
    $$("[data-o]", el).forEach((r) => (r.onclick = () => orderView(r.dataset.o)));
  }
  function history(el) {
    S.filtro ||= "todas";
    el.innerHTML = `<div class="card">
      <div class="toolbar"><div class="search">${I.search}<input class="in" id="q" placeholder="Buscar por patente, cliente, vehículo o N°…" value="${esc(S.q)}"></div>
        <div class="seg">${[["todas", "Todas"], ["saldo", "Con saldo"], ["entregado", "Entregadas"], ["presupuesto", "Presupuestos"]].map(([k, t]) => `<button data-f="${k}" class="${S.filtro === k ? "on" : ""}">${t}</button>`).join("")}</div></div>
      <div id="list"></div></div>`;
    const draw = () => {
      const q = S.q.toLowerCase().trim();
      const rows = S.data.orders.map((o) => ({ o, ...vehOf(o) }))
        .filter(({ o }) => S.filtro === "todas" || (S.filtro === "saldo" && o.saldo > 0 && !["Presupuesto", "Rechazado"].includes(o.estado)) || (S.filtro === "entregado" && o.estado === "Entregado") || (S.filtro === "presupuesto" && o.estado === "Presupuesto"))
        .filter(({ o, c, v }) => !q || [fullName(c), v.patente, v.modelo, o.numero, o.falla].join(" ").toLowerCase().includes(q))
        .sort((a, b) => byDate(a.o, b.o));
      $("#list", el).innerHTML = rows.length ? `<table class="t"><thead><tr><th>N°</th><th>Vehículo</th><th class="hide-m">Cliente</th><th class="hide-m">Ingreso</th><th class="hide-m">Estado</th><th style="text-align:right">Total</th></tr></thead><tbody>
        ${rows.map(({ o, c, v }) => `<tr class="click" data-o="${o.id}"><td class="mono">${String(o.numero).padStart(5, "0")}</td>
          <td><div class="name">${vIcon(v)} ${esc(v.modelo || "")}</div>${plate(v)}<div class="show-m" style="margin-top:5px">${estBadge(o.estado)}</div></td><td class="hide-m">${esc(fullName(c))}</td><td class="hide-m">${fdate(o.fechaIngreso)}</td>
          <td class="hide-m">${estBadge(o.estado)}</td><td style="text-align:right;white-space:nowrap"><b>${money(o.total)}</b>${o.saldo > 0 && o.estado !== "Presupuesto" ? `<div class="saldo" style="font-size:12px">Debe ${money(o.saldo)}</div>` : ""}</td></tr>`).join("")}
        </tbody></table>` : `<div class="empty"><div class="big">🧾</div>Sin resultados</div>`;
      $$("[data-o]", el).forEach((r) => (r.onclick = () => orderView(r.dataset.o)));
    };
    $("#q", el).oninput = (e) => { S.q = e.target.value; draw(); };
    $$("[data-f]", el).forEach((b) => (b.onclick = () => { S.filtro = b.dataset.f; history(el); }));
    draw();
  }

  // ---------- Turnos ----------
  function turnoRow(t) {
    const c = t.clienteId ? clientById(t.clienteId) : null;
    return `<div class="turno"><div class="hr">${esc(t.hora || "--:--")}</div>
      <div class="body"><div class="name">${esc(t.nombre || (c ? fullName(c) : ""))} ${t.estado === "recibido" ? '<span class="badge b-grn">Recibido</span>' : t.estado === "cancelado" ? '<span class="badge b-gry">Cancelado</span>' : t.avisadoAt ? '<span class="badge b-gry">Recordado</span>' : ""}</div>
        <div class="muted">${esc([t.vehiculo, t.motivo].filter(Boolean).join(" · "))}</div></div>
      <div class="acts">${t.estado === "pendiente" ? `<button class="btn sm wa" data-tw="${t.id}" title="Recordar turno">${I.wa}</button><button class="btn sm" data-te="${t.id}">Editar</button><button class="btn sm pri" data-tr="${t.id}">Recibir</button>` : `<button class="btn sm" data-te="${t.id}">Ver</button>`}</div></div>`;
  }
  function bindTurnoRows(el) {
    const find = (id) => S.data.turnos.find((t) => t.id === id);
    $$("[data-te]", el).forEach((b) => (b.onclick = () => turnoForm(find(b.dataset.te))));
    $$("[data-tr]", el).forEach((b) => (b.onclick = () => recibirTurno(find(b.dataset.tr))));
    $$("[data-tw]", el).forEach((b) => (b.onclick = async () => {
      const t = find(b.dataset.tw);
      const c = t.clienteId ? clientById(t.clienteId) : { nombre: (t.nombre || "").split(" ")[0] };
      const msg = fillTpl(S.data.config.msgTurno, c, { modelo: t.vehiculo }, { fecha: fdate(t.fecha), hora: t.hora || "" });
      if (!openWhatsApp(t.telefono || c.telefono, msg)) return;
      const r = await api("turnos", { method: "POST", body: { ...t, avisado: true } });
      Object.assign(t, r); render();
    }));
  }
  function vTurnos(m) {
    const ts = S.data.turnos.filter((t) => t.fecha >= today()).sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
    const days = [...new Set(ts.map((t) => t.fecha))];
    const label = (d) => d === today() ? "Hoy" : d === addDays(today(), 1) ? "Mañana" : new Date(d + "T12:00:00").toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" });
    m.innerHTML = `
      <div class="top"><div><h1>Turnos</h1><div class="sub">Agenda de los próximos días. Recordale el turno al cliente con un toque.</div></div><button class="btn pri" id="nt">${I.plus} Nuevo turno</button></div>
      <div class="card">${days.length ? days.map((d) => `<div class="day-h">${label(d)} · ${fdate(d)}</div>${ts.filter((t) => t.fecha === d).map(turnoRow).join("")}`).join("") : `<div class="empty"><div class="big">📅</div>No hay turnos cargados.</div>`}</div>`;
    $("#nt").onclick = () => turnoForm();
    bindTurnoRows(m);
  }
  function turnoForm(t = {}) {
    const edit = !!t.id;
    const cs = [...S.data.clients].sort((a, b) => fullName(a).localeCompare(fullName(b)));
    modal({
      title: edit ? "Turno" : "Nuevo turno",
      body: `<form id="tf">
        <div class="row"><label class="f"><span>Fecha</span><input class="in" type="date" name="fecha" required value="${t.fecha || today()}"></label>
        <label class="f"><span>Hora</span><input class="in" type="time" name="hora" value="${esc(t.hora || "")}"></label></div>
        <label class="f"><span>Cliente registrado (opcional)</span><select class="in" name="clienteId"><option value="">— Cliente nuevo / no registrado —</option>${cs.map((c) => `<option value="${c.id}" ${c.id === t.clienteId ? "selected" : ""}>${esc(fullName(c))}</option>`).join("")}</select></label>
        <div class="row"><label class="f"><span>Nombre</span><input class="in" name="nombre" required value="${esc(t.nombre || "")}"></label>
        <label class="f"><span>Teléfono</span><input class="in" name="telefono" inputmode="tel" value="${esc(t.telefono || "")}"></label></div>
        <label class="f"><span>Vehículo</span><input class="in" name="vehiculo" list="vl" value="${esc(t.vehiculo || "")}" placeholder="Ej: Fiat Cronos"><datalist id="vl"></datalist></label>
        <label class="f"><span>Motivo</span><input class="in" name="motivo" value="${esc(t.motivo || "")}" placeholder="Service, ruido en el tren delantero…"></label>
      </form>`,
      foot: `${edit ? `<button class="btn danger" id="del">${t.estado === "pendiente" ? "Cancelar turno" : "Eliminar"}</button><span style="flex:1"></span>` : ""}<button class="btn" data-close>Cerrar</button><button class="btn pri" id="sv">Guardar</button>`,
      onMount: (el, close) => {
        const f = $("#tf", el);
        const fillFromClient = () => {
          const c = clientById(f.clienteId.value);
          $("#vl", el).innerHTML = (c.vehiculos || []).map((v) => `<option value="${esc(v.modelo)}">`).join("");
          if (!f.clienteId.value) return;
          f.nombre.value = fullName(c); f.telefono.value = c.telefono || "";
          if (!f.vehiculo.value && c.vehiculos[0]) f.vehiculo.value = c.vehiculos[0].modelo;
        };
        f.clienteId.onchange = fillFromClient;
        if (t.clienteId) $("#vl", el).innerHTML = (clientById(t.clienteId).vehiculos || []).map((v) => `<option value="${esc(v.modelo)}">`).join("");
        $("#sv", el).onclick = (e) => {
          if (!f.reportValidity()) return;
          busy(e.target, async () => {
            const body = { ...t, ...Object.fromEntries(new FormData(f)) };
            const c = clientById(body.clienteId);
            body.vehiculoId = (c.vehiculos || []).find((v) => v.modelo === body.vehiculo)?.id || "";
            const r = await api("turnos", { method: "POST", body });
            const i = S.data.turnos.findIndex((x) => x.id === r.id);
            if (i >= 0) S.data.turnos[i] = r; else S.data.turnos.push(r);
            close(); toast("Turno guardado ✓"); render();
          });
        };
        if ($("#del", el)) $("#del", el).onclick = () => busy(null, async () => {
          if (t.estado === "pendiente") {
            const r = await api("turnos", { method: "POST", body: { ...t, estado: "cancelado" } });
            Object.assign(t, r);
          } else {
            await api("turnos/" + t.id, { method: "DELETE" });
            S.data.turnos = S.data.turnos.filter((x) => x.id !== t.id);
          }
          close(); render();
        });
      },
    });
  }
  function recibirTurno(t) {
    const preset = { turnoId: t.id, falla: t.motivo };
    if (t.clienteId && clientById(t.clienteId).id) {
      const c = clientById(t.clienteId);
      return orderForm(null, { ...preset, clienteId: c.id, vehiculoId: t.vehiculoId || c.vehiculos[0]?.id });
    }
    const [nombre, ...ap] = (t.nombre || "").split(" ");
    clientForm({ nombre, apellido: ap.join(" "), telefono: t.telefono, vehiculos: [{ tipo: "auto", modelo: t.vehiculo }] }, (nc) =>
      orderForm(null, { ...preset, clienteId: nc.id, vehiculoId: nc.vehiculos[0]?.id }));
  }

  // ---------- Clientes ----------
  function vClientes(m) {
    m.innerHTML = `
      <div class="top"><div><h1>Clientes y vehículos</h1><div class="sub">${S.data.clients.length} clientes · ${S.data.clients.reduce((a, c) => a + c.vehiculos.length, 0)} vehículos</div></div><button class="btn pri" id="nc">${I.plus} Nuevo cliente</button></div>
      <div class="card"><div class="toolbar"><div class="search">${I.search}<input class="in" id="q" placeholder="Buscar por nombre, teléfono, patente o modelo…" value="${esc(S.q)}"></div></div><div id="list"></div></div>`;
    const draw = () => {
      const q = S.q.toLowerCase().trim();
      const rows = S.data.clients
        .filter((c) => !q || [fullName(c), c.telefono, c.email, c.dni, ...c.vehiculos.map((v) => v.patente + " " + v.modelo)].join(" ").toLowerCase().includes(q))
        .sort((a, b) => fullName(a).localeCompare(fullName(b)));
      $("#list").innerHTML = rows.length ? `<table class="t"><thead><tr><th>Cliente</th><th>Vehículos</th><th class="hide-m">Teléfono</th><th class="hide-m">Debe</th><th></th></tr></thead><tbody>
        ${rows.map((c) => { const debe = ordersOfClient(c.id).filter((o) => !["Presupuesto", "Rechazado"].includes(o.estado)).reduce((a, o) => a + o.saldo, 0);
          return `<tr class="click" data-c="${c.id}"><td><div class="name">${esc(fullName(c))}</div><div class="muted">${ordersOfClient(c.id).length} órdenes</div></td>
          <td>${c.vehiculos.map((v) => `<div style="margin:2px 0">${vIcon(v)} ${plate(v)} <span class="muted hide-m">${esc(v.modelo)}</span></div>`).join("") || '<span class="muted">—</span>'}</td>
          <td class="hide-m">${esc(c.telefono || "—")}</td><td class="hide-m">${debe ? `<span class="saldo">${money(debe)}</span>` : '<span class="muted">—</span>'}</td>
          <td><div class="acts"><button class="btn sm wa" data-wa="${c.id}">${I.wa}</button><button class="btn sm" data-new="${c.id}">+ Ingreso</button></div></td></tr>`; }).join("")}
        </tbody></table>` : `<div class="empty"><div class="big">👥</div>${q ? "Sin resultados" : "Cargá tu primer cliente"}</div>`;
      $$("[data-c]").forEach((r) => (r.onclick = (e) => { if (!e.target.closest("button")) clientView(r.dataset.c); }));
      $$("[data-wa]").forEach((b) => (b.onclick = () => { const c = clientById(b.dataset.wa); openWhatsApp(c.telefono, `¡Hola ${c.nombre}! Te escribimos desde ${S.data.config.nombre}. `); }));
      $$("[data-new]").forEach((b) => (b.onclick = () => orderForm(null, { clienteId: b.dataset.new })));
    };
    $("#q").oninput = (e) => { S.q = e.target.value; draw(); };
    $("#nc").onclick = () => clientForm();
    draw();
  }

  function clientForm(c = {}, after) {
    const edit = !!c.id;
    let vehs = (c.vehiculos || []).map((v) => ({ ...v }));
    if (!vehs.length) vehs.push({ tipo: "auto", modelo: "", anio: "", patente: "" });
    modal({
      title: edit ? "Editar cliente" : "Nuevo cliente",
      body: `<form id="cf">
        <div class="row"><label class="f"><span>Nombre *</span><input class="in" name="nombre" required value="${esc(c.nombre)}"></label>
        <label class="f"><span>Apellido</span><input class="in" name="apellido" value="${esc(c.apellido)}"></label></div>
        <div class="row"><label class="f"><span>Teléfono / WhatsApp</span><input class="in" name="telefono" inputmode="tel" placeholder="11 2345 6789" value="${esc(c.telefono)}"></label>
        <label class="f"><span>DNI / CUIT</span><input class="in" name="dni" value="${esc(c.dni)}"></label></div>
        <label class="f"><span>Email</span><input class="in" type="email" name="email" value="${esc(c.email)}"></label>
        <div class="sect-title" style="margin-top:6px">Vehículos</div>
        <div id="vs"></div>
        <button type="button" class="btn sm" id="addv">${I.plus} Agregar otro vehículo</button>
        <label class="f" style="margin-top:14px"><span>Notas</span><textarea class="in" name="notas" rows="2">${esc(c.notas)}</textarea></label>
      </form>`,
      foot: `<button class="btn" data-close>Cancelar</button><button class="btn pri" id="sv">Guardar</button>`,
      onMount: (el, close) => {
        const box = $("#vs", el);
        const sync = () => { vehs = $$(".vrow", box).map((r, i) => ({ ...vehs[i], tipo: r.dataset.tipo, modelo: $("[data-k=modelo]", r).value, anio: $("[data-k=anio]", r).value, patente: $("[data-k=patente]", r).value })); };
        const draw = () => {
          box.innerHTML = vehs.map((v, i) => `<div class="fs vrow" data-tipo="${v.tipo || "auto"}" style="padding:12px 12px 0;margin-bottom:10px">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><div class="seg"><button type="button" data-tp="auto" class="${v.tipo !== "moto" ? "on" : ""}">🚗 Auto</button><button type="button" data-tp="moto" class="${v.tipo === "moto" ? "on" : ""}">🏍️ Moto</button></div>
            ${vehs.length > 1 ? `<button type="button" class="btn ghost sm danger" data-rm="${i}">Quitar</button>` : ""}</div>
            <div class="row"><label class="f"><span>Marca y modelo</span><input class="in" data-k="modelo" value="${esc(v.modelo)}" placeholder="Ej: Toyota Hilux / Honda Wave"></label>
            <label class="f"><span>Año</span><input class="in" data-k="anio" inputmode="numeric" value="${esc(v.anio)}"></label>
            <label class="f"><span>Patente</span><input class="in mono" data-k="patente" style="text-transform:uppercase" value="${esc(v.patente)}"></label></div></div>`).join("");
          $$("[data-tp]", box).forEach((b) => (b.onclick = () => { sync(); const r = b.closest(".vrow"); vehs[$$(".vrow", box).indexOf(r)].tipo = b.dataset.tp; draw(); }));
          $$("[data-rm]", box).forEach((b) => (b.onclick = () => { sync(); vehs.splice(+b.dataset.rm, 1); draw(); }));
        };
        draw();
        $("#addv", el).onclick = () => { sync(); vehs.push({ tipo: "auto", modelo: "", anio: "", patente: "" }); draw(); };
        $("#sv", el).onclick = (e) => {
          const f = $("#cf", el);
          if (!f.reportValidity()) return;
          sync();
          busy(e.target, async () => {
            const r = await saveClient({ ...Object.fromEntries(new FormData(f)), id: c.id, vehiculos: vehs });
            close(); toast("Cliente guardado ✓");
            if (after) after(r); else render();
          });
        };
      },
    });
  }

  function clientView(id) {
    const c = clientById(id);
    const os = ordersOfClient(id);
    const debe = os.filter((o) => !["Presupuesto", "Rechazado"].includes(o.estado)).reduce((a, o) => a + o.saldo, 0);
    modal({
      title: esc(fullName(c)),
      wide: true,
      body: `
        <div class="kv" style="margin-bottom:18px">
          <div><span class="muted">Teléfono</span><b>${esc(c.telefono || "—")}</b></div>
          <div><span class="muted">Email</span><b>${esc(c.email || "—")}</b></div>
          <div><span class="muted">DNI / CUIT</span><b>${esc(c.dni || "—")}</b></div>
          <div><span class="muted">Saldo pendiente</span><b class="${debe ? "saldo" : ""}">${money(debe)}</b></div>
        </div>
        ${c.notas ? `<div class="hint" style="margin-bottom:16px">📝 ${esc(c.notas)}</div>` : ""}
        <div class="sect-title">Vehículos</div>
        <div class="vehs" style="margin-bottom:18px">${c.vehiculos.map((v) => `<div class="veh"><span class="ico">${vIcon(v)}</span><div style="flex:1"><b>${esc(v.modelo || "—")}</b> ${v.anio ? `<span class="muted">(${esc(v.anio)})</span>` : ""}<div style="margin-top:3px">${plate(v)}</div></div><button class="btn sm" data-nv="${v.id}">+ Ingreso</button></div>`).join("") || '<div class="muted">Sin vehículos</div>'}</div>
        <div class="sect-title">Historial (${os.length})</div>
        <div class="card">${os.length ? `<table class="t"><tbody>${os.map((o) => { const v = c.vehiculos.find((x) => x.id === o.vehiculoId) || {}; return `<tr class="click" data-o="${o.id}"><td><div class="mono">${String(o.numero).padStart(5, "0")}</div><div class="muted">${fdate(o.fechaIngreso)}</div></td><td class="hide-m">${plate(v)}</td><td class="muted hide-m">${esc((o.falla || o.items.map((i) => i.desc).join(", ")).slice(0, 50))}</td><td style="text-align:right">${estBadge(o.estado)}<div style="font-weight:700;white-space:nowrap;margin-top:4px">${money(o.total)}</div></td></tr>`; }).join("")}</tbody></table>` : `<div class="empty">Sin órdenes todavía</div>`}</div>`,
      foot: `<button class="btn danger" id="del">Eliminar</button><span style="flex:1"></span><button class="btn" id="ed">Editar</button><button class="btn wa" id="wa">${I.wa} WhatsApp</button>`,
      onMount: (el, close) => {
        $$("[data-o]", el).forEach((r) => (r.onclick = () => { close(); orderView(r.dataset.o); }));
        $$("[data-nv]", el).forEach((b) => (b.onclick = () => { close(); orderForm(null, { clienteId: id, vehiculoId: b.dataset.nv }); }));
        $("#ed", el).onclick = () => { close(); clientForm(c); };
        $("#wa", el).onclick = () => openWhatsApp(c.telefono, `¡Hola ${c.nombre}! Te escribimos desde ${S.data.config.nombre}. `);
        $("#del", el).onclick = async () => {
          if (!(await confirmBox(`¿Eliminar a <b>${esc(fullName(c))}</b> y sus ${os.length} órdenes? No se puede deshacer.`))) return;
          busy(null, async () => {
            await api("clients/" + id, { method: "DELETE" });
            S.data.clients = S.data.clients.filter((x) => x.id !== id);
            S.data.orders = S.data.orders.filter((x) => x.clienteId !== id);
            close(); toast("Cliente eliminado"); render();
          });
        };
      },
    });
  }

  // ---------- Alertas (recordatorios) ----------
  function recList(el, rows, emptyHtml) {
    if (!rows.length) { el.innerHTML = emptyHtml; return; }
    el.innerHTML = rows.map((x) => `
      <div class="card al ${x.kind}">
        <div class="av">${vIcon(x.v)}</div>
        <div class="body">
          <div class="name">${esc(x.r.tipo)} · ${esc(fullName(x.c))}</div>
          <div class="meta">${plate(x.v)}<span class="muted">${esc(x.v.modelo || "")}</span>${x.kind === "avisado" ? '<span class="badge b-gry">Avisado</span>' : x.left <= 0 ? `<span class="badge b-red">Vencido hace ${-x.left} d</span>` : `<span class="badge b-amb">Vence en ${x.left} d</span>`}</div>
          <div class="muted" style="margin-top:4px">Último: ${fdate(x.base)} (orden ${String(x.o.numero).padStart(5, "0")}) · Vence ${fdate(x.due)}</div>
        </div>
        <div class="acts">${x.kind === "avisado" ? `<button class="btn sm" data-undo="${x.o.id}|${x.r.id}">Desmarcar</button>` : `<button class="btn wa" data-wa="${x.o.id}|${x.r.id}">${I.wa} Avisar</button><button class="btn sm" data-done="${x.o.id}|${x.r.id}">✓ Avisado</button>`}</div>
      </div>`).join("");
    const mark = async (key, undo) => {
      const [oid, rid] = key.split("|");
      const o = await api(`orders/${oid}/rec/${rid}`, { method: "POST", body: { undo } });
      Object.assign(S.data.orders.find((x) => x.id === oid), o);
      toast(undo ? "Desmarcado" : "Marcado como avisado ✓"); render();
    };
    $$("[data-wa]", el).forEach((b) => (b.onclick = () => {
      const x = rows.find((y) => y.o.id + "|" + y.r.id === b.dataset.wa);
      if (openWhatsApp(x.c.telefono, fillTpl(S.data.config.msgRecordatorio, x.c, x.v, { tipo: x.r.tipo.toLowerCase() }))) mark(b.dataset.wa, false);
    }));
    $$("[data-done]", el).forEach((b) => (b.onclick = () => mark(b.dataset.done, false)));
    $$("[data-undo]", el).forEach((b) => (b.onclick = () => mark(b.dataset.undo, true)));
  }
  function vAlertas(m) {
    const all = reminders();
    const g = {
      avisar: all.filter((x) => x.kind === "late").sort((a, b) => a.left - b.left),
      proximos: all.filter((x) => x.kind === "soon").sort((a, b) => a.left - b.left),
      avisados: all.filter((x) => x.kind === "avisado").sort((a, b) => (b.r.avisadoAt || "").localeCompare(a.r.avisadoAt || "")),
    };
    if (!g[S.tab]) S.tab = "avisar";
    m.innerHTML = `
      <div class="top"><div><h1>Recordatorios</h1><div class="sub">Services, VTV, distribución, frenos… lo que cargaste en cada orden. Avisale al cliente y vuelve al taller.</div></div></div>
      <div class="tabs" style="margin-bottom:16px;display:inline-flex;flex-wrap:wrap">
        <button data-t="avisar" class="${S.tab === "avisar" ? "on" : ""}">Para avisar (${g.avisar.length})</button>
        <button data-t="proximos" class="${S.tab === "proximos" ? "on" : ""}">Próximos 15 días (${g.proximos.length})</button>
        <button data-t="avisados" class="${S.tab === "avisados" ? "on" : ""}">Avisados (${g.avisados.length})</button>
      </div><div class="alerts" id="al"></div>`;
    recList($("#al"), g[S.tab], `<div class="card empty">${{ avisar: "✅ No hay recordatorios vencidos.", proximos: "Nada vence en los próximos 15 días.", avisados: "Todavía no marcaste avisos." }[S.tab]}</div>`);
    $$("[data-t]", m).forEach((b) => (b.onclick = () => { S.tab = b.dataset.t; render(); }));
  }

  // ---------- Orden: formulario ----------
  const QUICK = {
    auto: [["rep", "Aceite de motor"], ["rep", "Filtro de aceite"], ["rep", "Filtro de aire"], ["rep", "Pastillas de freno"], ["rep", "Kit de distribución"], ["mo", "Mano de obra"], ["mo", "Diagnóstico con escáner"], ["mo", "Alineación y balanceo"]],
    moto: [["rep", "Aceite de motor"], ["rep", "Filtro de aceite"], ["rep", "Kit de transmisión"], ["rep", "Pastillas / zapatas de freno"], ["rep", "Bujía"], ["mo", "Mano de obra"], ["mo", "Service completo"], ["mo", "Regulación de carburador"]],
  };
  const RECS = {
    auto: [["Service / cambio de aceite", 180], ["VTV", 365], ["Distribución", 1460], ["Frenos", 365], ["Revisión general", 90]],
    moto: [["Service de moto", 60], ["Kit de transmisión", 180], ["Frenos", 180], ["VTV", 365]],
  };
  const COMB = ["Reserva", "1/4", "1/2", "3/4", "Lleno"];
  const CHECKS = [["rayones", "Rayones"], ["golpes", "Golpes / abolladuras"], ["auxilio", "Rueda de auxilio"], ["gato", "Gato / llave"], ["documentacion", "Documentación"], ["llaves", "Llaves"], ["objetos", "Objetos de valor"]];

  function orderForm(o = null, preset = {}) {
    const cfg = S.data.config;
    const edit = !!o;
    o = o ? JSON.parse(JSON.stringify(o)) : {
      clienteId: preset.clienteId || "", vehiculoId: preset.vehiculoId || "", estado: "Presupuesto", fechaIngreso: today(), fechaEntregaEst: "",
      km: "", combustible: "", checklist: {}, recepcionObs: "", falla: preset.falla || "", diagnostico: "", items: [], descuento: 0, pagos: [],
      garantiaDias: cfg.garantiaDefault, recordatorios: [], mecanico: "", observaciones: "", turnoId: preset.turnoId,
    };
    if (!o.items.length) o.items.push({ tipo: "rep", cant: 1, codigo: "", desc: "", precio: "" });
    const cs = () => [...S.data.clients].sort((a, b) => fullName(a).localeCompare(fullName(b)));
    modal({
      title: edit ? `Editar ${o.estado === "Presupuesto" ? "presupuesto" : "orden"} N° ${String(o.numero).padStart(5, "0")}` : "Ingreso de vehículo",
      wide: true,
      body: `<form id="of" autocomplete="off">
        <fieldset class="fs"><legend>🚗 Cliente y vehículo</legend>
          <div class="row">
            <label class="f"><span>Cliente *</span><select class="in" name="clienteId" required></select></label>
            <label class="f"><span>Vehículo *</span><select class="in" name="vehiculoId" required></select></label>
          </div>
          <div class="row">
            <label class="f"><span>Fecha de ingreso</span><input class="in" type="date" name="fechaIngreso" value="${o.fechaIngreso}"></label>
            <label class="f"><span>Entrega estimada</span><input class="in" type="date" name="fechaEntregaEst" value="${o.fechaEntregaEst || ""}"></label>
            <label class="f"><span>Kilometraje</span><input class="in mono" name="km" inputmode="numeric" value="${o.km || ""}"></label>
          </div>
        </fieldset>
        <fieldset class="fs"><legend>📋 Recepción</legend>
          <label class="f"><span>Motivo / falla que informa el cliente</span><textarea class="in" name="falla" rows="2" placeholder="Ej: hace ruido al frenar">${esc(o.falla)}</textarea></label>
          <div class="f" style="font-size:13px;font-weight:600;color:var(--ink-2);margin-bottom:6px">Combustible</div>
          <div class="seg" id="comb" style="margin-bottom:14px">${COMB.map((x) => `<button type="button" data-c="${x}" class="${o.combustible === x ? "on" : ""}">${x}</button>`).join("")}</div>
          <div class="f" style="font-size:13px;font-weight:600;color:var(--ink-2);margin-bottom:6px">Estado al ingreso</div>
          <div class="checks">${CHECKS.map(([k, t]) => `<label><input type="checkbox" data-ck="${k}" ${o.checklist?.[k] ? "checked" : ""}> ${t}</label>`).join("")}</div>
          <label class="f"><span>Observaciones de recepción</span><input class="in" name="recepcionObs" value="${esc(o.recepcionObs)}" placeholder="Ej: rayón en puerta trasera derecha"></label>
        </fieldset>
        <fieldset class="fs"><legend>🔧 Diagnóstico y trabajos</legend>
          <label class="f"><span>Diagnóstico</span><textarea class="in" name="diagnostico" rows="2">${esc(o.diagnostico)}</textarea></label>
          <div class="chips" id="quick"></div>
          <div style="overflow:auto"><table class="items"><thead><tr><th class="tp">Tipo</th><th style="width:60px">Cant.</th><th style="width:100px">Código</th><th>Descripción</th><th style="width:110px">P. unitario</th><th style="width:28px"></th></tr></thead><tbody id="it"></tbody></table></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn sm" data-add="rep">${I.plus} Repuesto</button><button type="button" class="btn sm" data-add="mo">${I.plus} Mano de obra</button></div>
          <div class="row" style="margin-top:14px;align-items:end">
            <label class="f"><span>Descuento ($)</span><input class="in mono" name="descuento" inputmode="decimal" value="${o.descuento || ""}"></label>
            <div class="f"><div class="sumline"><span>Total</span><span id="tot" class="mono">$ 0</span></div></div>
          </div>
          ${!edit ? `<div class="row"><label class="f"><span>Seña / pago a cuenta (opcional)</span><input class="in mono" name="sena" inputmode="decimal" placeholder="0"></label>
            <label class="f"><span>Medio</span><select class="in" name="senaMedio">${["Efectivo", "Transferencia", "Mercado Pago", "Débito", "Crédito"].map((x) => `<option>${x}</option>`).join("")}</select></label></div>` : ""}
        </fieldset>
        <fieldset class="fs"><legend>📌 Estado, garantía y recordatorios</legend>
          <div class="flow" id="est" style="margin-bottom:16px">${ESTADOS.map((e) => `<button type="button" data-e="${e}" class="${o.estado === e ? "on" : ""}">${e}</button>`).join("")}</div>
          <div class="row">
            <label class="f"><span>Garantía (días)</span><input class="in" type="number" min="0" name="garantiaDias" value="${o.garantiaDias ?? ""}"></label>
            <label class="f"><span>Mecánico responsable</span><input class="in" name="mecanico" value="${esc(o.mecanico)}"></label>
          </div>
          <div class="f" style="font-size:13px;font-weight:600;color:var(--ink-2);margin-bottom:6px">Avisarle al cliente más adelante</div>
          <div class="chips" id="rq"></div>
          <div id="recs"></div>
          <label class="f" style="margin-top:8px"><span>Observaciones (salen en el PDF)</span><textarea class="in" name="observaciones" rows="2">${esc(o.observaciones)}</textarea></label>
        </fieldset>
      </form>`,
      foot: `<button class="btn" data-close>Cancelar</button><button class="btn pri" id="sv">Guardar y ver</button>`,
      onMount: (el, close) => {
        const f = $("#of", el);
        const tb = $("#it", el);
        const tipoVeh = () => (clientById(f.clienteId.value).vehiculos || []).find((v) => v.id === f.vehiculoId.value)?.tipo || "auto";
        const fillClients = () => {
          f.clienteId.innerHTML = `<option value="">— Elegí un cliente —</option>${cs().map((c) => `<option value="${c.id}" ${c.id === o.clienteId ? "selected" : ""}>${esc(fullName(c))}${c.vehiculos[0] ? " · " + esc(c.vehiculos.map((v) => v.patente).filter(Boolean).join(", ")) : ""}</option>`).join("")}<option value="__new">＋ Cliente nuevo…</option>`;
        };
        const fillVehs = () => {
          const c = clientById(f.clienteId.value);
          const vs = c.vehiculos || [];
          if (!vs.some((v) => v.id === o.vehiculoId)) o.vehiculoId = vs[0]?.id || "";
          f.vehiculoId.innerHTML = (vs.length ? vs.map((v) => `<option value="${v.id}" ${v.id === o.vehiculoId ? "selected" : ""}>${v.tipo === "moto" ? "🏍️" : "🚗"} ${esc(v.modelo)} ${esc(v.patente)}</option>`).join("") : `<option value="">— Sin vehículos —</option>`) + (c.id ? `<option value="__new">＋ Agregar vehículo…</option>` : "");
          drawQuick();
        };
        const syncItems = () => {
          o.items = $$("tr", tb).map((tr) => ({ tipo: $("[data-k=tipo]", tr).value, cant: $("[data-k=cant]", tr).value, codigo: $("[data-k=codigo]", tr).value, desc: $("[data-k=desc]", tr).value, precio: $("[data-k=precio]", tr).value }));
          $("#tot", el).textContent = money(Math.max(0, sumItems(o.items) - parseMoney(f.descuento.value)));
        };
        const drawItems = () => {
          tb.innerHTML = o.items.map((i) => `<tr>
            <td class="tp" data-l="Tipo"><select class="in" data-k="tipo"><option value="rep" ${i.tipo !== "mo" ? "selected" : ""}>Repuesto</option><option value="mo" ${i.tipo === "mo" ? "selected" : ""}>M. de obra</option></select></td>
            <td class="ic" data-l="Cant."><input class="in" data-k="cant" inputmode="decimal" value="${esc(i.cant)}"></td>
            <td class="icod" data-l="Código"><input class="in mono" data-k="codigo" value="${esc(i.codigo)}" placeholder="Opcional"></td>
            <td class="idesc" data-l="Descripción"><input class="in" data-k="desc" value="${esc(i.desc)}" placeholder="Descripción"></td>
            <td class="ipre" data-l="Precio unitario"><input class="in mono" data-k="precio" inputmode="decimal" value="${esc(i.precio)}" placeholder="0"></td>
            <td class="ix"><button type="button" class="x" title="Quitar">×</button></td></tr>`).join("");
          $$(".x", tb).forEach((b, idx) => (b.onclick = () => { syncItems(); o.items.splice(idx, 1); drawItems(); }));
          syncItems();
        };
        const addItem = (tipo, desc = "") => {
          syncItems();
          const empty = o.items.findIndex((i) => !i.desc && !i.codigo && !parseMoney(i.precio));
          const it = { tipo, cant: 1, codigo: "", desc, precio: "" };
          if (empty >= 0) o.items[empty] = it; else o.items.push(it);
          drawItems();
          if (!desc) $$("[data-k=desc]", tb).pop().focus();
        };
        const drawQuick = () => {
          const tv = tipoVeh();
          $("#quick", el).innerHTML = QUICK[tv].map(([t, d], i) => `<button type="button" class="chip" data-qi="${i}">+ ${d}</button>`).join("");
          $$("[data-qi]", el).forEach((b) => (b.onclick = () => { const [t, d] = QUICK[tv][b.dataset.qi]; addItem(t, d); }));
          $("#rq", el).innerHTML = RECS[tv].map(([t, d], i) => `<button type="button" class="chip" data-ri="${i}">+ ${t}</button>`).join("");
          $$("[data-ri]", el).forEach((b) => (b.onclick = () => { syncRecs(); const [t, d] = RECS[tv][b.dataset.ri]; if (!o.recordatorios.some((r) => r.tipo === t)) o.recordatorios.push({ tipo: t, dias: d }); drawRecs(); }));
        };
        const syncRecs = () => { o.recordatorios = $$(".rec-row", el).map((r, i) => ({ ...o.recordatorios[i], tipo: $("[data-k=rt]", r).value, dias: $("[data-k=rd]", r).value })); };
        const drawRecs = () => {
          $("#recs", el).innerHTML = o.recordatorios.map((r) => `<div class="rec-row"><input class="in" data-k="rt" value="${esc(r.tipo)}" style="flex:2"><span class="muted">en</span><input class="in" data-k="rd" type="number" min="1" value="${esc(r.dias)}" style="width:90px"><span class="muted">días</span><button type="button" class="x" style="border:0;background:none;font-size:18px;color:var(--mut);cursor:pointer">×</button></div>`).join("") || `<div class="hint" style="margin-bottom:8px">Tocá una opción para que te avise en Alertas cuando le toque volver.</div>`;
          $$(".rec-row .x", el).forEach((b, i) => (b.onclick = () => { syncRecs(); o.recordatorios.splice(i, 1); drawRecs(); }));
        };
        fillClients(); fillVehs(); drawItems(); drawRecs();
        tb.addEventListener("input", syncItems);
        tb.addEventListener("change", syncItems);
        f.descuento.addEventListener("input", syncItems);
        $$("[data-add]", el).forEach((b) => (b.onclick = () => addItem(b.dataset.add)));
        $$("[data-c]", $("#comb", el)).forEach((b) => (b.onclick = () => { o.combustible = o.combustible === b.dataset.c ? "" : b.dataset.c; $$("[data-c]", el).forEach((x) => x.classList.toggle("on", x.dataset.c === o.combustible)); }));
        $$("[data-e]", el).forEach((b) => (b.onclick = () => { o.estado = b.dataset.e; $$("[data-e]", el).forEach((x) => x.classList.toggle("on", x.dataset.e === o.estado)); }));
        f.clienteId.onchange = () => {
          if (f.clienteId.value === "__new") {
            f.clienteId.value = o.clienteId || "";
            return clientForm({}, (nc) => { o.clienteId = nc.id; o.vehiculoId = nc.vehiculos[0]?.id || ""; fillClients(); fillVehs(); });
          }
          o.clienteId = f.clienteId.value; fillVehs();
        };
        f.vehiculoId.onchange = () => {
          if (f.vehiculoId.value === "__new") {
            const c = clientById(f.clienteId.value);
            f.vehiculoId.value = o.vehiculoId || "";
            return clientForm({ ...c, vehiculos: [...c.vehiculos, { tipo: "auto", modelo: "", anio: "", patente: "" }] }, (nc) => { o.vehiculoId = nc.vehiculos[nc.vehiculos.length - 1]?.id || ""; fillVehs(); });
          }
          o.vehiculoId = f.vehiculoId.value; drawQuick();
        };
        $("#sv", el).onclick = (e) => {
          if (!f.reportValidity()) return;
          syncItems(); syncRecs();
          const fd = Object.fromEntries(new FormData(f));
          const checklist = {};
          $$("[data-ck]", el).forEach((x) => (checklist[x.dataset.ck] = x.checked));
          const pagos = [...(o.pagos || [])];
          if (parseMoney(fd.sena) > 0) pagos.push({ fecha: today(), monto: parseMoney(fd.sena), medio: fd.senaMedio });
          const body = {
            ...o, ...fd, checklist, pagos,
            km: Number(String(fd.km).replace(/\D/g, "")) || 0,
            descuento: parseMoney(fd.descuento),
            items: o.items.map((i) => ({ ...i, cant: parseMoney(i.cant) || 1, precio: parseMoney(i.precio) })),
            recordatorios: o.recordatorios.map((r) => ({ ...r, dias: Number(r.dias) || 90 })),
          };
          delete body.sena; delete body.senaMedio;
          busy(e.target, async () => {
            const r = await saveOrder(body);
            if (o.turnoId) { const t = S.data.turnos.find((x) => x.id === o.turnoId); if (t) t.estado = "recibido"; }
            close(); toast("Guardado ✓"); render(); orderView(r.id);
          });
        };
      },
    });
  }

  // ---------- Orden: vista, estado, pagos, PDF y WhatsApp ----------
  function avisarEstado(o) {
    const { c, v } = vehOf(o);
    const cfg = S.data.config;
    let msg;
    if (o.estado === "Presupuesto") msg = fillTpl(cfg.msgPresupuesto, c, v, { total: money(o.total) });
    else if (o.estado === "Listo para retirar") msg = fillTpl(cfg.msgListo, c, v, { saldo: o.saldo > 0 ? `El saldo a abonar es ${money(o.saldo)}. ` : "", total: money(o.total) });
    else msg = fillTpl(cfg.msgEstado, c, v, { estado: o.estado.toLowerCase(), total: money(o.total) });
    openWhatsApp(c.telefono, msg);
  }
  function pagoForm(o) {
    modal({
      title: "Registrar pago",
      body: `<p class="hint" style="margin-top:0">Total ${money(o.total)} · Pagado ${money(o.pagado)} · <b class="saldo">Saldo ${money(o.saldo)}</b></p>
        <form id="pf"><div class="row"><label class="f"><span>Monto</span><input class="in mono" name="monto" inputmode="decimal" required value="${o.saldo || ""}"></label>
        <label class="f"><span>Medio</span><select class="in" name="medio">${["Efectivo", "Transferencia", "Mercado Pago", "Débito", "Crédito", "Cheque"].map((x) => `<option>${x}</option>`).join("")}</select></label>
        <label class="f"><span>Fecha</span><input class="in" type="date" name="fecha" value="${today()}"></label></div></form>
        ${o.pagos.length ? `<div class="sect-title">Pagos registrados</div><table class="t"><tbody>${o.pagos.map((p) => `<tr><td>${fdate(p.fecha)}<div class="muted">${esc(p.medio)}</div></td><td style="text-align:right;white-space:nowrap"><b>${money(p.monto)}</b></td><td style="width:30px"><button class="btn ghost sm" data-rp="${p.id}" title="Quitar">×</button></td></tr>`).join("")}</tbody></table>` : ""}`,
      foot: `<button class="btn" data-close>Cancelar</button><button class="btn pri" id="ok">Registrar</button>`,
      onMount: (el, close) => {
        const done = async (pagos) => { const r = await saveOrder({ ...o, pagos }); close(); toast("Pago actualizado ✓"); render(); orderView(r.id); };
        $("#ok", el).onclick = (e) => {
          const fd = Object.fromEntries(new FormData($("#pf", el)));
          if (!(parseMoney(fd.monto) > 0)) return toast("⚠️ Ingresá un monto");
          busy(e.target, () => done([...o.pagos, { ...fd, monto: parseMoney(fd.monto) }]));
        };
        $$("[data-rp]", el).forEach((b) => (b.onclick = () => busy(b, () => done(o.pagos.filter((p) => p.id !== b.dataset.rp)))));
      },
    });
  }

  function orderView(id) {
    $$(".modal-bg").forEach((m) => m.remove());
    const o = S.data.orders.find((x) => x.id === id);
    if (!o) return;
    const { c, v } = vehOf(o);
    const cfg = S.data.config;
    const esPres = o.estado === "Presupuesto";
    const waTxt = esPres ? "Enviar presupuesto" : o.estado === "Listo para retirar" ? "Avisar que está listo" : "Avisar estado";
    modal({
      title: `${esPres ? "Presupuesto" : "Orden"} N° ${String(o.numero).padStart(5, "0")} · ${esc(v.patente || v.modelo || "")}`,
      wide: true,
      body: `
        <div class="sect-title" style="margin-bottom:8px">Estado</div>
        <div class="flow" style="margin-bottom:16px">${ESTADOS.map((e) => `<button data-st="${e}" class="${o.estado === e ? "on" : ""}">${e}</button>`).join("")}</div>
        ${!esPres && o.estado !== "Rechazado" ? `<div class="card pad" style="display:flex;gap:16px;align-items:center;flex-wrap:wrap;margin-bottom:16px;padding:14px 16px">
          <div><div class="muted">Total</div><div class="money-big">${money(o.total)}</div></div>
          <div><div class="muted">Pagado</div><div class="money-big" style="color:#15803d">${money(o.pagado)}</div></div>
          <div><div class="muted">Saldo</div><div class="money-big ${o.saldo > 0 ? "saldo" : ""}">${money(o.saldo)}</div></div>
          <span style="flex:1"></span><button class="btn" id="pay">💵 Registrar pago</button></div>` : ""}
        <div class="preview-wrap"><div id="doc">${OT.render({ taller: cfg, cliente: c, vehiculo: v, order: o })}</div></div>
        <p class="hint" style="margin:12px 0 0">💡 <b>${waTxt}</b> abre el chat del cliente con el mensaje listo. <b>Enviar PDF</b> ${isMobile ? "abre el menú de compartir con el archivo: elegí WhatsApp y el contacto." : `descarga el PDF y abre el chat en <b>${waLabel()}</b>: arrastrá el archivo al chat.`} El PDF se arma en el momento y no se guarda.</p>`,
      foot: `<button class="btn danger" id="del">Eliminar</button><span style="flex:1"></span><button class="btn" id="ed">Editar</button><button class="btn" id="pdf" disabled>⬇ PDF</button><button class="btn" id="sh" style="display:none">📎 Compartir…</button><button class="btn" id="sendpdf" disabled>Preparando PDF…</button><button class="btn wa" id="wa">${I.wa} ${waTxt}</button>`,
      onMount: (el, close) => {
        const fit = () => { const w = $(".preview-wrap", el).clientWidth - 18; $("#doc .ot", el).style.zoom = Math.min(1, w / 794); };
        fit(); window.addEventListener("resize", fit);
        const text = () => fillTpl(cfg.msgOrden, c, v, { total: money(o.total) });
        const name = OT.fileName(o, v);
        let file = null;
        OT.toPdfBlob($("#doc .ot", el)).then((blob) => {
          file = new File([blob], name, { type: "application/pdf" });
          const canShare = !!navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }));
          $("#pdf", el).disabled = false;
          $("#sendpdf", el).disabled = false;
          $("#sendpdf", el).innerHTML = `${I.wa} Enviar PDF`;
          if (canShare && !isMobile) $("#sh", el).style.display = "";
          el.dataset.canShare = canShare ? "1" : "";
        }).catch((e) => { $("#sendpdf", el).textContent = "Error al generar PDF"; toast("⚠️ " + e.message); });
        const download = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
        const fallback = () => modal({
          title: "Enviar el PDF por WhatsApp",
          body: `<p class="hint" style="margin-top:0">Este navegador no permite compartir el archivo directo. Hacelo en 2 pasos:</p>
            <div style="display:grid;gap:10px"><button class="btn" id="f1" style="padding:14px">1. ⬇ Descargar el PDF</button><button class="btn wa" id="f2" style="padding:14px">${I.wa} 2. Abrir el chat de ${esc(c.nombre || "cliente")}</button></div>
            <p class="hint" style="margin-bottom:0">En el chat tocá 📎 → <b>Documento</b> y elegí el PDF. Con <b>Google Chrome</b> se comparte directo.</p>`,
          onMount: (m) => { $("#f1", m).onclick = download; $("#f2", m).onclick = () => openWhatsApp(c.telefono, text()); },
        });
        const share = async () => {
          try { await navigator.clipboard?.writeText(text()); } catch {}
          try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== "AbortError") fallback(); }
        };
        $("#pdf", el).onclick = download;
        $("#sh", el).onclick = share;
        $("#sendpdf", el).onclick = () => {
          if (!file) return;
          if (isMobile) return el.dataset.canShare ? share() : fallback();
          if (!waNumber(c.telefono)) return toast("⚠️ El cliente no tiene teléfono cargado");
          const run = () => { download(); openWhatsApp(c.telefono, text()); toast("PDF descargado: arrastralo al chat y enviá"); };
          waMode() ? run() : chooseWhatsApp(run);
        };
        $("#wa", el).onclick = () => avisarEstado(o);
        if ($("#pay", el)) $("#pay", el).onclick = () => pagoForm(o);
        $$("[data-st]", el).forEach((b) => (b.onclick = () => {
          if (b.dataset.st === o.estado) return;
          busy(null, async () => {
            const r = await saveOrder({ ...o, estado: b.dataset.st });
            toast(`Estado: ${r.estado}`); render(); orderView(r.id);
          });
        }));
        $("#ed", el).onclick = () => { close(); orderForm(o); };
        $("#del", el).onclick = async () => {
          if (!(await confirmBox(`¿Eliminar ${esPres ? "el presupuesto" : "la orden"} N° ${o.numero}?`))) return;
          busy(null, async () => {
            await api("orders/" + o.id, { method: "DELETE" });
            S.data.orders = S.data.orders.filter((x) => x.id !== o.id);
            close(); toast("Eliminado"); render();
          });
        };
      },
    });
  }

  // ---------- Ajustes ----------
  function vConfig(m) {
    const c = S.data.config;
    const ta = (k, label, rows = 3) => `<label class="f"><span>${label}</span><textarea class="in" name="${k}" rows="${rows}">${esc(c[k])}</textarea></label>`;
    m.innerHTML = `
      <div class="top"><div><h1>Ajustes del taller</h1><div class="sub">Estos datos salen en los presupuestos, las órdenes y los mensajes.</div></div></div>
      <div class="grid2">
        <div class="card pad"><form id="cfg">
          <div class="sect-title">🏪 Datos del taller</div>
          <div style="display:flex;gap:14px;align-items:center;margin-bottom:16px">
            <div id="lg" style="width:72px;height:72px;border-radius:14px;border:1px dashed #cbd5e1;display:grid;place-items:center;overflow:hidden;background:#fafbfc">${c.logo ? `<img src="${esc(c.logo)}" style="width:100%;height:100%;object-fit:contain">` : "Logo"}</div>
            <div><label class="btn sm">Subir logo<input type="file" accept="image/*" id="lf" hidden></label> ${c.logo ? `<button type="button" class="btn sm ghost" id="lr">Quitar</button>` : ""}<div class="hint" style="margin-top:6px">PNG o JPG. Se achica solo.</div></div>
          </div>
          <div class="row"><label class="f"><span>Nombre</span><input class="in" name="nombre" value="${esc(c.nombre)}"></label><label class="f"><span>Rubro / subtítulo</span><input class="in" name="subtitulo" value="${esc(c.subtitulo)}"></label></div>
          <label class="f"><span>Direcciones (una por línea)</span><textarea class="in" name="direcciones" rows="2">${esc(c.direcciones)}</textarea></label>
          <div class="row"><label class="f"><span>Teléfono</span><input class="in" name="telefono" value="${esc(c.telefono)}"></label><label class="f"><span>Email</span><input class="in" name="email" value="${esc(c.email)}"></label></div>
          <div class="row"><label class="f"><span>Leyenda</span><input class="in" name="leyenda" value="${esc(c.leyenda)}"></label><label class="f"><span>Color</span><input class="in" type="color" name="color" value="${esc(c.color)}" style="height:44px;padding:4px"></label></div>
          <div class="sect-title" style="margin-top:8px">⚙️ Valores por defecto</div>
          <div class="row"><label class="f"><span>Garantía (días)</span><input class="in" type="number" name="garantiaDefault" value="${c.garantiaDefault}"></label>
          <label class="f"><span>Validez presupuesto (días)</span><input class="in" type="number" name="validezPresupuesto" value="${c.validezPresupuesto}"></label>
          <label class="f"><span>Prefijo WhatsApp</span><input class="in mono" name="prefijoWhatsapp" value="${esc(c.prefijoWhatsapp)}"></label></div>
          <div class="sect-title" style="margin-top:8px">💬 Mensajes de WhatsApp</div>
          ${ta("msgPresupuesto", "Envío de presupuesto")}${ta("msgListo", "Vehículo listo para retirar")}${ta("msgEstado", "Aviso de cambio de estado")}${ta("msgOrden", "Texto al enviar el PDF")}${ta("msgRecordatorio", "Recordatorio (service, VTV, etc.)")}${ta("msgTurno", "Recordatorio de turno")}
          <div class="hint" style="margin:-6px 0 16px">Variables: {nombre} {apellido} {vehiculo} {patente} {taller} {total} {saldo} {estado} {tipo} {fecha} {hora}</div>
          <button class="btn pri" id="sv">Guardar cambios</button>
        </form></div>
        <div style="display:grid;gap:18px;align-content:start">
          <div class="card pad"><div class="sect-title">🔐 Cambiar contraseña</div>
            <form id="pw"><label class="f"><span>Contraseña actual</span><input class="in" type="password" name="actual" required></label>
            <label class="f"><span>Nueva contraseña</span><input class="in" type="password" name="nueva" minlength="6" required></label><button class="btn">Actualizar</button></form></div>
          <div class="card pad"><div class="sect-title">💾 Copia de seguridad</div>
            <p class="hint" style="margin-top:0">Tus datos son tuyos: descargalos cuando quieras.</p>
            <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="bk">Todo (JSON)</button><button class="btn" id="csv">Clientes (Excel/CSV)</button></div></div>
        </div>
      </div>`;
    let logo = c.logo;
    $("#lf").onchange = async (e) => { const file = e.target.files[0]; if (!file) return; logo = await resizeImage(file, 320); $("#lg").innerHTML = `<img src="${logo}" style="width:100%;height:100%;object-fit:contain">`; };
    if ($("#lr")) $("#lr").onclick = () => { logo = ""; $("#lg").textContent = "Logo"; };
    $("#cfg").onsubmit = (e) => { e.preventDefault(); busy($("#sv"), async () => { S.data.config = await api("config", { method: "PUT", body: { ...Object.fromEntries(new FormData(e.target)), logo } }); toast("Ajustes guardados ✓"); render(); }); };
    $("#pw").onsubmit = (e) => { e.preventDefault(); busy($("button", e.target), async () => { await api("password", { method: "POST", body: Object.fromEntries(new FormData(e.target)) }); e.target.reset(); toast("Contraseña actualizada ✓"); }); };
    $("#bk").onclick = () => dl(`backup-${today()}.json`, JSON.stringify(S.data, null, 2), "application/json");
    $("#csv").onclick = () => {
      const head = ["Nombre", "Apellido", "Telefono", "Email", "DNI", "Tipo", "Vehiculo", "Anio", "Patente"];
      const rows = S.data.clients.flatMap((x) => (x.vehiculos.length ? x.vehiculos : [{}]).map((v) => [x.nombre, x.apellido, x.telefono, x.email, x.dni, v.tipo, v.modelo, v.anio, v.patente]));
      dl(`clientes-${today()}.csv`, "\ufeff" + [head, ...rows].map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(";")).join("\n"), "text/csv");
    };
  }

  function dl(name, content, type) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([content], { type }));
    a.download = name; a.click();
  }
  function resizeImage(file, max) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const cv = document.createElement("canvas");
        cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
        res(cv.toDataURL("image/png"));
      };
      img.onerror = rej;
      img.src = URL.createObjectURL(file);
    });
  }

  // ---------- Vistas administrador ----------
  async function vTalleres(m) {
    m.innerHTML = `<div class="top"><div><h1>Talleres</h1><div class="sub">Cada taller tiene su propio usuario y sus datos separados.</div></div><button class="btn pri" id="nt">${I.plus} Nuevo taller</button></div><div class="card" id="list"><div class="empty">Cargando…</div></div>`;
    $("#nt").onclick = () => tallerForm();
    let list;
    try { list = await api("admin/talleres"); } catch (e) { $("#list").innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
    $("#list").innerHTML = list.length ? `<table class="t"><thead><tr><th>Taller</th><th>Usuario</th><th class="hide-m">Clientes</th><th class="hide-m">Órdenes</th><th>Estado</th><th></th></tr></thead><tbody>
      ${list.map((t) => `<tr><td><div class="name">${esc(t.nombre)}</div><div class="muted">${esc(t.contacto || "")}</div></td><td class="mono">${esc(t.username)}</td>
        <td class="hide-m">${t.clientes}</td><td class="hide-m">${t.ordenes}</td>
        <td>${t.active ? `<span class="badge b-grn">Activo</span>` : `<span class="badge b-red">Suspendido</span>`}</td>
        <td><div class="acts"><button class="btn sm" data-tg="${t.id}" data-a="${t.active}">${t.active ? "Suspender" : "Activar"}</button><button class="btn sm" data-pw="${t.id}">Clave</button><button class="btn sm" data-demo="${t.id}" title="Reemplaza los datos por datos de ejemplo">Demo</button><button class="btn sm" data-vac="${t.id}" title="Borra clientes y órdenes, deja la configuración">Vaciar</button><button class="btn sm danger" data-del="${t.id}">Borrar</button></div></td></tr>`).join("")}
      </tbody></table>` : `<div class="empty"><div class="big">🏪</div>Creá el primer taller para empezar.</div>`;
    $$("[data-tg]").forEach((b) => (b.onclick = () => busy(b, async () => { await api("admin/talleres/" + b.dataset.tg, { method: "PATCH", body: { active: b.dataset.a !== "true" } }); render(); })));
    $$("[data-pw]").forEach((b) => (b.onclick = () => {
      modal({
        title: "Nueva contraseña", body: `<label class="f"><span>Contraseña nueva para el taller</span><input class="in" id="np" minlength="6"></label>`,
        foot: `<button class="btn" data-close>Cancelar</button><button class="btn pri" id="ok">Guardar</button>`,
        onMount: (el, close) => ($("#ok", el).onclick = (e) => busy(e.target, async () => { await api("admin/talleres/" + b.dataset.pw, { method: "PATCH", body: { password: $("#np", el).value } }); close(); toast("Contraseña cambiada ✓"); })),
      });
    }));
    $$("[data-demo]").forEach((b) => (b.onclick = async () => {
      const t = list.find((x) => x.id === b.dataset.demo);
      if (!(await confirmBox(`¿Reemplazar los datos de <b>${esc(t.nombre)}</b> por datos de ejemplo? Se borran sus clientes y órdenes actuales.`, "Cargar demo"))) return;
      busy(b, async () => { await api(`admin/talleres/${t.id}/demo`, { method: "POST" }); toast("Datos de ejemplo cargados ✓"); render(); });
    }));
    $$("[data-vac]").forEach((b) => (b.onclick = async () => {
      const t = list.find((x) => x.id === b.dataset.vac);
      if (!(await confirmBox(`¿Vaciar <b>${esc(t.nombre)}</b>? Se borran clientes, órdenes y turnos (queda el logo y la configuración).`, "Vaciar"))) return;
      busy(b, async () => { await api(`admin/talleres/${t.id}/vaciar`, { method: "POST" }); toast("Taller vaciado ✓"); render(); });
    }));
    $$("[data-del]").forEach((b) => (b.onclick = async () => {
      const t = list.find((x) => x.id === b.dataset.del);
      if (!(await confirmBox(`¿Borrar <b>${esc(t.nombre)}</b> con todos sus clientes y órdenes? No se puede deshacer.`))) return;
      busy(b, async () => { await api("admin/talleres/" + t.id, { method: "DELETE" }); toast("Taller borrado"); render(); });
    }));
  }
  function tallerForm() {
    modal({
      title: "Nuevo taller",
      body: `<form id="tf">
        <label class="f"><span>Nombre del taller *</span><input class="in" name="nombre" required placeholder="Taller Mecánico Rodríguez"></label>
        <label class="f"><span>Contacto (opcional)</span><input class="in" name="contacto" placeholder="Dueño, teléfono…"></label>
        <div class="row"><label class="f"><span>Usuario *</span><input class="in" name="username" required autocapitalize="none" placeholder="tallerrodriguez"></label>
        <label class="f"><span>Contraseña *</span><input class="in" name="password" required minlength="6"></label></div>
        <div class="checks" style="display:block;margin:0 0 12px"><label><input type="checkbox" name="demo" value="1"> Cargar datos de ejemplo (para hacer demos)</label></div>
        <p class="hint" style="margin:0">Pasale el usuario y la contraseña al taller para que ingrese.</p></form>`,
      foot: `<button class="btn" data-close>Cancelar</button><button class="btn pri" id="ok">Crear taller</button>`,
      onMount: (el, close) => ($("#ok", el).onclick = (e) => {
        const f = $("#tf", el);
        if (!f.reportValidity()) return;
        busy(e.target, async () => { const fd = Object.fromEntries(new FormData(f)); fd.demo = !!fd.demo; await api("admin/talleres", { method: "POST", body: fd }); close(); toast("Taller creado ✓"); render(); });
      }),
    });
  }
  function vCuenta(m) {
    m.innerHTML = `<div class="top"><div><h1>Mi cuenta</h1><div class="sub">Administrador: ${esc(S.user.username)}</div></div></div>
      <div class="card pad" style="max-width:420px"><div class="sect-title">🔐 Cambiar contraseña</div>
      <form id="pw"><label class="f"><span>Contraseña actual</span><input class="in" type="password" name="actual" required></label>
      <label class="f"><span>Nueva contraseña</span><input class="in" type="password" name="nueva" minlength="6" required></label><button class="btn pri">Actualizar</button></form></div>`;
    $("#pw").onsubmit = (e) => { e.preventDefault(); busy($("button", e.target), async () => { await api("password", { method: "POST", body: Object.fromEntries(new FormData(e.target)) }); e.target.reset(); toast("Contraseña actualizada ✓"); }); };
  }

  // ---------- Arranque ----------
  async function boot() {
    root.innerHTML = `<div class="empty" style="padding-top:30vh">Cargando…</div>`;
    try {
      if (!S.token) {
        const st = await api("status");
        return st.needsSetup ? renderSetup() : renderLogin();
      }
      if (!S.user) S.user = (await api("me")).user;
      if (S.user.role === "admin") { S.view = "talleres"; S.data = null; }
      else { S.view = "inicio"; await reload(); }
      render();
    } catch (e) {
      if (!S.token) root.innerHTML = `<div class="empty" style="padding-top:30vh">No se pudo conectar: ${esc(e.message)}</div>`;
    }
  }
  boot();
})();
