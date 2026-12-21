/* android-init.js — Bubblewrap `init` scripté (prompt injecté, 2026-12-20)
   Le CLI interactif pose ~24 questions (inquirer) : en non-TTY il crashe.
   init(args, config, prompt) accepte un prompt injecté (dist/lib/cmds/init.js) :
   on le remplace par une file de réponses, null = valeur par défaut.
   Ordre des questions (confirmTwaConfig) :
     inputs  : host, startUrl, name, launcherName, packageId, versionCode,
               themeColor, backgroundColor, iconUrl, maskableIconUrl,
               monochromeIconUrl, signingKey.path, alias, fullName, orgUnit,
               organization, country
     choices : display, orientation
     confirms: shortcuts(Y), playBilling(N), locationDelegation(N), createKey(Y)
     passwords : keystore, key
   Particularités du vrai flux (validations) : versionCode → Number ;
   themeColor/backgroundColor → instance de Color (le générateur rappelle
   .hex() plus tard). Le stub reproduit ces conversions.
   Usage : node tools/android-init.js <manifestUrl> [directory]
   (manifeste servi en HTTP(S) — fromWebManifest fait new URL(url)). */
"use strict";
const path = require("path");
const fs = require("fs");
const os = require("os");

const CLI = "C:/Users/cecil/AppData/Roaming/npm/node_modules/@bubblewrap/cli";
const { init } = require(CLI + "/dist/lib/cmds/init.js");
const Color = require(CLI + "/node_modules/color");

const manifestUrl = process.argv[2];
const directory = process.argv[3] || "android";
if (!manifestUrl) {
  console.log("Usage : node tools/android-init.js <manifestUrl> [directory]");
  process.exit(1);
}

/* Le dossier projet doit exister (sinon prompt « create directory ? ») */
fs.mkdirSync(path.resolve(process.cwd(), directory), { recursive: true });

const qInput = [
  null,                             // host (défaut : celui de l'URL)
  null,                             // startUrl
  null,                             // name
  null,                             // launcherName
  "fr.lumapset.lightonset",         // packageId
  null,                             // versionCode → Number
  null,                             // themeColor → Color
  null,                             // backgroundColor → Color
  null,                             // iconUrl
  null,                             // maskableIconUrl
  null,                             // monochromeIconUrl
  null,                             // signingKey.path
  null,                             // signingKey.alias
  "Cecil",                          // fullName (keystore)
  "Light on set",                   // organizationalUnit
  "Light on set",                   // organization
  "FR",                             // country
];
const qConfirm = [null, null, null, null]; // shortcuts, playBilling, locationDelegation, createKey
const qChoice = [null, null];              // display, orientation
/* Audit (Gemini) : mot de passe keystore via variable d'environnement
   au lieu d'être en clair dans le fichier. PowerShell :
   $env:LUMAPLAN_KS_PW = "…" ; node tools/android-init.js <url> android */
const KS_PW = process.env.LUMAPLAN_KS_PW || "";
if (!KS_PW) {
  console.error("Mot de passe keystore manquant — définir la variable d'environnement LUMAPLAN_KS_PW.");
  process.exit(1);
}
const qPassword = [KS_PW, KS_PW];

let ni = 0, nc = 0, nh = 0, np = 0;
const prompt = {
  printMessage: m => console.log(String(m).replace(/\x1b\[[0-9;]*m/g, "").slice(0, 200)),
  async promptInput(msg, def) {
    const i = ni++;
    const v = i < qInput.length ? qInput[i] : null;
    let out = v === null || v === undefined ? def : v;
    if (i === 5) out = Number(out);            // versionCode : validateInteger → Number
    if (i === 6 || i === 7) out = new Color(String(out)); // couleurs : validateColor → Color
    console.log("  [input " + i + "] " + String(msg).split("\n")[0].slice(0, 55) + " → " + (i === 6 || i === 7 ? out.hex() : out));
    return out;
  },
  async promptConfirm(msg, def) {
    const v = nc < qConfirm.length ? qConfirm[nc++] : null;
    const out = v === null || v === undefined ? def : v;
    console.log("  [confirm " + (nc - 1) + "] → " + out);
    return out;
  },
  async promptChoice(msg, choices, def) {
    const v = nh < qChoice.length ? qChoice[nh++] : null;
    const out = v === null || v === undefined ? def : v;
    console.log("  [choice " + (nh - 1) + "] → " + out);
    return out;
  },
  async promptPassword(msg) {
    const v = np < qPassword.length ? qPassword[np++] : null;
    console.log("  [password " + (np - 1) + "] → " + (v ? "(défini)" : "(défaut)"));
    return v;
  },
  async downloadFile(url, local) {
    const res = await fetch(url);
    if (!res.ok) throw new Error("download " + res.status + " : " + url);
    fs.writeFileSync(local, Buffer.from(await res.arrayBuffer()));
  },
};

const config = JSON.parse(fs.readFileSync(path.join(os.homedir(), ".bubblewrap", "config.json"), "utf8"));

init({ manifest: manifestUrl, directory }, config, prompt)
  .then(ok => {
    console.log(ok ? "INIT-OK" : "INIT-KO");
    if (ok) {
      const dir = path.resolve(process.cwd(), directory);
      for (const f of fs.readdirSync(dir).sort()) console.log("  " + f);
    }
    process.exit(ok ? 0 : 1);
  })
  .catch(e => { console.log("INIT-FATAL " + ((e && e.stack) || e)); process.exit(1); });