/* NextGen Knowledge — shared behaviour: nav, ticker, reveals, counters */

(function () {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* MOBILE NAVIGATION */
  const menuToggle = document.getElementById("menuToggle");
  const navLinks = document.getElementById("navLinks");

  if (menuToggle && navLinks) {
    const closeMenu = () => {
      navLinks.classList.remove("open");
      menuToggle.setAttribute("aria-expanded", "false");
      menuToggle.setAttribute("aria-label", "Open navigation menu");
    };

    menuToggle.addEventListener("click", () => {
      const isOpen = navLinks.classList.toggle("open");
      menuToggle.setAttribute("aria-expanded", String(isOpen));
      menuToggle.setAttribute("aria-label", isOpen ? "Close navigation menu" : "Open navigation menu");
    });

    navLinks.querySelectorAll("a").forEach(link => link.addEventListener("click", closeMenu));
    window.addEventListener("resize", () => { if (window.innerWidth > 1120) closeMenu(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") closeMenu(); });
  }

  /* FROSTED NAV ONCE THE PAGE SCROLLS */
  const hNav = document.getElementById("hNav");
  if (hNav) {
    const setNav = () => hNav.classList.toggle("scrolled", window.scrollY > 8);
    setNav();
    window.addEventListener("scroll", setNav, { passive: true });
  }

  /* MARK CURRENT PAGE IN NAV */
  const page = location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".nav-links a").forEach(link => {
    if (link.getAttribute("href") === page) link.setAttribute("aria-current", "page");
  });

  /* MONEY TICKER — duplicate the items so the loop is seamless */
  document.querySelectorAll(".ticker-track").forEach(track => {
    const clone = track.innerHTML;
    track.insertAdjacentHTML("beforeend", clone);
    [...track.children].slice(track.children.length / 2).forEach(el => el.setAttribute("aria-hidden", "true"));
  });

  /* COUNT-UP NUMBERS: <span data-count="110" data-suffix="+"> */
  function countUp(el) {
    const target = Number(el.dataset.count);
    const prefix = el.dataset.prefix || "";
    const suffix = el.dataset.suffix || "";
    const decimals = Number(el.dataset.decimals || 0);
    const format = v => prefix + v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix;

    if (reduceMotion) { el.textContent = format(target); return; }

    const start = performance.now();
    const duration = 1100;
    const tick = now => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = format(decimals ? target * eased : Math.round(target * eased));
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /* SCROLL REVEALS */
  const observed = document.querySelectorAll(".reveal, [data-count]");
  if ("IntersectionObserver" in window && !reduceMotion) {
    document.documentElement.classList.add("reveal-ready");
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("in");
        if (entry.target.dataset.count) countUp(entry.target);
        io.unobserve(entry.target);
      });
    }, { threshold: .18 });
    observed.forEach(el => io.observe(el));
  } else {
    observed.forEach(el => {
      el.classList.add("in");
      if (el.dataset.count) countUp(el);
    });
  }

  /* FOOTER YEAR */
  const year = document.getElementById("currentYear");
  if (year) year.textContent = new Date().getFullYear();
})();

/* TABS: <div role="tablist"> with [role=tab][aria-controls] */
document.querySelectorAll('[role="tablist"]').forEach(list => {
  const tabs = [...list.querySelectorAll('[role="tab"]')];
  const select = tab => {
    tabs.forEach(t => {
      const on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
    });
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => select(tab));
    tab.addEventListener("keydown", e => {
      const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!step) return;
      const next = tabs[(i + step + tabs.length) % tabs.length];
      next.focus();
      select(next);
    });
  });
});

/* POP-UPS THAT OPEN ON THEIR OWN: <dialog data-autoshow> shows once per visit */
document.querySelectorAll("dialog[data-autoshow]").forEach(dlg => {
  const key = "ngk-seen-" + dlg.id;
  let seen = false;
  try { seen = sessionStorage.getItem(key) === "1"; } catch (e) {}
  if (seen) return;
  setTimeout(() => {
    if (document.querySelector("dialog[open]")) return;
    dlg.showModal();
    try { sessionStorage.setItem(key, "1"); } catch (e) {}
  }, 900);
});

/* any [data-close] button closes the dialog it sits in */
document.addEventListener("click", e => {
  const btn = e.target.closest("[data-close]");
  if (btn) btn.closest("dialog")?.close();
});

