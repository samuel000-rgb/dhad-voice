// Put the Dhad icon and version info into the Windows exe (pure JS, no wine).
import * as ResEdit from "resedit";
import * as PELibrary from "pe-library";
import fs from "fs";
const [exePath, icoPath, version] = process.argv.slice(2);
const exe = PELibrary.NtExecutable.from(fs.readFileSync(exePath));
const res = PELibrary.NtExecutableResource.from(exe);
const ico = ResEdit.Data.IconFile.from(fs.readFileSync(icoPath));
const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
const ids = groups.length ? groups.map((g) => g.id) : [1];
for (const id of ids) ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, id, groups.length ? groups.find((g) => g.id === id).lang : 1033, ico.icons.map((i) => i.data));
const vi = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0];
if (vi) {
  const [a, b, c] = version.split(".").map(Number);
  vi.setFileVersion(a, b, c, 0, 1033); vi.setProductVersion(a, b, c, 0, 1033);
  for (const lang of vi.getAllLanguagesForStringValues()) {
    vi.setStringValues(lang, { FileDescription: "Dhad Voice", ProductName: "Dhad Voice", CompanyName: "Dhad Voice", LegalCopyright: "© 2026 Dhad Voice", OriginalFilename: "Dhad Voice.exe", InternalName: "Dhad Voice" });
  }
  vi.outputToResourceEntries(res.entries);
}
res.outputResource(exe);
fs.writeFileSync(exePath, Buffer.from(exe.generate()));
console.log("icon + version set:", exePath);
