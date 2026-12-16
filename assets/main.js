(() => {
  const EMAIL = "anilunni@outlook.com";

  // Header border on scroll
  const header = document.querySelector(".site-header");
  const onScroll = () => header && header.classList.toggle("scrolled", window.scrollY > 8);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  // Year
  document.querySelectorAll("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));

  // Mumbai local time
  const clocks = document.querySelectorAll("[data-clock]");
  if (clocks.length) {
    const fmt = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata",
    });
    const tick = () => clocks.forEach((el) => (el.textContent = fmt.format(new Date()) + " IST"));
    tick();
    setInterval(tick, 15000);
  }

  // Reveal on scroll
  const items = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    items.forEach((el) => io.observe(el));
  } else {
    items.forEach((el) => el.classList.add("in"));
  }

  // Toast
  const toast = document.querySelector(".toast");
  let toastTimer;
  const showToast = (msg) => {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2200);
  };

  // Copy buttons
  document.querySelectorAll("[data-copy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(btn.dataset.copy);
        showToast("Copied to clipboard");
      } catch {
        showToast(btn.dataset.copy);
      }
    });
  });

  // Contact form → opens the visitor's email client with the message prefilled
  const form = document.querySelector("#contact-form");
  if (form) {
    const rules = {
      name: (v) => v.trim().length > 1 || "Please enter your name.",
      email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) || "Please enter a valid email.",
      message: (v) => v.trim().length >= 10 || "A few more words, please (10+ characters).",
    };
    const check = (name) => {
      const input = form.elements[name];
      const res = rules[name](input.value);
      const field = input.closest(".field");
      field.classList.toggle("invalid", res !== true);
      field.querySelector(".err").textContent = res === true ? "" : res;
      return res === true;
    };
    Object.keys(rules).forEach((n) =>
      form.elements[n].addEventListener("blur", () => form.elements[n].value && check(n))
    );

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const ok = Object.keys(rules).map(check).every(Boolean);
      if (!ok) { form.querySelector(".invalid input, .invalid textarea")?.focus(); return; }

      const f = form.elements;
      const topic = f.topic.value;
      const subject = `${topic} — ${f.name.value.trim()}`;
      const body =
        `${f.message.value.trim()}\n\n—\n${f.name.value.trim()}\n${f.email.value.trim()}` +
        (f.company.value.trim() ? `\n${f.company.value.trim()}` : "");
      window.location.href =
        `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      showToast("Opening your email app…");
    });
  }
})();
