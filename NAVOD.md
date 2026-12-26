# Evidence času na zakázky – návod ke zprovoznění

Aplikace je PWA, tedy webová aplikace, která jde nainstalovat do telefonu i počítače. Data a fotky jsou v Supabase (zdarma), samotná stránka běží na GitHub Pages (zdarma). Přihlašuje se libovolným e-mailem, do kterého přijde kód nebo odkaz.

Složky:
- `www/` – aplikace, která se nahrává na GitHub Pages
- `supabase/schema.sql` – databáze, role a zabezpečení
- `supabase/demo.sql` – ukázková data (3 lidé, 5 zakázek, 1.–4. 12.), nepovinné

---

## 1. Supabase (databáze a přihlášení)

1. Na [supabase.com](https://supabase.com) si založte účet a **New project** (region *Central EU / Frankfurt*, heslo databáze si uložte).
2. Otevřete **SQL Editor → New query**, vložte obsah `supabase/schema.sql`.
   **Na konci skriptu přepište `VAS_EMAIL@relaxklima.cz` a `Vaše jméno` na svůj e-mail a jméno.** Klikněte **Run**.
3. Pokud chcete ukázková data, spusťte stejně i `supabase/demo.sql`.
4. **Authentication → URL Configuration**: do *Site URL* a *Redirect URLs* zadejte adresu aplikace z kroku 2 (např. `https://vas-ucet.github.io/dochazka/`).
5. **Project Settings → API**: zkopírujte *Project URL* a *anon public* klíč (krok 2). Klíč *service_role* nikam nedávejte.

### E-maily s kódem (doporučeno)
Bez vlastního odesílání e-mailů posílá Supabase jen přihlašovací **odkaz** a jen pár e-mailů za hodinu. Odkaz funguje na Androidu a v počítači. Na **iPhonu** se ale otevře v Safari, ne v nainstalované aplikaci, takže tam je potřeba **kód**.

Proto doporučuju nastavit vlastní odesílání (zdarma):
1. **Project Settings → Authentication → SMTP Settings → Enable custom SMTP**. Použijte firemní schránku (např. Microsoft 365: `smtp.office365.com`, port 587) nebo zdarma službu Brevo (300 e-mailů denně).
2. **Authentication → Email Templates → Magic Link** a **Confirm signup**: do textu přidejte řádek
   `Váš přihlašovací kód: {{ .Token }}`

Aplikace umí obojí: kód opíšete do přihlášení, nebo kliknete na odkaz.

---

## 2. GitHub Pages (kde aplikace běží)

1. V repozitáři s aplikací upravte `www/config.js` a vložte *Project URL* a *anon public* klíč.
2. Repozitář musí být **veřejný** (Settings → General → Danger Zone → Change visibility → Public). V kódu nejsou tajné údaje, data chrání databáze.
3. **Settings → Pages**: *Source* = **GitHub Actions** (workflow `.github/workflows/pages.yml` je připravený), nebo *Deploy from a branch* se složkou `/www`, pokud ji GitHub nabídne.
4. Za minutu je aplikace na adrese `https://<vas-ucet>.github.io/<repozitar>/`. Tu adresu dejte do Supabase (krok 1.4).

---

## 3. Lidé a role

Lidi přidává jednatel přímo v aplikaci v záložce **Lidé**: zadá e-mail, jméno a roli.

| | Montér / technik | Vedoucí pracovník | Jednatel |
|---|---|---|---|
| Zapisovat svůj čas a fotky | ano | ano | ano |
| Upravit svůj záznam | do schválení | ano | ano |
| Vidět záznamy ostatních | ne | ano | ano |
| Schvalovat a vracet záznamy | ne | ano | ano |
| Uzavírat zakázky (zakládají se v CRM) | ne | ano | ano |
| Uzamknout měsíc, spravovat lidi | ne | ne | ano |

Pravidla hlídá přímo databáze, takže je nejde obejít ani mimo aplikaci. Kdo není v seznamu lidí, po přihlášení nevidí nic.

---

## 4. Instalace do telefonu

- **Android (Chrome):** otevřete adresu aplikace, nahoře klikněte na **Nainstalovat** (nebo ⋮ → *Nainstalovat aplikaci*).
- **iPhone (Safari):** otevřete adresu, tlačítko **Sdílet** → **Přidat na plochu**.
- **Počítač (Chrome/Edge):** ikona instalace v adresním řádku.

Aplikace se pak otevírá ikonou „Docházka RK“ přes celou obrazovku. Přihlášení vydrží, další přihlášení není potřeba.

---

## Limity zdarma (Supabase Free)

- Databáze 500 MB (na záznamy pro 5 lidí stačí na roky), fotky 1 GB (asi 4 000 zmenšených fotek).
- Projekt se uspí po týdnu bez používání. Při denním zápisu se to nestane, uspaný projekt se probudí v administraci.
- Zálohy: v plánu Free automatické zálohy nejsou. Pravidelně si dělejte export do Excelu, případně přejděte na placený plán.

## Úpravy aplikace

Po každé změně souborů ve `www/` zvyšte v `www/sw.js` číslo `VERSION` (např. `rk-v2`), aby si telefony stáhly novou verzi.