/* JOIN THE TEAM: <form data-join> on team.html.
   Once JOIN_ENDPOINT is set (the Google Apps Script web app in apps-script/join-form.gs),
   applications go to a Google Sheet and resume files to Google Drive, and the drag-and-drop
   resume box appears. Until then they go to the Fin City feedback Google Form, tagged
   [JOIN THE TEAM], and people paste a resume link instead. */
const JOIN_ENDPOINT = "https://script.google.com/macros/s/AKfycbwiUpLHtY4vjJQeciclihMXSF5tgZNjM3YkVZnN6_eO9A08kK_NtBKQsDs_qPuRdis/exec";
document.querySelectorAll("form[data-join]").forEach(form => {
  const FEEDBACK_FORM = "https://docs.google.com/forms/d/e/1FAIpQLScggc8o4_XvvHshd4HBKBh8va9s70V7suW1k1Fg9x4aRYOqxQ/formResponse";
  const MAX_BYTES = 5 * 1024 * 1024;
  const TYPES = ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
  const error = form.querySelector("[data-join-error]");
  const done = form.querySelector("[data-join-done]");
  const drop = form.querySelector("[data-drop]");
  const fileInput = drop.querySelector("input[type=file]");
  const fileBox = form.querySelector("[data-file]");
  const fileName = form.querySelector("[data-file-name]");
  const val = n => (form.elements[n].value || "").trim();
  const wrap = el => el.closest(".jf-field, .jf-teams, .jf-check");
  let resume = null;

  /* resume: a drop box when files can be saved, otherwise a link field */
  if (JOIN_ENDPOINT) {
    drop.hidden = false;
    form.querySelector("[data-resume-link]").hidden = true;
    form.querySelector("[data-resume-hint]").hidden = true;
  }
  const typeOf = f => f.type || ({ pdf: TYPES[0], doc: TYPES[1], docx: TYPES[2] })[(f.name.split(".").pop() || "").toLowerCase()] || "";
  function setFile(f) {
    const w = wrap(drop);
    w.classList.remove("is-bad");
    if (!f) { resume = null; fileInput.value = ""; fileBox.hidden = true; drop.hidden = !JOIN_ENDPOINT; return; }
    if (!TYPES.includes(typeOf(f))) { showError("Your resume needs to be a PDF or Word file."); w.classList.add("is-bad"); fileInput.value = ""; return; }
    if (f.size > MAX_BYTES) { showError("Your resume is over 5 MB. Try saving it as a smaller PDF."); w.classList.add("is-bad"); fileInput.value = ""; return; }
    error.hidden = true;
    resume = f;
    fileName.textContent = f.name + " (" + Math.max(1, Math.round(f.size / 1024)) + " KB)";
    fileBox.hidden = false;
    drop.hidden = true;
  }
  fileInput.addEventListener("change", () => setFile(fileInput.files[0]));
  form.querySelector("[data-file-remove]").addEventListener("click", () => { setFile(null); fileInput.focus(); });
  ["dragenter", "dragover"].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add("is-over"); }));
  ["dragleave", "dragend"].forEach(t => drop.addEventListener(t, () => drop.classList.remove("is-over")));
  drop.addEventListener("drop", e => {
    e.preventDefault();
    drop.classList.remove("is-over");
    if (e.dataTransfer.files.length) setFile(e.dataTransfer.files[0]);
  });

  function showError(msg) { error.textContent = msg; error.hidden = false; }
  form.addEventListener("input", e => { const w = wrap(e.target); if (w) w.classList.remove("is-bad"); });
  form.addEventListener("change", e => { const w = wrap(e.target); if (w && e.target !== fileInput) w.classList.remove("is-bad"); });

  const readBase64 = f => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] || "");
    r.onerror = () => reject(r.error);
    r.readAsDataURL(f);
  });

  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (form.classList.contains("is-sending")) return;
    const bad = [];
    ["name", "grade", "why"].forEach(n => { if (!val(n)) bad.push(form.elements[n]); });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val("email"))) bad.push(form.elements.email);
    if (!form.querySelector("input[name=team]:checked")) bad.push(form.querySelector("input[name=team]"));
    if (!form.elements.age.checked) bad.push(form.elements.age);
    form.querySelectorAll(".is-bad").forEach(w => w.classList.remove("is-bad"));
    if (bad.length) {
      bad.forEach(el => wrap(el).classList.add("is-bad"));
      showError("Please fill in the highlighted fields.");
      bad[0].focus();
      return;
    }
    error.hidden = true;
    const team = form.querySelector("input[name=team]:checked").value;
    form.classList.add("is-sending");
    try {
      let url, body;
      if (JOIN_ENDPOINT) {
        url = JOIN_ENDPOINT;
        body = new URLSearchParams({
          name: val("name"), email: val("email"), grade: val("grade"), school: val("school"), team,
          why: val("why"), linkedin: val("linkedin"), website: val("website")
        });
        if (resume) {
          body.set("resumeType", typeOf(resume));
          body.set("resumeData", await readBase64(resume));
        }
      } else {
        const lines = [
          "[JOIN THE TEAM] " + team,
          "Email: " + val("email"),
          "Grade: " + val("grade"),
          "School: " + (val("school") || "-"),
          "LinkedIn: " + (val("linkedin") || "-"),
          "Resume: " + (val("resume") || "-"),
          "",
          "Why they want to join:",
          val("why")
        ];
        url = FEEDBACK_FORM;
        body = new URLSearchParams({ "entry.1907891543": val("name"), "entry.2004043812": lines.join("\n") });
        if (val("website")) { form.reset(); done.hidden = false; return; } // spam bot
      }
      await fetch(url, { method: "POST", mode: "no-cors", body });
      form.reset();
      setFile(null);
      done.hidden = false;
      done.focus();
    } catch (err) {
      showError("Couldn't send. Check your connection and try again.");
    } finally {
      form.classList.remove("is-sending");
    }
  });
});

