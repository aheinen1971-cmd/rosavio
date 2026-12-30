// SPDX-License-Identifier: MPL-2.0
// Called only for automatic saves. Never derive a directory name from remote input.
function rosavioTypeFolder(base,leaf) {
  try {
    if (!Services.prefs.getBoolPref("browser.rosavio.beta.sortByType",false)) return base;
    const ext=/\.([a-z0-9]+)$/i.exec(leaf)?.[1]?.toLowerCase();
    const kind=ext==="pdf" ? 0 :
      ["png","jpeg","jpg","webp","avif","gif","bmp","heic","tiff"].includes(ext) ? 1 :
      ["mp4","mkv","webm","mov","avi","m4v"].includes(ext) ? 2 : -1;
    if (kind<0) return base;
    const names=null /*FOLDER_NAMES*/;
    const folder=base.clone();
    const name=kind===0?"PDF":(names[Services.locale.appLocaleAsBCP47]||names["en-US"])[kind-1];
    folder.append(name);
    if (!folder.exists()) folder.create(Ci.nsIFile.DIRECTORY_TYPE,0o700);
    if (folder.isSymlink() || !folder.isDirectory() || !folder.isWritable()) return base;
    const normalized=folder.clone(),root=base.clone();
    normalized.normalize();
    root.normalize();
    if (!normalized.parent.equals(root)) return base;
    return folder;
  } catch {
    return base;
  }
}
