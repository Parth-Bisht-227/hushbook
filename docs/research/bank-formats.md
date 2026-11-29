# Indian bank statement formats — research for the Hushbook parser

Research date: 2026-11-28. All names, numbers, VPAs and references below are **placeholders**.

## 0. How much to trust this

| Tag | Meaning | Confidence |
|---|---|---|
| **[O]** | Official: RBI, NPCI or a bank's own page | High |
| **[S]** | Seen in a public sample statement (shape only; values masked locally before reading) | Good for that bank and era (samples are ~2019–2022 unless noted) |
| **[Ss]** | Quoted in a web-search summary of a public sample or official page; the document itself was not read | Medium–low |
| **[V]** | Vendor blog / converter or loan-marketing site | Low |
| **[K]** | Model background knowledge, not verified this session | Treat as a guess |

**Headline findings**
1. There is no binding national narration template. RBI sets *what information* must appear, not the layout **[O]**. NPCI Circular 43 *recommends* a UPI shape **[Ss]**; banks deviate.
2. Therefore parse by **classifying segments** (what does each piece look like?), not by fixed positions.
3. Narrations **wrap mid-token** in PDFs (VPAs, names, IFSCs split across lines) **[S]**.
4. IOB's e-statement layout is now confirmed from the user's own file (layout facts only).

**Update 29 Nov:** §7 has per-bank **PDF layouts** (many measured on public samples) and parser
results. Where §7 and §2 differ, trust §7.

**Not obtained (28 Nov):** NPCI Circular 43 full text (NPCI site returned an empty page); first-hand statement text for HDFC, Axis, Kotak, BoB, Canara, Union, IOB, Paytm, Airtel (only search summaries); official PDF-password rules for most banks; official CSV/XLS availability.

## 1. Rules from the regulator and NPCI

**RBI circular DBR.No.Leg.BC.76/09.07.005/2016-17 (22 Jun 2017)**, "Recording of details of transactions in passbook / statement of account" **[O]** ([link](https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=11009)):
- Third-party debit: payee name, mode (transfer / clearing / RTGS / NEFT / cash / cheque no.), transferee bank.
- Self withdrawal: "Self" + ATM/branch. POS: date, time, id, location.
- Charges: nature and short reason. Reversals: date of the original entry and reason.
- Credits: "cash deposit"; remitter name and mode; savings vs FD interest; FD number on maturity.
- Illustrative content only. No separators, templates or length limits.

