(() => {
  const EMAIL = "anilunni@outlook.com";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Intro
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add("ready")));

  // Mumbai clock
  const fmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });
  const clocks = document.querySelectorAll("[data-clock]");
  const tick = () => clocks.forEach((el) => (el.textContent = fmt.format(new Date()) + " IST"));
  tick(); setInterval(tick, 15000);

  // Rotating phrase
  const words = [...document.querySelectorAll(".rotator > i")];
  if (words.length > 1 && !reduce) {
    let i = 0;
    setInterval(() => {
      const cur = words[i], next = words[(i + 1) % words.length];
      cur.classList.remove("on"); cur.classList.add("off");
      next.classList.remove("off"); next.classList.add("on");
      setTimeout(() => cur.classList.remove("off"), 900);
      i = (i + 1) % words.length;
    }, 2800);
  }

  // Count up
  document.querySelectorAll("[data-count]").forEach((el) => {
    const to = +el.dataset.count, suffix = el.dataset.suffix || "";
    if (reduce || to === 0) { el.textContent = to + suffix; return; }
    const start = performance.now() + 700, dur = 1600;
    const step = (t) => {
      const p = Math.min(Math.max((t - start) / dur, 0), 1);
      const e = 1 - Math.pow(1 - p, 4);
      el.textContent = Math.round(to * e) + (p === 1 ? suffix : "");
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });

  // Interactive dot field
  const cv = document.getElementById("field");
  const ctx = cv.getContext("2d");
  const rgb = () => getComputedStyle(document.documentElement).getPropertyValue("--dot").trim() || "12,12,13";
  let W, H, dpr, dots = [], color = rgb();
  const mouse = { x: -9999, y: -9999, tx: -9999, ty: -9999 };
  const GAP = 28, R = 170;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dots = [];
    const ox = (W % GAP) / 2, oy = (H % GAP) / 2;
    for (let y = oy; y <= H; y += GAP) for (let x = ox; x <= W; x += GAP) dots.push({ x, y, p: Math.random() * Math.PI * 2 });
    color = rgb();
    if (reduce) draw(0);
  }
  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    mouse.x += (mouse.tx - mouse.x) * 0.12;
    mouse.y += (mouse.ty - mouse.y) * 0.12;
    for (const d of dots) {
      const dx = d.x - mouse.x, dy = d.y - mouse.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const f = dist < R ? 1 - dist / R : 0;
      const wave = reduce ? 0 : (Math.sin(t / 1400 + d.p + d.x / 180) + 1) / 2;
      const push = f * f * 10;
      const x = d.x + (dist ? (dx / dist) * push : 0);
      const y = d.y + (dist ? (dy / dist) * push : 0);
      ctx.fillStyle = `rgba(${color},${0.1 + wave * 0.08 + f * 0.55})`;
      ctx.beginPath();
      ctx.arc(x, y, 1 + f * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!reduce) requestAnimationFrame(draw);
  }
  resize();
  addEventListener("resize", resize);
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => (color = rgb()));
  addEventListener("pointermove", (e) => { mouse.tx = e.clientX; mouse.ty = e.clientY; }, { passive: true });
  document.addEventListener("pointerleave", () => { mouse.tx = mouse.ty = -9999; });
  if (!reduce) requestAnimationFrame(draw);

  // Toast
  const toast = document.querySelector(".toast");
  let tt;
  const say = (m) => { toast.textContent = m; toast.classList.add("show"); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove("show"), 2200); };

  document.querySelectorAll("[data-copy]").forEach((b) =>
    b.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(b.dataset.copy); say("Copied to clipboard"); }
      catch { say(b.dataset.copy); }
    })
  );

  // Contact sheet
  const sheet = document.getElementById("contact");
  let lastFocus;
  const open = () => {
    lastFocus = document.activeElement;
    document.body.classList.add("open");
    if (location.hash !== "#contact") history.replaceState(null, "", "#contact");
    setTimeout(() => sheet.querySelector("#name").focus({ preventScroll: true }), 350);
  };
  const close = () => {
    document.body.classList.remove("open");
    history.replaceState(null, "", location.pathname);
    lastFocus?.focus?.();
  };
  document.querySelectorAll("[data-open]").forEach((b) => b.addEventListener("click", open));
  document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", close));
  addEventListener("keydown", (e) => {
    if (!document.body.classList.contains("open")) return;
    if (e.key === "Escape") close();
    if (e.key === "Tab") {
      const f = [...sheet.querySelectorAll("a,button,input,select,textarea")].filter((el) => !el.disabled);
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  if (location.hash === "#contact") setTimeout(open, 600);

  // Form → mailto
  const form = document.getElementById("contact-form");
  const rules = {
    name: (v) => v.trim().length > 1 || "Please enter your name.",
    email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) || "Please enter a valid email.",
    message: (v) => v.trim().length >= 10 || "A few more words, please.",
  };
  const check = (n) => {
    const input = form.elements[n], r = rules[n](input.value), field = input.closest(".field");
    field.classList.toggle("invalid", r !== true);
    field.querySelector(".err").textContent = r === true ? "" : r;
    return r === true;
  };
  Object.keys(rules).forEach((n) => form.elements[n].addEventListener("blur", () => form.elements[n].value && check(n)));
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!Object.keys(rules).map(check).every(Boolean)) { form.querySelector(".invalid input, .invalid textarea")?.focus(); return; }
    const f = form.elements;
    const subject = `${f.topic.value} — ${f.name.value.trim()}`;
    const body = `${f.message.value.trim()}\n\n—\n${f.name.value.trim()}\n${f.email.value.trim()}`;
    location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    say("Opening your email app…");
  });
})();
