# Napojení na OneDrive přes Make.com

Data zůstávají v Supabase a aplikace pracuje s nimi. OneDrive slouží jako archiv a záloha. Make k tomu běží ve dvou scénářích:

1. **Denní export do Excelu**: každý večer uloží celou evidenci aktuálního měsíce jako soubor pro Excel do OneDrivu.
2. **Fotky do složek zakázek**: každou novou fotku z aplikace zkopíruje do `Zakázky/<číslo zakázky>/Fotky`.

V databázi je pro oba scénáře všechno připravené (soubor `supabase/onedrive.sql` už je spuštěný):
- funkce `export_csv(ym)` vrací evidenci jako CSV pro český Excel (středníky, desetinná čárka, diakritika),
- tabulka `photo_archive` se při uložení záznamu sama doplní o nové fotky včetně čísla zakázky, data a jména.

Uživatelé aplikace do těchto částí nevidí. Číst je může jen Make s tajným klíčem.

## Co budete potřebovat

- Účet na make.com. Verze zdarma dává 1 000 kreditů měsíčně, 2 aktivní scénáře a soubory do 5 MB. Fotky z aplikace mají vždy méně, protože je aplikace zmenšuje.
- Firemní OneDrive (Microsoft 365).
- **Tajný klíč Supabase pro Make.** V Supabase otevřete Project Settings → API Keys → Secret keys → **Create new secret key** a pojmenujte ho `make`. Začíná `sb_secret_…`.
  - Vložte ho **jen do Make**, nikam jinam: ani do aplikace, ani na GitHub, ani do chatu.
  - Kdyby unikl, v Supabase ho smažete a vytvoříte nový.

Adresa projektu: `https://thubbqlksnvyiqjhawtl.supabase.co` (Project ID: `thubbqlksnvyiqjhawtl`)

---

## Scénář 1: Denní export do Excelu (asi 60 kreditů měsíčně)

1. Make → **Create a new scenario**.
2. Přidejte modul **HTTP → Make a request** a vyplňte:
   - **URL:** `https://thubbqlksnvyiqjhawtl.supabase.co/rest/v1/rpc/export_csv`
   - **Method:** `POST`
   - **Headers:**
     - `apikey` = váš tajný klíč `sb_secret_…`
     - `Content-Type` = `application/json`
   - **Body type:** Raw, **Content type:** JSON (application/json)
   - **Request content:** `{"ym": "{{formatDate(now; "YYYY-MM")}}"}`
     - Pro celou evidenci za všechny měsíce napište `{"ym": null}`.
   - **Parse response:** Ano
3. Přidejte modul **OneDrive → Upload a File** a vyplňte:
   - Připojte svůj firemní účet Microsoft.
   - **Folder:** `/Relax Klima/Docházka` (složku si v OneDrivu předem vytvořte).
   - **File name:** `Evidence-casu-{{formatDate(now; "YYYY-MM")}}.csv`
   - **Data:** výstup `Data` z HTTP modulu.
   - Pokud modul nabídne, co dělat při konfliktu, zvolte **přepsat (replace)**. Každý měsíc má jeden soubor, který se každý den aktualizuje.
4. Dole vlevo u hodin nastavte spouštění **Every day, 22:00**. Klikněte na **Run once** a zkontrolujte, že soubor v OneDrivu vznikl a v Excelu se otevře se správnou diakritikou.
5. Zapněte scénář přepínačem **ON**.

Sloupce: Datum, Zaměstnanec, Zakázka, Název zakázky, Klient, Typ práce, Od, Do, Pauza (min), Hodiny, Km, Poznámka, Stav, Fotek.

---

## Scénář 2: Fotky do složek zakázek (asi 3 kredity za fotku)

**A. Webhook v Make**
1. Vytvořte nový scénář. Jako první modul přidejte **Webhooks → Custom webhook** → **Add**, pojmenujte ho `Fotky` a **zkopírujte adresu** (`https://hook.eu…make.com/…`).
2. Klikněte na **Run once**. Make teď čeká na první data.

**B. Upozornění ze Supabase**
3. V Supabase otevřete Integrations → **Database Webhooks**. Pokud se to nabídne, klikněte na Enable. Pak **Create a new hook** a vyplňte:
   - **Name:** `fotky_onedrive`
   - **Table:** `photo_archive`
   - **Events:** jen **Insert**
   - **Type:** HTTP Request, **Method:** POST, **URL:** adresa webhooku z Make
4. Uložte.
5. V aplikaci uložte jakýkoli záznam s fotkou. Make tím zachytí ukázková data a pozná jejich strukturu.

**C. Stažení a nahrání**
6. Za webhook přidejte modul **Supabase Storage → Download a file**:
   - **Connection:** Project ID `thubbqlksnvyiqjhawtl` a tajný klíč
   - **Bucket:** `photos`
   - **Path:** `{{1.record.path}}`

   Pokud tento modul v Make nenajdete, použijte místo něj **HTTP → Get a file**:
   - **URL:** `https://thubbqlksnvyiqjhawtl.supabase.co/storage/v1/object/photos/{{1.record.path}}`
   - **Header:** `apikey` = tajný klíč
7. Přidejte modul **OneDrive → Upload a File**:
   - **Folder** (zadat ručně): `/Relax Klima/Zakázky/{{1.record.job_code}}/Fotky`
   - **File name:** `{{1.record.date}}_{{1.record.member_name}}_{{last(split(1.record.path; "/"))}}`
   - **Data:** soubor z předchozího modulu
8. Klikněte na **Run once**, v aplikaci přidejte další fotku a zkontrolujte, že se objevila v OneDrivu. Pak zapněte scénář na **ON**.

Pokud OneDrive odmítne nahrát do neexistující složky, vložte před nahrání modul **OneDrive → Create a Folder** se stejnou cestou a u chyby „už existuje“ nastavte ignorovat (pravým tlačítkem na modul → Add error handler → Ignore).

---

## Dobré vědět

- **Kredity:** export je zhruba 60 kreditů měsíčně a každá fotka asi 3 kredity. Do 300 fotek měsíčně stačí verze zdarma. Při větším množství stojí tarif Core asi 12 USD měsíčně za 10 000 kreditů.
- **Fotka smazaná v aplikaci** v OneDrivu zůstane, protože jde o archiv.
- **Záloha:** Supabase zdarma nedělá zálohy databáze. Denní CSV v OneDrivu je proto zároveň vaše záloha. Pro úplnou zálohu všech měsíců můžete přidat třetí běh s `{"ym": null}`, například jednou týdně.
- **Úpravy po exportu:** soubor za měsíc se přepisuje každý den. Změny a schválení se do něj dostanou nejpozději další večer.