**NPCI UPI Circular No. 43 (2018)** **[Ss]** ([link](https://www.npci.org.in/PDF/npci/upi/circular/2018/UPI%20-%20Circular%20No.43.pdf)):
- Recommended debit shape: `UPI/DR/<REF12>/<PAYEE>/<BANK4>/<ACCOUNT or VPA>/<REMARK>`
- Notes banks cap narrations at about 50–65 characters, so fields are truncated or dropped.

**NACH debits** — Juspay states NPCI requires creditor name (20 chars) and transaction reference (~14 chars); banks add their own fields **[V]** ([link](https://docs.juspay.io/lotuspay/web/nach-debit-flow/ach-debit-customer-bank-statement-references)).

**Reference numbers**: UPI/IMPS RRN = 12 digits; NEFT UTR = 16 alphanumerics (`<BANK4><...>`); RTGS UTR = 22 alphanumerics; IFSC = `AAAA0XXXXXX` **[K]** (22-char UTR and 12-digit RRN also stated by [V]).

## 2. Per-bank formats

### 2.1 Export formats and PDF passwords

All banks offer PDF. Excel/CSV availability below is mostly **[K]/[V]** — the import screen should accept PDF, CSV, XLS and XLSX and not assume. Some Indian "XLS" downloads are really HTML or tab-separated text **[K]**, so sniff the content.

| Bank | Formats (netbanking) | PDF password (often differs between emailed and downloaded files) | Conf. |
|---|---|---|---|
| SBI | PDF, XLS | Sources conflict: mobile number / account number / `DDMM@<last4 mobile>` (YONO) | V |
| HDFC | PDF, XLS, delimited text | Customer ID (bank's own blog) | O (password), K (formats) |
| ICICI | PDF, XLS | `<first 4 of name><DDMMYYYY>` (case varies) | V |
| Axis | PDF, XLS, CSV | `<first 4 of name><DDMM>` or with customer ID | V |
| Kotak | PDF, CSV | DOB `DDMMYYYY`, or CRN-based | V |
| PNB | PDF (PNB ONE app / netbanking) | DOB `DDMMYYYY` | V |
| Bank of Baroda | PDF, XLS | `<first 4 of name, lowercase><DDMM>` | V |
| Canara | PDF ("e-passbook"), XLS | not found | — |
| Union | PDF, XLS | `<FIRST 4 of name, caps><DDMM>` for e-mailed; downloads may be open | V |
| IOB | PDF (mobile app / netbanking) | `<first 4 of Customer ID><last 4 of mobile>` — official for balance certificates, vendor claim for statements; one guide says app MPIN, another says none | O/V mixed |
| Airtel Payments Bank | PDF (Thanks app) | DOB + mobile | V |
| Paytm Payments Bank | PDF | 10-digit mobile | V |

**App behaviour:** never guess or build passwords. If pdf.js raises `PasswordException`, show a password box with a generic hint ("often your customer ID, or part of your name + date of birth — check the e-mail that came with the file").

### 2.2 Columns, dates, amounts

| Bank | Header row (as seen) | Date | Amount style | Conf. |
|---|---|---|---|---|
| SBI | `Txn Date, Value Date, Description, Ref No./Cheque No., Debit, Credit, Balance` | `d MMM yyyy` | two columns; Indian grouping `1,23,456.00` | S |
| HDFC | `Date, Narration, Chq./Ref.No., Value Dt, Withdrawal Amt., Deposit Amt., Closing Balance` | `dd/mm/yy` | two columns | Ss |
| ICICI (detailed) | `DATE, MODE**, PARTICULARS, DEPOSITS, WITHDRAWALS, BALANCE` — **deposits before withdrawals** | `dd-mm-yyyy` | two columns | S |
| ICICI (other exports) | S No., Value Date, Transaction Date, Cheque Number, Transaction Remarks, Withdrawal, Deposit, Balance; some use `Amount` + `Type DR/CR` | `dd/mm/yyyy` | both styles exist | Ss |
| Axis | `Tran Date, Chq No, Particulars, Debit, Credit, Balance, Init. Br` | `dd-mm-yyyy` | two columns | Ss |
| Kotak | Date, Narration, Chq/Ref No, Withdrawal (Dr), Deposit (Cr), Balance | `dd-mm-yyyy` | two columns, or amount + `(Dr)/(Cr)`; balance may carry `(Cr)` | K |
| PNB (one layout) | `Date, Instrument ID, Amount, Type, Balance, Remarks` — **narration last** | `dd/mm/yyyy` | single amount + `DR/CR` | S |
| PNB (another) | transaction date, cheque no, withdrawal, deposit, balance, narration | `dd-mm-yyyy` | two columns | Ss |
| BoB | Date, Narration, Chq No, Withdrawal (Dr), Deposit (Cr), Balance | `dd-mm-yyyy` | two columns; balance with `Cr`/`Dr` | K |
| Canara | `Date, Particulars, Deposits, Withdrawals, Balance` | `dd-mm-yyyy` (date may sit *inside* the wrapped particulars) | two columns | Ss |
| Union | Date, Transaction Id, Remarks, Amount `(Dr)/(Cr)`, Balance | `dd-mm-yyyy` / `dd/mm/yyyy` | single amount with suffix | K |
| IOB | `Date(Value Date), Particulars, Ref No./Cheque No, Transaction Type, Debit(Rs), Credit(Rs), Balance(Rs)` | `dd-Mon-yy` | two columns, `-` when empty | user file |

**Column-mapping synonyms** (case-insensitive, strip punctuation):

| Field | Synonyms |
|---|---|
| date | date, txn date, tran date, transaction date, posting date |
| valueDate | value date, value dt |
| narration | narration, description, particulars, remarks, transaction remarks, transaction details |
| ref | ref no, ref no/cheque no, chq/ref no, chq no, cheque no, cheque number, instrument id, transaction id, trxn id, reference |
| debit | debit, withdrawal, withdrawals, withdrawal amt, withdrawal (dr), dr amount, debit(rs) |
| credit | credit, deposit, deposits, deposit amt, deposit (cr), cr amount, credit(rs) |
| amount | amount, txn amount, amount(inr) |
| type | type, dr/cr, cr/dr |
| balance | balance, closing balance, running balance, current balance, balance (inr) |

Amount parsing: remove `₹`, `INR`, `Rs`, commas, spaces; read a trailing/leading `Dr|Cr` (with or without brackets); empty, `-` and `0.00` mean "not this column". **Check every row against the running balance** — it settles direction and catches mis-split columns. Some statements are newest-first; detect order from dates and balance.

## 3. Narration shapes by channel and bank

Placeholders: `<REF12>` 12 digits · `<UTR>` · `<NAME>` · `<VPA>` · `<BANK4>` · `<IFSC>` · `<ACCT>` · `<NOTE>`.

### SBI [S]
Description wraps over many short lines; a direction prefix and an account trailer surround the core.
```
TO TRANSFER-UPI/DR/<REF12>/<NAME>/<BANK4>/<VPA part>/<NOTE>--  TRANSFER TO <ACCT>
BY TRANSFER-UPI/CR/<REF12>/<NAME>/<BANK4>/<VPA part>/<NOTE>--  TRANSFER FROM <ACCT>
BY TRANSFER-NEFT*<IFSC>*<UTR>*<NAME>--  TRANSFER FROM <ACCT>
TO TRANSFER-INB IMPS/P2A/<REF12>/<NAME><BANK4>--
BY TRANSFER-INB IMPS<REF12>/<...>
TO TRANSFER-INB <free text>--
ATM WDL-ATM CASH <id> <location>
by debit card-<code><digits> <merchant> <city>--
DEBIT- SMS CHARGES <period>--
CREDIT INTEREST--
DEBIT INTEREST--
```
Card codes also reported: `by debit card-SBIPG`, `-OTHPG`, `-OTHPOS` [Ss]. Union-style/SBI lookalike codes `UPIAR`/`UPIAB` below.

### HDFC [Ss]
Hyphen separated.
```
UPI-<NAME>-<VPA>-<IFSC>-<REF12>-<NOTE>
NEFT CR-<IFSC>-<NAME>-<...>-<UTR>
ACH D- <CREDITOR>-<digits>            (also: ACH D- <CREDITOR> P-<MERCHANT>, ref column 000000_<digits>)
```
Also **[K]**: `NEFT DR-<IFSC>-<NAME>-NETBANK, MUM-<UTR>-<NOTE>`, `IMPS-<REF12>-<NAME>-<BANK4>-<masked acct>-<NOTE>`, `POS <masked card> <MERCHANT>`, `ATW-<masked card>-<id>-<CITY>`, `NWD-…` (other-bank ATM [V]), `EAW-…`, `REV-UPI-…`, `INTEREST PAID TILL dd-MMM-yyyy`, `CHQ PAID-…`, `FT - …`, `.IMPS P2P…CHGS`.

### ICICI [S]
```
VPS/<MERCHANT padded>/<REF12>/<REF12>/<CITY>          debit card at POS
IPS/<MERCHANT>/<REF12>/<REF12>/<...>                  debit card (second network)
VIN/<MERCHANT padded>/<REF12>/<REF12>/                online card (e-commerce)
MMT/IMPS/<REF12>/<REMARK>/<NAME>/<BANK>               IMPS
ACH/<CREDITOR>-<...>/<ref>
<ACCT>:Int.Pd:dd-mm-yyyy to dd-mm-yyyy
<...> CHG/dd-mm-yyyy/<n>+GST
```
Legend printed on the statement: NFS = other-bank ATM cash, VPS/IPS = debit card, INF = internet fund transfer (linked accounts), BIL = bill payment / third-party transfer, plus NEFT, RTGS, MMT = IMPS.
UPI **[K]**: `UPI/<REF12>/<NOTE>/<VPA>/<BANK NAME>/<PSP id>` (newer) or `UPI/<NAME>/<VPA>/<NOTE>/<BANK>/<REF12>/<PSP id>`. Also `BIL/ONL/<ref>/<BILLER>/…`, `BIL/INFT/<ref>/<NOTE>/<NAME>`, `NEFT-<UTR>-<NAME>-…`, `CLG/<NAME>/<cheque>/<BANK>`.

### PNB [S]
```
UPI/<REF12>/P2M/<VPA>/<NAME>
UPI/<REF12>/P2V/<VPA>/<NAME>        (P2V = paid to a VPA; seen for people)
POS <digits> <MERCHANT>, <...>
ATM <id> <REF12> <location> BR
<ACCT>:Int.Pd:dd-mm-yyyy to dd-mm-yyyy
```
Other PNB layouts use `UPI/DR/<REF12>/<NAME>/<BANK4>/<VPA or NOTE>` [Ss]. VPAs wrap across lines.

### Canara [Ss]
```
UPI/DR/<REF12>/<NAME>/<BANK4>/<VPA>/<NOTE> dd-mm-yyyy hh:mm:ss //<PSP txn id>
UPI/CR/<REF12>/<NAME>/<BANK4>/<VPA>/<NOTE> …
… Chq: <number>
```
Wrapping inserts **spaces inside words** (`PAYMEN T`, a name split in two) — compare names with spaces removed.

### Union [Ss]
```
UPIAR/<REF12>/DR/<NAME>/<BANK4>/<VPA or NOTE>
UPIAB/<REF12>/CR/<NAME>/<BANK4>/…
```
Note the order: reference **before** DR/CR.

### Axis [Ss] / [V]
```
UPI/P2M/<REF12>/<NAME>/<NOTE>/<BANK NAME>
UPI/P2A/<REF12>/<NAME>/<NOTE>/<BANK NAME>
```
Codes [V]/[K]: `ATM-CASH/…` or `ATM-CASH-AXIS/…`, `POS/…`, `PUR/…`, `ECOM PUR/…`, `NEFT/<UTR>/<NAME>/<BANK>`, `IMPS/P2A/<REF12>/<NAME>/…`, `ACH-DR-<CREDITOR>-<ref>`, `MOB/…`, `INB/…`, `BRN-CLG-CHQ PAID TO …`, `…:Int.Pd:…`. P2M = merchant, P2A = person/account (inference from samples).

### Kotak
- Codes from Kotak help centre **[O, via search]**: `ATW` Kotak ATM, `ATL` other-bank ATM, `PCD` card swipe, `MB` mobile banking, `IB` net banking, `Int.Pd` savings interest.
- Also [V]: `AP` autopay, `BP` bill pay, `CDM` cash deposit machine, `IMT`.
- UPI [Ss]: `UPI/<NAME>/<REF12>/<NOTE>` with ref column `UPI-<REF12>`; IMPS credit `Recd:IMPS/<REF12>/<NAME>/<BANK4>/…`.
- [K]: `Sent IMPS <REF12>/…`, `NEFT <UTR> <NAME>`, `NACH-DR-<CREDITOR>-<ref>`.

### Bank of Baroda
- [Ss] (2019): `UPI/<REF12>/hh:mm:ss/UPI/<VPA>/<NOTE>` — no DR/CR; contains a time.
- [K]: `NEFT-<UTR>-<NAME>`, `IMPS/P2A/<REF12>/…`, `BY CASH`, `ATM/CASH/…`, `<ACCT>:Int.Pd:…`, `SMS Charges …`.

### IOB — layout confirmed on a real e-statement (29 Nov)
From the user's own file, read locally by the main session; only layout facts were shared.
- Columns: `Date(Value Date) | Particulars | Ref No./Cheque No | Transaction Type | Debit(Rs) | Credit(Rs) | Balance(Rs)`; the header spans **4 text lines**.
- Rows are blocks: date; ref, type and amounts about 4pt lower; value date in brackets about 9pt lower; narration over 2 lines, the second often starting with `/`.
- Dates `dd-Mon-yy`; empty amount `-`; ref like `S` + 8 digits; narration starts (x≈112) left of the `Particulars` word (x≈167).
- Narration shape `UPI/<REF12>/<DR|CR>/ <NAME>/<bank>/<…>`.
- Not known: multi-page behaviour, opening/closing lines, row order, password.

Other shapes, second-hand [Ss]/[K]: `IMPS/<REF12>/…`, `NEFT-<UTR>-<NAME>`, `SBINT…` interest, SMS and minimum-balance charge lines.

### Payments banks (Paytm, Airtel)
No reliable narration samples found. Rely on the generic parser.

### Channels that look similar everywhere [K] unless tagged above

| Channel | Tokens to recognise |
|---|---|
| RTGS | `RTGS/`, `RTGS-`, `RTGS CR/DR` + 22-char UTR |
| Cash withdrawal | `ATM WDL`, `ATM-CASH`, `ATW`, `ATL`, `NWD`, `EAW`, `NFS`, `CASH WDL`, `CWDR`, `SELF` cheque |
| Cash deposit | `CASH DEP`, `CSH DEP`, `BY CASH`, `CDM`, `CAM/` |
| Card | `POS`, `PCD`, `VPS`, `IPS`, `VIN`, `ECOM`, `PUR`, `by debit card` |
| Mandates | `ACH D-`, `ACH DR`, `ACH/`, `ACHDr`, `NACH`, `ECS`, `ACH C-`/`ACH CR` (credits such as dividends) |
| UPI autopay | usually an ordinary UPI line; remark may say `MANDATE`, `AUTOPAY` |
| Interest | `Int.Pd`, `INT PD`, `INTEREST PAID`, `CREDIT INTEREST`, `SBINT`, `INT.CR` |
| Charges | `CHG`, `CHRG`, `CHARGES`, `SMS`, `AMB`, `MIN BAL`, `NON MAINT`, `ANNUAL FEE`, `+GST`, `PENAL` |
| Cheque | `CLG`, `CHQ PAID`, `CHQ DEP`, `CTS`, `MICR`, `I/W CHQ`, `O/W CHQ`, `CHQ RTN` |
| Own transfer | `SELF`, `OWN A/C`, the account holder's own name, sweep (`SWEEP`, `MOD`, `TRF TO FD`) |
| Reversal | `REV`, `REVERSAL`, `RVSL`, `REFUND`, `RFND`, `RETURN`, `RTN` |

## 4. Parsing guidance (bank-agnostic first)

### 4.1 Pre-processing
1. Join wrapped lines. Keep **two** forms: `spaced` (joined with a space) and `tight` (joined with nothing). If the PDF broke a line at the column edge, `tight` is right; use item x-extent (line reaches the right edge) to decide.
2. Collapse runs of spaces; trim trailing `-`, `/`, `*`.
3. Strip bank wrappers before channel detection:
```ts
const PREFIX  = /^(?:(?:TO|BY)\s+TRANSFER\s*-\s*|(?:MB|IB|INB|MOB)[:\/ -]+(?=UPI|IMPS|NEFT|RTGS))/i;
const TRAILER = /\s*-*\s*TRANSFER\s+(?:TO|FROM)\s+\d{6,}.*$/i;
```
4. Keep the original string for display and the dedupe key.

### 4.2 Channel detection (first match wins)

Order matters: a reversal or charge line often contains `UPI`/`ATM`.

```ts
const RULES: [Channel | 'REVERSAL_FLAG', RegExp][] = [
  // flag first, then continue to find the underlying channel
  ['REVERSAL_FLAG', /\b(REV|REVERSAL|RVSL|REFUND|RFND|RETURN|RTN)\b|^REV-/i],
  ['CHARGES',  /\b(CHGS?|CHRGS?|CHARGES?|FEE|PENALTY|PENAL|AMB|MIN\s?BAL)\b|\+\s?GST|\bGST\b/i],
  ['INTEREST', /Int\.?\s?Pd|INT(EREST)?[\s.]*(PAID|CREDIT|CR\b)|CREDIT INTEREST|DEBIT INTEREST|\bSBINT\b/i],
  ['CASH_DEPOSIT', /\b(CASH|CSH)\s?DEP|\bBY\s+CASH\b|\bCDM\b|^CAM\//i],
  ['ATM',      /\bATM\b|\b(ATW|ATL|NWD|EAW)\b|\bNFS\b|CASH\s?(WDL|WITHDRAWAL)|\bCWDR\b/i],
  ['NACH',     /^(ACH|NACH|ECS)\b|\bACH\s?(D|DR|C|CR)\b|ACH\//i],
  ['UPI',      /\bUPI(AR|AB)?\b/i],
  ['IMPS',     /\bIMPS(?![A-Z])|\bMMT\//i],
  ['NEFT',     /\bNEFT\b/i],
  ['RTGS',     /\bRTGS\b/i],
  ['POS',      /\b(POS|PCD|VPS|IPS|VIN|ECOM|PUR)\b|debit card/i],
  ['CHEQUE',   /\b(CLG|CHQ|CTS|MICR|CHEQUE)\b/i],
  ['TRANSFER', /\b(SELF|OWN\s?A\/?C|SWEEP|TRF|TRANSFER|INF|FT)\b/i],
];
```
These rules were checked against `tests/fixtures/narrations.json` and both synthetic statements (channel detection only; the segment and merchant logic below is untested).

Caveats: apply CHARGES only to **debits or reversals** and never when a UPI payee segment exists (a UPI note can say "fee"). Same for `RETURN`/`REFUND` inside a UPI remark — flag it, don't change the channel. Don't match bare `SMS`/`ATM` inside names; use word boundaries.

### 4.3 Segment classification (the core idea)

Split the core on the dominant delimiter (`/`, `*`, or `-`), then label each segment by shape:

```ts
const SEG = {
  direction: /^(DR|CR)$/i,
  p2x:       /^P2[AMPV]$/i,
  rrn:       /^\d{12}$/,
  utr:       /^[A-Z]{4}[A-Z0-9]?\d{9,18}$/,          // 14–22 chars
  ifsc:      /^[A-Z]{4}0[A-Z0-9]{6}$/,
  bank4:     /^(SBIN|HDFC|ICIC|UTIB|KKBK|PUNB|BARB|CNRB|UBIN|IOBA|IDIB|BKID|CBIN|MAHB|UCBA|PSIB|YESB|IDFB|INDB|FDRL|KVBL|CIUB|TMBL|SIBL|KARB|DBSS|SCBL|HSBC|CITI|RATN|AUBL|ESFB|UJVN|PYTM|AIRP|IPOS|FINO|JIOP)$/i,
  vpa:       /^[a-z0-9._-]{2,}@[a-z][a-z0-9]*$/i,    // truncated suffixes still match
  time:      /^\d{2}:\d{2}(:\d{2})?$/,
  date:      /^\d{2}[-\/]\d{2}[-\/]\d{2,4}$/,
  maskedAcc: /^[Xx*]+\d{2,6}$/,
  filler:    /^(UPI|NA|N\/A|-|NO REMARKS?)?$/i,
};
```
Then:
- **name** = first remaining segment containing letters (after removing direction/ref/p2x/time).
- **note** = last remaining non-filler segment after the name that is not bank/VPA/IFSC/PSP id (a long hex/alphanumeric token ≥ 20 chars).
- Hyphen layouts: VPAs and names can themselves contain `-`. Find the VPA and the 12-digit ref first, then name = text between `UPI-` and the VPA; if the VPA's local part contains a hyphen, re-join the pieces that precede `@`.
- A VPA is reported only if it contains `@`. A truncated local part without `@` is not a VPA.
- `ref`: prefer the narration's RRN/UTR; else the statement's ref column.
- `direction`: **the amount column/balance wins** over `DR/CR` text.
- `confidence`: low if no channel, no name for a payee channel, or leftover unlabelled segments ≥ 2 → on-device Nano fallback.

Core extractors:
```ts
const RRN  = /(?<!\d)\d{12}(?!\d)/;
const IFSC = /\b[A-Z]{4}0[A-Z0-9]{6}\b/;
const VPA  = /[a-z0-9._]+(?:-[a-z0-9._]+)*@[a-z][a-z0-9]*/i;
const NEFT_STAR  = /NEFT\*([A-Z]{4}0[A-Z0-9]{6})\*([A-Z0-9]+)\*(.+)/i;
const INT_PERIOD = /Int\.?\s?Pd:?\s*(\d{2}-\d{2}-\d{4})\s*to\s*(\d{2}-\d{2}-\d{4})/i;
const MANDATE    = /^(?:ACH|NACH|ECS)(?:\s?(?:D|DR|C|CR))?[\s\/-]+(.+?)(?:[\s\/-]+([A-Z]*\d{6,}))?$/i;
const CARD       = /^(?:POS|PCD|VPS|IPS|VIN|PUR|ECOM PUR)[\s\/]+(?:[\dXx*]{6,}[\s\/]+)?(.+)$/i;
```

### 4.4 Merchant vs person

Score in this order; stop at the first hit. **When unsure return `unknown`** (treated as a person: never sent to cloud).

| # | Signal | Result |
|---|---|---|
| 1 | User rule for this payee | as ruled |
| 2 | `P2M` segment | merchant |
| 3 | VPA matches a merchant pattern (below) | merchant |
| 4 | Name or VPA matches the seed dictionary | merchant |
| 5 | Business token in name | merchant |
| 6 | Honorific/relationship prefix (`MR`, `MRS`, `MS`, `SHRI`, `SMT`, `KUMARI`, `S/O`, `D/O`, `W/O`) without a business token | person |
| 7 | VPA local part is a 10-digit mobile (`^[6-9]\d{9}(-\d+)?$`) | person |
| 8 | 2–4 alphabetic words, none a business token, and a personal-bank VPA (`@ok*`, `@ybl`, `@ibl`, `@axl`, `@paytm`, `@upi`, `@apl`) or a `P2A`/`P2P` segment | person |
| 9 | anything else (single word, truncated, no VPA) | unknown |

```ts
const MERCHANT_VPA = [
  /^paytmqr/i, /^paytm-\d+/i, /^q\d{6,}@ybl$/i, /^bharatpe/i, /@(?:yesbankltd|fbpe)$/i,
  /razorpay|rzp\b|@rz/i, /^gpay-\d+@ok/i, /^vyapar\./i, /@ok(biz)\w*$/i, /^(?:ppe|pinelabs|payu|cashfree|ccavenue|billdesk|eazypay|msmepay|mswipe|ezetap)/i,
  /\.(?:rzp|payu|cf)@/i, /@(?:hdfcbankbd|icicibd|axisbd)$/i,
];
const BUSINESS = /\b(LTD|LIMITED|PVT|PRIVATE|LLP|INC|CORP|STORES?|MART|SUPER\s?MARKET|TRADERS?|TRADING|ENTERPRISES?|AGENC(Y|IES)|DISTRIBUTORS?|INDUSTRIES|SERVICES?|SOLUTIONS|TECHNOLOGIES|HOTEL|RESTAURANT|CAFE|DHABA|BAKERY|SWEETS|FOODS?|KITCHEN|CATERERS|TEA|COFFEE|MEDICALS?|PHARMA(CY)?|CHEMISTS?|HOSPITAL|CLINIC|DIAGNOSTICS|LABS?|PETROL|FUELS?|FILLING\s?STATION|AUTOMOBILES|MOTORS|GARAGE|TEXTILES?|SILKS?|JEWELL?ERS?|FASHIONS?|FOOTWEAR|ELECTRICALS?|ELECTRONICS|HARDWARE|MOBILES?|COMMUNICATIONS?|PROVISIONS?|KIRANA|DAIRY|MILK|FRUITS?|VEGETABLES?|SALON|PARLOU?R|TAILORS?|LAUNDRY|XEROX|STATIONERY|BOOKS?|TRAVELS|TOURS|LODGE|SCHOOL|COLLEGE|UNIVERSITY|ACADEMY|INSTITUTE|TRUST|BOARD|CORPORATION|FINANCE|INSURANCE|MUTUAL\s?FUND|BANK|GYM|FITNESS|CINEMAS?)\b/i;
```
VPA patterns come from [K] and the task's examples; they are heuristics. `@ybl`, `@paytm`, `@ok…` alone say **nothing** — people and shops both use them. Truncated names drop business tokens (`… STOR`), so also accept prefixes of length ≥ 4 for the final word (`STOR`, `TRAD`, `ENTERP`, `MEDIC`).

**Privacy note:** only `merchant` payees may reach cloud fallback. A false "merchant" leaks a person's name, so keep rule 5 strict (a surname such as "Bank" or "Mills" is a risk): require a business token **and** no honorific, and drop 10-digit numbers from any text sent out.

### 4.5 Dedupe, refunds, self-transfers
- Dedupe key per the plan: `date + amount + direction + (ref || normalised narration)`. Keep the running balance as a tie-breaker (two identical ₹10 teas on one day are both real).
- Refund/reversal: credit with the same ref or same payee and amount within ~15 days of a debit → net it against the original category.
- Self-transfer: payee name equals the statement holder's name, `SELF`/`OWN`, or a VPA the user confirms. Name match alone should *ask*, not assume.

## 5. Seed merchant dictionary (~330 names)

Format: `Category (type): Display name [match aliases]`. Match on the normalised name or VPA (uppercase, strip spaces and punctuation); use word boundaries for aliases under 5 characters. Order matters: test longer names first (`SWIGGY INSTAMART` before `SWIGGY`, `AMAZON PAY`/`PRIME VIDEO` before `AMAZON`, `UBER EATS` before `UBER`). Categories are suggestions for the main chat to rename. Compiled from **[K]**.

- **Food delivery & dining** (expense): Swiggy [BUNDL TECHNOLOGIES], Zomato [ETERNAL], EatSure [REBEL FOODS], Domino's [JUBILANT FOODWORKS|DOMINOS], Pizza Hut, McDonald's [HARDCASTLE|MCDONALDS], KFC [DEVYANI], Burger King [RESTAURANT BRANDS ASIA], Subway, Starbucks [TATA STARBUCKS], Café Coffee Day [CCD|COFFEE DAY], Chai Point, Chaayos [SUNSHINE TEAHOUSE], Haldiram's, Bikanervala, Barbeque Nation, Wow Momo, Behrouz Biryani, Faasos, Saravana Bhavan, A2B [ADYAR ANANDA BHAVAN], Baskin Robbins, Naturals Ice Cream, Amul Parlour, Box8, Biryani By Kilo, Taco Bell, Third Wave Coffee, Blue Tokai
- **Groceries & quick commerce** (expense): Blinkit [GROFERS], Zepto [KIRANAKART], Swiggy Instamart [INSTAMART], BigBasket [INNOVATIVE RETAIL|SUPERMARKET GROCERY SUPPLIES], BB Now, Flipkart Minutes, JioMart, DMart [AVENUE SUPERMARTS], Reliance Fresh [RELIANCE SMART], More Supermarket [MORE RETAIL], Spencer's, Star Bazaar, Nature's Basket, Ratnadeep, Nilgiris, Pazhamudir, Heritage Fresh, Country Delight, Milkbasket, Mother Dairy, Aavin, Nandini, Licious [DELIGHTFUL GOURMET], FreshToHome, Otipy, DealShare, Vishal Mega Mart, Easyday
- **Shopping** (expense): Amazon [AMAZON SELLER SERVICES], Flipkart, Myntra, Ajio, Meesho [FASHNEAR], Nykaa [FSN E-COMMERCE], Tata Cliq, Snapdeal, Shopsy, FirstCry [BRAINBEES], Lenskart, Croma [INFINITI RETAIL], Reliance Digital, Vijay Sales, Decathlon, IKEA, Pepperfry, Urban Ladder, Westside [TRENT], Zudio, Pantaloons, Max Fashion, Lifestyle, Shoppers Stop, H&M, Zara, Uniqlo, Bata, Titan, Tanishq, Pothys, Chennai Silks, Kalyan Jewellers, Mamaearth, boAt, Apple Store, Samsung Store
- **Transport** (expense): Uber, Ola [ANI TECHNOLOGIES|OLACABS], Rapido [ROPPEN], Namma Yatri, BluSmart, Chennai Metro [CMRL], Delhi Metro [DMRC], BMRCL [NAMMA METRO], Mumbai Metro, Hyderabad Metro, MTC, BMTC, BEST, FASTag [NETC|PAYTM FASTAG], Park+, Yulu, Zoomcar, Revv
- **Fuel** (expense): Indian Oil [IOCL|INDIANOIL], Bharat Petroleum [BPCL], Hindustan Petroleum [HPCL], Shell, Nayara, Jio-bp, Ather Grid
- **Travel** (expense): IRCTC, redBus, AbhiBus, MakeMyTrip, Goibibo, Cleartrip, Yatra, EaseMyTrip, ixigo, IndiGo [INTERGLOBE], Air India, Akasa Air, SpiceJet, OYO, Treebo, FabHotels, Airbnb, Booking.com, Agoda, TNSTC, KSRTC, SETC, ConfirmTkt
- **Mobile & internet** (expense): Airtel [BHARTI AIRTEL], Jio [RELIANCE JIO|JIO PREPAID], Vi [VODAFONE IDEA], BSNL, ACT Fibernet [ATRIA CONVERGENCE], Hathway, Excitel, Airtel Xstream, JioFiber, Tata Play [TATA SKY], Dish TV, Sun Direct
- **Utilities** (expense): TANGEDCO [TNEB|TNPDCL], BESCOM, MSEDCL [MAHAVITARAN], BSES [BSES RAJDHANI|BSES YAMUNA], Tata Power, Adani Electricity, TSSPDCL, APSPDCL, KSEB, UPPCL, PSPCL, WBSEDCL, CESC, Torrent Power, Indane, HP Gas, Bharat Gas, Mahanagar Gas [MGL], IGL [INDRAPRASTHA GAS], Adani Gas, CMWSSB [METRO WATER], BWSSB, Delhi Jal Board
- **Bill apps** (expense, ambiguous — ask): BBPS, CRED [DREAMPLUG], Paytm Bill, PhonePe Recharge, Amazon Pay, MobiKwik, Freecharge, BillDesk
- **Entertainment & subscriptions** (expense): Netflix, Prime Video [AMAZON PRIME], JioHotstar [HOTSTAR], SonyLIV, ZEE5, Sun NXT, Aha, YouTube Premium [GOOGLE YOUTUBE], Spotify, JioSaavn, Gaana, Apple Services [APPLE.COM/BILL], Google Play [PLAYSTORE], Google One, BookMyShow [BIGTREE], PVR INOX, Cinepolis, AGS Cinemas, Steam, PlayStation, Xbox, Audible, Kindle
- **Software & work** (expense): Microsoft, Adobe, OpenAI [CHATGPT], Anthropic, GitHub, Notion, Canva, LinkedIn, Dropbox, Zoom, Hostinger, GoDaddy
- **Health** (expense): Apollo Pharmacy [APOLLO], MedPlus, PharmEasy [AXELIA], Tata 1mg [1MG], Netmeds, Wellness Forever, Apollo Hospitals, Fortis, Manipal Hospitals, MIOT, Dr Lal PathLabs, Thyrocare, Metropolis, Practo, Cult.fit [CUREFIT], Gold's Gym, Anytime Fitness
- **Education** (expense): Udemy, Coursera, Unacademy [SORTING HAT], BYJU'S [THINK AND LEARN], PhysicsWallah, upGrad, Scaler [INTERVIEWBIT], Vedantu, Duolingo, Simplilearn, NPTEL, Sapna Book House, Crossword
- **Personal & home services** (expense): Urban Company [URBANCLAP], Naturals Salon, Green Trends, Lakme Salon, Jawed Habib, UClean, NoBroker, Porter, Dunzo, Blue Dart, DTDC, India Post, Delhivery
- **Insurance** (expense): LIC [LIFE INSURANCE CORP], HDFC Life, ICICI Prudential Life, SBI Life, Max Life [AXIS MAX], Tata AIA, Star Health, Niva Bupa, Care Health, ACKO, Digit [GO DIGIT], HDFC Ergo, ICICI Lombard, Policybazaar
- **Investments** (savings): Zerodha, Groww [NEXTBILLION], Upstox [RKSV], Angel One, Kuvera, INDmoney, Paytm Money, ET Money, Coin by Zerodha, Indian Clearing Corp [ICCL], NSE Clearing [NSCCL], BSE StAR MF [BSE LIMITED], MF Utilities, CAMS, KFintech, SBI Mutual Fund, HDFC Mutual Fund, ICICI Prudential MF, Nippon India MF, Axis MF, Parag Parikh [PPFAS], Mirae Asset, UTI MF, NPS Trust [PROTEAN|NSDL NPS], PPF
- **Loans & credit** (transfer/expense — ask): Bajaj Finance [BAJAJ FIN], HDB Financial, Tata Capital, Home Credit, Muthoot Finance, Manappuram, Shriram Finance, LazyPay, Simpl [GETSIMPL], Slice, KreditBee, MoneyView, SBI Card [SBICARD], HDFC Credit Card, ICICI Credit Card, Axis Credit Card
- **Government & fees** (expense): Income Tax [CBDT|ITDTAX], GST, Passport Seva, Parivahan [VAHAN|SARATHI], e-Challan, Municipal Corporation [GCC|BBMP|MCD]
- **Donations** (expense): GiveIndia, Ketto, Milaap, PM CARES, Akshaya Patra, CRY

Aggregators (Razorpay, PayU, Cashfree, PhonePe/Paytm/BharatPe QR) are **payment rails, not categories**: mark as merchant, category unknown.

## 6. Sources
- RBI narration circular — https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=11009 [O]
- NPCI UPI Circular 43 — https://www.npci.org.in/PDF/npci/upi/circular/2018/UPI%20-%20Circular%20No.43.pdf [Ss]
- HDFC statement download blog — https://www.hdfc.bank.in/blogs/digital-banking/download-account-statement-via-netbanking [O, via search]
- IOB mobile banking manual — https://www.iob.bank.in/en/user-manual-mobile-banking [O, via search]
- Kotak transaction codes — https://www.kotak.bank.in/en/help-center/bank-account/debit-card-and-atm/issue-with-debit-card-and-recent-atm-transaction/i-want-to-know-details-of-a-transaction.html [O, via search]
- Juspay ACH references — https://docs.juspay.io/lotuspay/web/nach-debit-flow/ach-debit-customer-bank-statement-references [V]
- StatementFlow codes — https://statementflow.io/indian-bank-statement-narration-codes [V]
- StatementDock abbreviations — https://statementdock.com/blog/bank-statement-abbreviations [V]
- ClearTax password pages — https://cleartax.in/s/sbi-statement-password and siblings [V]
- Public samples read as masked shapes: SBI (court filing; a vendor sample report), PNB (court filing), ICICI (court filing). URLs are deliberately not listed because those files contain real people's data. [S]

## 7. PDF statement layouts and parser results (29 Nov 2026)

Evidence: **M** measured on a public real statement (text positions read with all values masked) ·
**U** the user's own file (layout facts only) · **R** read from an open-source parser's code
([akhilnarang/bank-statement-parser](https://github.com/akhilnarang/bank-statement-parser), not run) ·
**G** guess from search summaries or background knowledge. Measured samples are older downloads
(roughly 2017–2025); banks change layouts, so keep the parser tolerant. "?" = not known.

### 7.1 Table shape

| Bank / layout | Ev. | Header words (⏎ = wraps) | Date | Amounts / empty cell |
|---|---|---|---|---|
| IOB e-statement | U | Date(Value ⏎ Date) · Particulars · Ref No. ⏎ /Cheque No · Transaction ⏎ Type · Debit(Rs) · Credit(Rs) · Balance(Rs) | `dd-Mon-yy` | two columns, `-` |
| SBI net banking | M | Txn Date · Value ⏎ Date · Description · Ref No./Cheque ⏎ No. · Debit · Credit · Balance | `d Mon yyyy`, often **split into `dd Mon` ⏎ `yyyy`** when the cell is narrow | two columns, blank |
| SBI YONO "Statement of Account" | R | Txn Date, Value Date, Description, Chq/Ref, Debit, Credit, Balance, but **only "Balance" is in the text layer** | `dd/mm/yyyy` | two columns, `-` |
| SBI monthly e-statement | R | Date · Transaction Reference · Ref.No./Chq.No. · Credit · Debit · Balance (**credit first**) | `dd-mm-yy` | two columns, `0` |
| HDFC net banking | M | Date · Narration · Chq./Ref.No. · Value Dt · Withdrawal Amt. · Deposit Amt. · Closing Balance | `dd/mm/yy` | two columns, blank |
| HDFC variants | R | same words; some PDFs collapse spaces (`WithdrawalAmt`); one puts all rows of a page in one table cell | `dd/mm/yyyy` or `yy` | `0.00` or blank |
| ICICI detailed | M | DATE · MODE** · PARTICULARS · **DEPOSITS · WITHDRAWALS** · BALANCE | `dd-mm-yyyy` | two columns, blank |
| Axis | M | Tran Date · Chq No · Particulars · Debit · Credit · Balance · Init. ⏎ Br | `dd-mm-yyyy` | two columns, blank; no digit grouping |
| Kotak | R | # · Date · Description · Chq/Ref. No. · Withdrawal (Dr.) · Deposit (Cr.) · Balance | `dd Mon yyyy` | two columns, blank (`-` in the opening row) |
| PNB e-passbook | M | Date · Instrument ID · Amount · Type · Balance · Remarks | `dd/mm/yyyy` | single amount + `DR/CR` column |
| PNB-looking net banking | M (bank unconfirmed) | Transaction ⏎ Date · Cheque ⏎ Number · Withdrawal · Deposit · Balance · Narration | `dd/mm/yyyy` | two columns; balance `Cr.` |
| Union | M | S.No · Date · Transaction Id · Remarks · Amount(Rs.) · Balance(Rs.) | `dd/mm/yyyy` | single amount with `(Dr)`/`(Cr)` |
| Union variant | R | SI · Date · Particulars · Chq Num · Withdrawal · Deposit · Balance | `dd-mm-yyyy` | two columns; balance `Cr`/`Dr` |
| Bank of Baroda branch print-out | M | DATE · PARTICULARS · CHQ.NO. · WITHDRAWALS · DEPOSITS · BALANCE between dashed rules | `dd-mm-yy` | two columns, blank. **bob World / net-banking layout: ?** |
| Canara e-passbook | G | Date · Particulars · Deposits · Withdrawals · Balance | `dd-mm-yyyy` | two columns |
| IDFC FIRST | R | Date and ⏎ Time · Value Date · Transaction Details · Ref/Cheque No. · Withdrawals (INR) · Deposits (INR) · Balance (INR) | `dd Mon yy` ⏎ `HH:MM` | blank; balance ` CR` |
| Federal | G | Date · Value Date · Particulars · Tran Type · Cheque Details · Withdrawals · Deposits · Balance · DR/CR | `dd-MON-yyyy` | `0.00` assumed |

The value date is bracketed under the date for IOB, a separate column for SBI, HDFC, IDFC and
Federal, and absent elsewhere.

### 7.2 Row and page behaviour

| Bank | Row shape / narration wrap | Opening, closing, totals | Page furniture | Order | Password (§2.1; vendor claims unless noted) |
|---|---|---|---|---|---|
| IOB | block, ~9pt pitch, starts left of header | ? | ? | ? | customer ID + mobile digits |
| SBI | 2–5 lines at 9pt from the date line; `TRANSFER TO <acct>` in the ref column | "Balance as on …" in the account block | header every page; computer-generated footer | oldest first | conflicting (mobile / DOB combinations) |
| SBI YONO | multi-line cell | "Brought Forward … Closing Balance" summary | ? | table order | same |
| HDFC | date line, then wrap lines **~17pt** below; starts left of "Narration" | "STATEMENT SUMMARY :-" with opening, counts, closing | **table header on page 1 only**; account block and footer repeat; page 638×842 | oldest first | customer ID [O] |
| ICICI | narration **centred** on the date line (about ±5pt) | B/F row, TOTAL, legend; summary table *before* the header | header on pages with rows | oldest first | name + DOB |
| Axis | **first narration line ~9pt above** the date line, second on it; starts far left of "Particulars" | OPENING BALANCE, TRANSACTION TOTAL, CLOSING BALANCE | **header on page 1 only** in 2-page samples | oldest first | name + DOB / customer ID |
| Kotak | multi-line cell | Opening Balance row; Account Summary table | ? | table order | DOB or CRN |
| PNB e-passbook | wrap 9pt below, **centred** under "Remarks" | none seen | header page 1 only (2-page sample) | **newest first** | DOB |
| Union | second line 9pt below, starts under "Transaction Id", left of "Remarks" | Closing Balance line | **landscape, /Rotate 180**; 2 cover pages; header repeats | **newest first** | name + DOB |
| BoB print-out | second particulars line **~23pt** below; some samples put text above the date line | B/F, Page Total, Grand Total | header on every page, or every 3rd | oldest first | name + DOB |
| Canara | multi-line block with a timestamp and `Chq:` inside (G) | opening/closing lines (G) | ? | ? | ? |
| IDFC | multi-line cell | summary table before the rows | page 1 header may be garbled | table order | name + DOB |
| Federal | ? | ? | ? | ? | name + DOB (conflicting) |

### 7.3 Parser results on public real statements (counts only, `src/ingest` as of 29 Nov)

| Layout | Rows read | Verdict |
|---|---|---|
| HDFC ×5 | 10, 22, 40, 55 and 350 rows; dated lines matched, balances chain | rows right, but **about a third to half of narration pieces dropped** (11/33, 32/72, 282/654 in the three counted) |
| ICICI | 34 rows, balances chain 33/33 | rows right; 3 of 60 text pieces not found |
| Axis ×3 | 24, 6, 2 rows (all dated lines) | rows right; narration text missing or mixed between rows (3 empty narrations in one file) |
| PNB e-passbook | 15/15 | right |
| Union | 84 rows, balances chain 83/83 | rows right; 22 of 106 narration pieces dropped |
| SBI ×3 | **0 of ~16, 23 of ~127, 41 of ~98** | fails, split dates (expected counts estimated from the balance column) |
| BoB print-outs ×4 | 22, 21 (balances broken), 0, 0 | mostly fails (old layout, low priority) |
| BoB ledger reports ×2 | no header / 0 | fails (not customer statements) |
| Two unidentified layouts | 139 rows with no balance; 78 with broken balances | not diagnosed (one is grouped by category with per-group totals) |

### 7.4 Synthetic PDFs: failures and the layout fact behind each

`npx tsx scripts/check-bank-pdfs.ts` (values = date, amount, direction, balance).

| PDF | Result | Layout fact → suggested fix (`pdfLayout.ts` / `table.ts`) |
|---|---|---|
| sbi | 92/276 rows | `dd Mon` and `yyyy` on separate lines → join them in the date column before testing `dated` |
| sbi-yono (R) | no table | only "Balance" in the header → infer columns from date/amount x-positions, direction from the balance |
| idfc (R) | no table | "Date and Time" unknown → add synonyms |
| hdfc, hdfc-locked | rows ok, narration 19/276 | wrap line 17pt below, `ROW_GAP` is 16. A copy with 20 gives 275/276 and loses no text on the real files tried |
| axis | rows ok, narration 4/276 | first line 9pt above the date, `ABOVE` is 6 |
| bob | rows ok, narration 12/276 | second line 23pt below |
| union | rows ok, narration 122/276 | short second line is nearer "Transaction Id" than "Remarks" and lands in `ref` → a continuation piece starting at the same x as the first narration line belongs to the narration |
| canara (G) | rows ok, narration 27/276 | lines well above the date line |
| iob | 275/276 | a wrapped line that begins with a date, left of the header word, goes to the date column → same x-alignment rule |
| icici, kotak (R), pnb, federal (G) | pass | |

**Do not just raise the constants.** Tried on a copy: `ROW_GAP=25` fixes bob but loses a row in icici
(and one in two real Axis files); `ABOVE=10` fixes canara but drops icici to 232/276 narrations, and
axis only reaches 51/276. Derive both **per document**: measure the pitch between narration lines and
between dated lines, and attach each undated line to a dated row using the statement's own pattern
(text above the date, centred, or below).

### 7.5 Header words missing from `SYNONYMS`

| Field | Add |
|---|---|
| date | `date and time`, `date time`, `post date`, `txn posted date`, `entry date` |
| valueDate | `val date` |
| narration | `transaction description`, `tran particulars`, `transaction particulars` |
| ref | `ref cheque no`, `cheque details`, `cheque no reference no`, `tran id`, `utr number`, `instr id` |
| debit / credit | `debits` / `credits` |
| type | `tran type` only with care: Federal-style files use it for the channel (`TFR`) and `dr cr` for the **balance** sign |

A combined header such as `Withdrawal (DR) / Deposit (CR)` currently maps to `debit`; it should map to
`amount`.
