let n = 1;
    const $ = (id) => document.getElementById(id);
    window.desktop.getSettings().then((s) => { $("autoCheck").checked = !!s.autoCheck; $("launchAtLogin").checked = !!s.launchAtLogin; });
    for (const k of ["autoCheck", "launchAtLogin"]) $(k).addEventListener("change", () => window.desktop.setSetting(k, $(k).checked));
    function show() {
      for (let i = 1; i <= 3; i++) $("s" + i).classList.toggle("on", i === n);
      document.querySelectorAll(".dots i").forEach((d, i) => d.classList.toggle("on", i === n - 1));
      $("back").disabled = n === 1;
      $("next").textContent = n === 3 ? "Start playing" : "Next";
    }
    $("back").addEventListener("click", () => { n--; show(); });
    $("next").addEventListener("click", async () => {
      if (n < 3) { n++; show(); return; }
      await window.desktop.setSetting("setupDone", true);
      window.close();
    });
    window.addEventListener("beforeunload", () => window.desktop.setSetting("setupDone", true));