/* STOCK PITCH CHALLENGE: <form data-pitch> on stock-pitch.html.
   Locked until submissions open: set PITCH_OPEN to true and unlock the form in the HTML.
   Entries post to the same Apps Script web app as the join form (form=pitch), which writes
   them to the "Stock Pitch Entries" tab. Students either upload a video file, which goes
   straight from their browser into the "Stock Pitch Videos" Drive folder (the script only
   opens the upload, form=video-session), or paste a link to a video they already posted. */
const PITCH_OPEN = false;
document.querySelectorAll("form[data-pitch]").forEach(form => {
  const error = form.querySelector("[data-pitch-error]");
  const done = form.querySelector("[data-pitch-done]");
  const parent = form.querySelector(".sp-parent");
  const submit = form.querySelector("button[type=submit]");
  const submitText = submit.innerHTML;
  const val = n => (form.elements[n].value || "").trim();
  const wrap = el => el.closest(".jf-check, .jf-field");
  const isEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  /* video links must come from one of these sites */
  const VIDEO_HOSTS = ["youtube.com", "youtu.be", "drive.google.com", "tiktok.com", "instagram.com"];
  const fullLink = v => /^https?:\/\//i.test(v) ? v : "https://" + v; // people often paste without https://
  const isLink = v => {
    try {
      const u = new URL(fullLink(v));
      const host = u.hostname.replace(/^(www|m)\./, "");
      return /^https?:$/.test(u.protocol) && VIDEO_HOSTS.some(h => host === h || host.endsWith("." + h));
    } catch (e) { return false; }
  };
  const showError = msg => { error.textContent = msg; error.hidden = false; };

  /* video: upload a file (default) or paste a link */
  const VIDEO_MAX = 500 * 1024 * 1024;
  const box = form.querySelector("[data-video]");
  const drop = box.querySelector("[data-vdrop]");
  const fileInput = form.elements.videoFile;
  const fileBox = box.querySelector("[data-vfile]");
  const bar = box.querySelector("[data-vbar]");
  const fill = box.querySelector("[data-vfill]");
  const pct = box.querySelector("[data-vpct]");
  const linkBox = box.querySelector("[data-vlink]");
  const swap = box.querySelector("[data-vswap]");
  let video = null, useLink = false;
  const isVideo = f => /^video\//.test(f.type) || /\.(mp4|mov|m4v|webm|avi|mkv|3gp)$/i.test(f.name);
  const sizeText = b => b >= 1048576 ? Math.round(b / 1048576) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB";
  function setVideo(f) {
    box.classList.remove("is-bad");
    if (!f) { video = null; fileInput.value = ""; fileBox.hidden = true; drop.hidden = false; return; }
    if (!isVideo(f)) { showError("That file isn't a video. Choose an MP4, MOV or other video file."); box.classList.add("is-bad"); fileInput.value = ""; return; }
    if (f.size > VIDEO_MAX) { showError("Your video is over 500 MB. Try exporting it at 1080p, or paste a link instead."); box.classList.add("is-bad"); fileInput.value = ""; return; }
    error.hidden = true;
    video = f;
    box.querySelector("[data-vname]").textContent = f.name + " (" + sizeText(f.size) + ")";
    fileBox.hidden = false;
    drop.hidden = true;
  }
  function setMode(link) {
    useLink = link;
    box.classList.remove("is-bad");
    linkBox.hidden = !link;
    drop.hidden = link || !!video;
    fileBox.hidden = link || !video;
    swap.textContent = link ? "Upload the video file instead" : "Already posted it? Paste a link instead";
  }
  fileInput.addEventListener("change", () => setVideo(fileInput.files[0]));
  box.querySelector("[data-vremove]").addEventListener("click", () => { setVideo(null); fileInput.focus(); });
  swap.addEventListener("click", () => setMode(!useLink));
  ["dragenter", "dragover"].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add("is-over"); }));
  ["dragleave", "dragend"].forEach(t => drop.addEventListener(t, () => drop.classList.remove("is-over")));
  drop.addEventListener("drop", e => {
    e.preventDefault();
    drop.classList.remove("is-over");
    if (e.dataTransfer.files.length) setVideo(e.dataTransfer.files[0]);
  });
  const progress = p => { fill.style.width = p + "%"; pct.textContent = p < 100 ? "Uploading " + p + "%" : "Uploaded. Saving your entry..."; };

  /* 1) ask the script for a private Drive upload address, 2) send the file straight to Drive */
  async function uploadVideo(f) {
    const r = await fetch(JOIN_ENDPOINT, { method: "POST", body: new URLSearchParams({
      form: "video-session", name: f.name, size: String(f.size), type: f.type || "video/mp4", origin: location.origin
    }) });
    const s = await r.json();
    if (!s.ok || !s.url) throw new Error(s.error || "upload could not start");
    return new Promise((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open("PUT", s.url);
      x.upload.onprogress = e => { if (e.lengthComputable) progress(Math.min(99, Math.floor(e.loaded / e.total * 100))); };
      x.onload = () => {
        let id = "";
        try { id = JSON.parse(x.responseText).id; } catch (e) {}
        if (x.status >= 200 && x.status < 300 && id) { progress(100); resolve(id); } else reject(new Error("upload failed"));
      };
      x.onerror = () => reject(new Error("upload failed"));
      x.send(f);
    });
  }

  form.elements.adult.addEventListener("change", () => parent.classList.toggle("is-adult", form.elements.adult.checked));
  form.addEventListener("input", e => { const w = wrap(e.target); if (w) w.classList.remove("is-bad"); });
  form.addEventListener("change", e => { const w = wrap(e.target); if (w && e.target !== fileInput) w.classList.remove("is-bad"); });

  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (!PITCH_OPEN || form.classList.contains("is-locked") || form.classList.contains("is-sending")) return;
    const adult = form.elements.adult.checked;
    const bad = [];
    ["name", "grade", "stock"].forEach(n => { if (!val(n)) bad.push(form.elements[n]); });
    if (!isEmail(val("email"))) bad.push(form.elements.email);
    if (useLink) {
      if (!isLink(val("video"))) bad.push(form.elements.video);
      if (!form.elements.shared.checked) bad.push(form.elements.shared);
    } else if (!video) bad.push(fileInput);
    if (!adult) {
      if (!val("parentName")) bad.push(form.elements.parentName);
      if (!isEmail(val("parentEmail")) || val("parentEmail").toLowerCase() === val("email").toLowerCase()) bad.push(form.elements.parentEmail);
      if (!form.elements.parentOk.checked) bad.push(form.elements.parentOk);
    }
    if (!form.elements.rules.checked) bad.push(form.elements.rules);
    form.querySelectorAll(".is-bad").forEach(w => w.classList.remove("is-bad"));
    if (bad.length) {
      bad.forEach(el => (el === fileInput ? box : wrap(el)).classList.add("is-bad"));
      showError(bad.includes(fileInput) && bad.length === 1 ? "Please upload your video, or paste a link to it."
        : bad.includes(form.elements.video) && val("video")
        ? "Your video link needs to be from YouTube, Google Drive, TikTok or Instagram."
        : bad.includes(form.elements.parentEmail) && isEmail(val("parentEmail"))
        ? "Your parent or guardian's email needs to be different from yours."
        : "Please fill in the highlighted fields.");
      bad[0].focus();
      return;
    }
    error.hidden = true;
    form.classList.add("is-sending");
    submit.disabled = true;
    try {
      if (!val("website")) {
        const entry = {
          form: "pitch", name: val("name"), email: val("email"), grade: val("grade"), school: val("school"),
          stock: val("stock"), adult: adult ? "yes" : "no",
          parentName: adult ? "" : val("parentName"), parentEmail: adult ? "" : val("parentEmail"),
          parentOk: adult ? "" : "yes", website: val("website")
        };
        if (useLink) entry.video = fullLink(val("video"));
        else {
          submit.textContent = "Uploading your video...";
          bar.hidden = false;
          progress(0);
          entry.videoId = await uploadVideo(video);
        }
        submit.textContent = "Saving your entry...";
        const r = await fetch(JOIN_ENDPOINT, { method: "POST", body: new URLSearchParams(entry) });
        const res = await r.json().catch(() => ({ ok: true }));
        if (!res.ok) throw new Error(res.error || "save failed");
      }
      form.reset();
      setVideo(null);
      setMode(false);
      bar.hidden = true;
      parent.classList.remove("is-adult");
      done.hidden = false;
      done.focus();
    } catch (err) {
      bar.hidden = true;
      showError(useLink ? "Couldn't send. Check your connection and try again."
        : "Your video didn't finish uploading. Check your connection and try again, or paste a link instead.");
    } finally {
      form.classList.remove("is-sending");
      submit.disabled = false;
      submit.innerHTML = submitText;
    }
  });
});

