"use strict";
// Der Feed wird erst nach dem Upload der geprüften Vorabversion aktualisiert.
(async () => {
  const status = document.getElementById("status");
  const base = "https://github.com/aheinen1971-cmd/rosavio/releases/";
  try {
    const response = await fetch("https://raw.githubusercontent.com/aheinen1971-cmd/rosavio/rosavio-beta-feed/rosavio-beta-win64.xml",
      {credentials: "omit", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10000)});
    if (response.status === 404) return;
    if (!response.ok) throw Error();
    const xml = new DOMParser().parseFromString(await response.text(), "application/xml");
    const updates = xml.querySelectorAll("updates > update");
    const update = updates[0];
    const id = update?.getAttribute("buildID");
    const version = update?.getAttribute("appVersion");
    const tag = "rosavio-beta-win64-" + id;
    const directory = base + "download/" + tag + "/";
    const patch = update?.querySelector("patch");
    if (xml.documentElement.nodeName !== "updates" || updates.length !== 1 ||
        !/^\d{14}$/.test(id) || !/^\d+\.\d+(\.\d+)?$/.test(version) ||
        patch?.getAttribute("type") !== "complete" ||
        patch.getAttribute("URL") !== directory + "rosavio-beta-win64.mar" ||
        patch.getAttribute("hashFunction") !== "sha512" ||
        !/^[a-f0-9]{128}$/.test(patch.getAttribute("hashValue"))) throw Error();
    status.textContent = "Version " + version + " · Beta " + id;
    const download = document.getElementById("download");
    const release = document.getElementById("release");
    download.href = directory + "Rosavio-Beta-Setup.exe";
    release.href = base + "tag/" + tag;
    download.hidden = release.hidden = false;
  } catch {
    status.textContent = "Die Beta-Freigabe lässt sich gerade nicht prüfen. Versuch es später erneut.";
  }
})();
