window.desktop.getSettings().then((s) => {
      for (const k of ["autoCheck", "launchAtLogin"]) {
        const el = document.getElementById(k); el.checked = !!s[k];
        el.addEventListener("change", () => window.desktop.setSetting(k, el.checked));
      }
    });
    const $ = (id) => document.getElementById(id);
    const btn = $("update-btn"), status = $("status"), bar = $("bar"), fill = $("bar-fill");
    let mode = "check";
    function render(s) {
      bar.hidden = s.state !== "downloading";
      btn.disabled = false;
      switch (s.state) {
        case "checking": status.textContent = "Checking for updates…"; btn.disabled = true; break;
        case "none": status.textContent = "You are up to date."; mode = "check"; btn.textContent = "Check for updates"; break;
        case "available": status.textContent = "Version " + s.version + " is available."; mode = "download"; btn.textContent = "Update now"; break;
        case "downloading": status.textContent = "Downloading… " + s.percent + "%"; fill.style.width = s.percent + "%"; btn.disabled = true; break;
        case "downloaded": status.textContent = "Version " + s.version + " is ready. The installer will run and Riddle Fiddle will restart."; mode = "install"; btn.textContent = "Install and restart"; break;
        case "error": status.textContent = "Update problem: " + s.message; mode = "check"; btn.textContent = "Try again"; break;
        default: mode = "check"; btn.textContent = "Check for updates";
      }
    }
    btn.addEventListener("click", () => {
      if (mode === "check") window.desktop.checkForUpdates();
      else if (mode === "download") window.desktop.downloadUpdate();
      else window.desktop.installUpdate();
    });
    window.desktop.onUpdateStatus(render);
    window.desktop.getInfo().then((i) => { render(i.update); if ($("version")) $("version").textContent = i.version; });