/* STOCK PITCH GUIDE: floating "Scroll down to enter" hand, hidden once the entry section is on screen */
document.querySelectorAll("[data-guide]").forEach(guide => {
  const target = document.getElementById("enter");
  if (!target || !("IntersectionObserver" in window)) return;
  guide.hidden = false;
  new IntersectionObserver(([e]) => {
    const past = e.isIntersecting || e.boundingClientRect.top < 0;
    guide.classList.toggle("is-gone", past);
    guide.tabIndex = past ? -1 : 0;
  }, { rootMargin: "0px 0px -25% 0px" }).observe(target);
});

/* FEEDBACK BOX: <form data-feedback> posts quietly to the Fin City feedback Google Form */
document.querySelectorAll("form[data-feedback]").forEach(form => {
  const ACTION = "https://docs.google.com/forms/d/e/1FAIpQLScggc8o4_XvvHshd4HBKBh8va9s70V7suW1k1Fg9x4aRYOqxQ/formResponse";
  const text = form.querySelector("textarea");
  const count = form.querySelector("[data-fb-count]");
  const error = form.querySelector("[data-fb-error]");
  const done = form.querySelector("[data-fb-done]");
  const ticketNo = form.querySelector("[data-fb-no]");
  const newTicket = () => { ticketNo.textContent = String(Math.floor(1000 + Math.random() * 9000)); };
  newTicket();

  text.addEventListener("input", () => {
    count.textContent = text.value.length;
    if (text.value.trim()) { error.hidden = true; form.classList.remove("is-invalid"); }
  });

  form.addEventListener("submit", e => {
    e.preventDefault();
    const feedback = text.value.trim();
    if (!feedback) { error.hidden = false; form.classList.add("is-invalid"); text.focus(); return; }
    const topic = form.querySelector("input[name=topic]:checked")?.value || "Other";
    const name = form.querySelector("input[name=name]").value.trim() || "Anonymous";
    const body = new URLSearchParams({
      "entry.1907891543": name,
      "entry.2004043812": "[" + topic + "] " + feedback
    });
    form.classList.add("is-sending");
    fetch(ACTION, { method: "POST", mode: "no-cors", body })
      .then(() => { form.reset(); count.textContent = "0"; done.hidden = false; done.focus(); })
      .catch(() => { error.textContent = "Couldn't send. Check your connection and try again."; error.hidden = false; })
      .finally(() => form.classList.remove("is-sending"));
  });

  form.querySelector("[data-fb-again]").addEventListener("click", () => {
    done.hidden = true; error.textContent = "Type a little feedback first."; newTicket(); text.focus();
  });
});

