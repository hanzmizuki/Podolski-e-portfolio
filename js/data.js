/* ==========================================================
   EDITABLE CONTENT
   Update the data below. Leave a field as "" (empty) and the
   page will automatically show "To be added", "Video coming
   soon" or "Repository link coming soon".
   Video links can be any normal YouTube link, e.g.
   https://www.youtube.com/watch?v=VIDEO_ID or https://youtu.be/VIDEO_ID
   ========================================================== */

/* ---------- EDIT: Group members ---------- */
const members = [
  {
    name: "Harith",
    matric: "A211140",
    role: "Project Manager & GitHub Coordinator",
    completed: "Created the GitHub repository and organised the initial project structure.",
    proposed: "Coordinate group tasks, manage code integration and oversee e-Portfolio deployment."
  },
  {
    name: "Farihin",
    matric: "A211017",
    role: "Security Operations Centre (SOC) Analyst",
    completed: "",
    proposed: "Monitor security logs, investigate suspicious activities and document security findings."
  },
  {
    name: "Adam",
    matric: "A211176",
    role: "Application Developer",
    completed: "",
    proposed: "Develop application features, implement security fixes and demonstrate code changes."
  },
  {
    name: "Luqman",
    matric: "A212247",
    role: "Security Tester & Documentation Coordinator",
    completed: "",
    proposed: "Test vulnerabilities and fixes, record test results and prepare documentation and demonstration videos."
  }
];

/* ---------- EDIT: Main project ---------- */
const project = {
  name: "LogiSupply Global IoT Supply Chain & Warehouse Vault",
  problem: "LogiSupply's warehouse microservices (Java/C++) contained six exploitable flaws spanning input validation, cryptography, error handling and API security, as assigned in Case Study 5.",
  description: "Our group audited and remediated all six flaws using a shared Java/C++ warehouse server, demonstrating each live exploit against the vulnerable build and verifying the fix in the secure build.",
  video: "",
  repo: "",
  reflection: "This project helped us move from reading about vulnerabilities in theory to actually exploiting and fixing them in a running system. Seeing a predicted session token or a crashed server firsthand made the impact of each flaw much clearer than the case study description alone."
};

/* ---------- EDIT: Vulnerability solution cases ----------
   owasp          → the OWASP Top 10 ID this case belongs to, e.g. "A05" (see list below), or "" if unsure
   language       → shown above the code, e.g. "PHP", "JavaScript", "Python"
   vulnerableCode → the original, unsafe code
   fixedCode      → the same code after your fix (changed lines are highlighted automatically)

   Write code between backticks ` ` so it can span several lines. Example:
     vulnerableCode: `
$sql = "SELECT * FROM users WHERE username = '$user'";
$result = mysqli_query($conn, $sql);`,
     fixedCode: `
$stmt = $conn->prepare("SELECT * FROM users WHERE username = ?");
$stmt->bind_param("s", $user);
$stmt->execute();`,
   ---------------------------------------------------------- */
const cases = [
  { /*Flaw 1*/
    title: "Regular Expression Denial of Service (ReDoS)", owasp: "A06",
    description: "The C++ SKU validator uses the regex ^([a-zA-Z0-9]+)+$, whose nested quantifiers have no length cap and no timeout. A crafted SKU of many letters ending in one non-matching character (e.g. \"AAAA...A!\") forces std::regex into catastrophic backtracking — the matching time roughly doubles per extra character — pinning the CPU and denying service (ReDoS).",
    fix: "The nested quantifier was replaced with a single bounded pattern ^[A-Za-z0-9]{1,32}$ (linear, no ambiguity), and the input length is capped before matching, so over-long untrusted input never reaches the regex engine at all.",
    video: "",
    repo: "https://github.com/hanzmizuki/logisupply-podolski/tree/fix-redos",
    before: "A 40-character almost-matching SKU took over 5 seconds to validate — a single request pinned the parser service. The parse time doubled with each extra character.",
    after: "The same payload, even at 1,000,000 characters, is rejected in about 0 ms. The length guard and bounded pattern leave no backtracking to exploit.",
    reflection: "This flaw showed that a small, innocent-looking regex can be a denial-of-service vector. Bounding both the pattern and the input length was more reliable than trying to make the original pattern 'safe'.",
    language: "C++",
    vulnerableCode: `// Flaw 1: nested quantifiers, no length cap -> catastrophic backtracking (ReDoS)
static const std::regex SKU_REGEX("^([a-zA-Z0-9]+)+$");

double validateSku(const std::string& sku, bool& matched) {
    auto start = std::chrono::steady_clock::now();
    matched = std::regex_match(sku, SKU_REGEX);   // "AAAA...A!" pins the CPU
    auto end = std::chrono::steady_clock::now();
    return std::chrono::duration<double, std::milli>(end - start).count();
}`,
    fixedCode: `// Flaw 1 - FIXED: bounded pattern + length guard -> linear time
static const size_t MAX_SKU_LEN = 32;
static const std::regex SKU_REGEX("^[A-Za-z0-9]{1,32}$");   // single bounded quantifier

double validateSku(const std::string& sku, bool& matched) {
    auto start = std::chrono::steady_clock::now();
    if (sku.size() > MAX_SKU_LEN) {        // reject over-long input before the regex runs
        matched = false;
    } else {
        matched = std::regex_match(sku, SKU_REGEX);
    }
    auto end = std::chrono::steady_clock::now();
    return std::chrono::duration<double, std::milli>(end - start).count();
}`
  },
    { /*Flaw 2*/
    title: "Weak PRNG for Session Keys", owasp: "A04",
    description: "Session keys and reset tokens were generated with java.util.Random, seeded by the server's start time. Since the seed is just a timestamp, an attacker can brute-force it and predict every future token.",
    fix: "Session keys are now generated with java.security.SecureRandom, which draws entropy from the operating system instead of a guessable seed. The token length was also increased from 128 bits to 256 bits for additional hardening.",
    video: "",
    repo: "https://github.com/hanzmizuki/logisupply-podolski/tree/fix-weak-token",
    before: "Captured one token, brute-forced the seed in under a second (3,601 candidates), and used a forged token to access a protected endpoint without logging in.",
    after: "The same exploit against the fixed server found no matching seed, even with the search window widened to ~1,000 days. A forged token was correctly rejected.",
    reflection: "Watching the exploit print the victim's exact token made the risk real, not just theoretical. We only trusted the fix once the same attack script failed against it.",
    language: "C++ / Java",
    vulnerableCode: `static final long PRNG_SEED = System.currentTimeMillis() / 1000;   // predictable seed
static final Random weak = new Random(PRNG_SEED);                  // NOT SecureRandom

static synchronized String weakToken() {
    StringBuilder sb = new StringBuilder();
    for (int i = 0; i < 4; i++)
        sb.append(String.format("%08x", weak.nextInt() & 0x7fffffff));
    return sb.toString();   // 32 hex chars, but fully predictable
}`,
    fixedCode: `static final SecureRandom secure = new SecureRandom();   // OS-backed CSPRNG, not seeded by us

static synchronized String weakToken() {
    byte[] buf = new byte[32];                            // 256 bits
    secure.nextBytes(buf);
    StringBuilder sb = new StringBuilder();
    for (byte b : buf) sb.append(String.format("%02x", b));
    return sb.toString();   // 64 hex chars, not predictable
}`
  },
  { /*Flaw 3*/
    title: "Resource Leaks in Streams", owasp: "A10",
    description: "The daily-report endpoint opens a file stream on every request but never closes it, so each call leaks one more file handle until the server runs out and crashes.",
    fix: "Wrapped the stream in try-with-resources, so Java closes it automatically whether the request succeeds or fails.",
    video: "",
    repo: "https://github.com/hanzmizuki/logisupply-podolski/tree/fix-resource-leak",
    before: "500 requests left 501 handles open and climbing; the count passed 30,000 without recovering. Lowering the file limit reproduced a real crash.",
    after: "The same 500-request loop against the fixed server kept openHandles at 0 throughout, including on a request that failed.",
    reflection: "This bug was invisible from reading the code once. It only showed up under repeated requests, which made the before/after test far more convincing than comparing snippets side by side.",
    language: "Java",
    vulnerableCode: `static final List<Closeable> leakedHandles = new ArrayList<>();
static final Path LOG_FILE = Paths.get("data", "inventory.log");

static void report(HttpExchange ex) throws IOException {
    try {
        InputStream fis = Files.newInputStream(LOG_FILE);        // opened...
        synchronized (leakedHandles) { leakedHandles.add(fis); } // ...and never closed (leak!)
        long size = Files.size(LOG_FILE);
        json(ex, 200, "{\\"ok\\":true,\\"openHandles\\":" + leakedHandles.size()
            + ",\\"logSizeBytes\\":" + size + "}");
    } catch (Exception e) {
        json(ex, 500, "{\\"ok\\":false,\\"error\\":" + jstr(String.valueOf(e))
            + ",\\"openHandles\\":" + leakedHandles.size() + "}");
    }
}`,
    fixedCode: `static void report(HttpExchange ex) throws IOException {
    try (InputStream fis = Files.newInputStream(LOG_FILE)) {   // closed automatically, even on error
        long size = Files.size(LOG_FILE);
        json(ex, 200, "{\\"ok\\":true,\\"openHandles\\":0,\\"logSizeBytes\\":" + size + "}");
    } catch (Exception e) {
        json(ex, 500, "{\\"ok\\":false,\\"error\\":" + jstr(String.valueOf(e))
            + ",\\"openHandles\\":0}");
    }
}`
  },
  { /*Flaw 4*/
    title: "OS Command Injection in Barcode Generation", owasp: "A05",
    description: "The barcode endpoint builds a shell command by concatenating the user-supplied text straight into it and runs it with Runtime.exec. Any shell metacharacters in the input (;, |, $(...), &&) are executed as commands on the server, giving an attacker arbitrary command execution.",
    fix: "The shell call was removed entirely — the barcode is now generated in-process, so no external command ever runs. A strict allow-list (letters, digits and hyphen, maximum 32 characters) also rejects any unexpected input before it is used.",
    video: "",
    repo: "https://github.com/hanzmizuki/logisupply-podolski/tree/fix-cmd-injection",
    before: "Sent a SKU containing shell metacharacters (e.g. ABC123; id) to /api/barcode/generate. The server executed the injected command and returned its output in the JSON response — confirming full command execution.",
    after: "The same malicious input is rejected by the allow-list with HTTP 400, and the barcode is built without any shell, so nothing is executed.",
    reflection: "Seeing the server actually run an injected command made it clear that filtering is not enough — removing the shell call entirely is what truly closes the vulnerability.",
    language: "Java",
    vulnerableCode: `// Flaw 4: user input concatenated straight into a shell command
static void barcode(HttpExchange ex) throws IOException {
    String text = field(readBody(ex), "text");
    String shellCmd = "echo \\"Generating barcode for: " + text + "\\"";   // raw input in command
    String[] cmd = IS_WIN ? new String[]{"cmd", "/c", shellCmd}
                          : new String[]{"sh", "-c", shellCmd};
    Process p = Runtime.getRuntime().exec(cmd);                          // executes the shell!
    p.waitFor();
    // ... returns the command output in the JSON response ...
}`,
    fixedCode: `// Flaw 4 - FIXED: no shell call + strict allow-list
static final Pattern BARCODE_SAFE = Pattern.compile("^[A-Za-z0-9-]{1,32}$");

static void barcode(HttpExchange ex) throws IOException {
    String text = field(readBody(ex), "text");
    if (text == null || !BARCODE_SAFE.matcher(text).matches()) {         // reject bad input
        json(ex, 400, "{\\"ok\\":false,\\"error\\":\\"Invalid barcode text.\\"}");
        return;
    }
    // Generated in-process - no Runtime.exec, no shell. Injection vector removed.
    String barcode = "*" + text.toUpperCase() + "*";   // Code 39-style framing
    json(ex, 200, "{\\"ok\\":true,\\"barcode\\":" + jstr(barcode) + "}");
}`
  },
  { /*Flaw 5*/
    title: "TOCTOU Temp-File Race in Inventory Export", owasp: "A06",
    description: "The inventory export always writes to a fixed, predictable file name in the shared temp directory. Between the existence check (time-of-check) and the write (time-of-use), an attacker can plant a symlink at that path, so the server follows it and overwrites an arbitrary file it has access to.",
    fix: "The export now uses Files.createTempFile, which atomically creates a new file with an unpredictable, random name and safe permissions. There is no fixed path for an attacker to pre-plant a symlink on, which closes the race.",
    video: "",
    repo: "https://github.com/hanzmizuki/logisupply-podolski/tree/fix-toctou",
    before: "Pre-created a symlink pointing the predictable export path at a victim file, then triggered an export. The server followed the symlink and overwrote the victim file with the export data.",
    after: "The temp file name is random on every export, so the planted symlink no longer matches the real target. The victim file is left untouched and the attack fails.",
    reflection: "This flaw taught us that a safe-looking write can still be dangerous because of what happens between checking and using a path. Using the OS secure temp-file API removes the predictable target the attack relied on.",
    language: "Java",
    vulnerableCode: `// Flaw 5: export writes to a FIXED, predictable name in the shared temp dir
static final Path EXPORT_PATH =
    Paths.get(System.getProperty("java.io.tmpdir"), "inventory_export.tmp");

static void export(HttpExchange ex) throws IOException {
    boolean existed = Files.exists(EXPORT_PATH);   // time-of-check
    // ... attacker can swap EXPORT_PATH for a symlink in this gap ...
    StringBuilder csv = buildInventoryCsv();
    Files.write(EXPORT_PATH, csv.getBytes(UTF_8));  // time-of-use: follows symlink, overwrites target
}`,
    fixedCode: `// Flaw 5 - FIXED: unique temp file, created atomically
static void export(HttpExchange ex) throws IOException {
    StringBuilder csv = buildInventoryCsv();
    // createTempFile makes a NEW file with an unpredictable name (atomic CREATE_NEW).
    // No fixed path to pre-create as a symlink -> the TOCTOU race is closed.
    Path out = Files.createTempFile("inventory_export_", ".csv");
    Files.write(out, csv.getBytes(UTF_8));
}`
  },
  { /*Flaw 6*/
    title: "Unauthenticated IoT Telemetry Ingestion", owasp: "A07",
    description: "The /iot/v1/telemetry endpoint updates warehouse inventory from device readings but requires no authentication, no device identity and no rate limit. Any anonymous client can change stock levels and trigger fake reorders at will.",
    fix: "Each request is now authenticated with a per-device HMAC-SHA256 signature over the device id, timestamp and body. Stale timestamps are rejected (a 5-minute window stops replays), signatures are compared in constant time, and a per-device rate limit is enforced before any inventory change.",
    video: "",
    repo: "https://github.com/hanzmizuki/logisupply-podolski/tree/fix-flaw6-telemetry",
    before: "A plain POST with no credentials changed the inventory, and the server replied \"No auth was required. Inventory was changed by an anonymous request.\"",
    after: "Requests without a known device id, a fresh timestamp and a matching signature are rejected with HTTP 401. Forged or replayed requests fail, and only authenticated devices can update stock.",
    reflection: "It was striking how a single missing authentication check let anyone rewrite inventory. Adding signed, timestamped requests made the endpoint trustworthy without a heavy login system.",
    language: "Java",
    vulnerableCode: `// Flaw 6: telemetry updates inventory with NO auth, no device identity, no rate limit
static void telemetry(HttpExchange ex) throws IOException {
    String body = readBody(ex);
    String sku = field(body, "sku");
    Integer qty = number(body, "qty");       // anyone can call this
    Item item = null;
    for (Item i : inventory) if (i.sku.equals(sku)) { item = i; break; }
    if (item == null) { json(ex, 200, "{\\"ok\\":false}"); return; }
    if (qty != null) item.qty = qty;         // inventory changed by an anonymous request
    item.reorder = item.qty < 10;
    json(ex, 200, "{\\"ok\\":true,\\"note\\":\\"No auth was required.\\"}");
}`,
    fixedCode: `// Flaw 6 - FIXED: per-device HMAC auth + timestamp replay window + rate limit
static void telemetry(HttpExchange ex) throws IOException {
    String UNAUTH = "{\\"ok\\":false,\\"error\\":\\"Unauthorized\\"}";
    String dev = ex.getRequestHeaders().getFirst("X-Device-Id");
    String tsH = ex.getRequestHeaders().getFirst("X-Timestamp");
    String sig = ex.getRequestHeaders().getFirst("X-Signature");
    String secret = dev == null ? null : DEVICE_SECRETS.get(dev);
    if (secret == null || tsH == null || sig == null) { json(ex, 401, UNAUTH); return; }

    long ts = Long.parseLong(tsH);
    if (Math.abs(System.currentTimeMillis() - ts) > 300_000) { json(ex, 401, UNAUTH); return; }  // reject replays

    String body = readBody(ex);
    String expected = hmac(secret, dev + "." + ts + "." + body);
    if (!MessageDigest.isEqual(expected.getBytes(UTF_8), sig.getBytes(UTF_8))) { json(ex, 401, UNAUTH); return; }  // constant-time
    if (!allow(dev)) { json(ex, 429, UNAUTH); return; }   // per-device rate limit
    // ... only authenticated, fresh, signed requests reach the inventory update ...
}`
  }
];

/* ---------- EDIT: OWASP Top 10 list used for the coverage grid ----------
   This is the 2025 edition. If your course uses the 2021 edition,
   replace the version and the ten names below.
   ---------------------------------------------------------- */
const owaspTop10 = {
  version: "2025",
  link: "https://owasp.org/Top10/",
  items: [
    { id: "A01", name: "Broken Access Control" },
    { id: "A02", name: "Security Misconfiguration" },
    { id: "A03", name: "Software Supply Chain Failures" },
    { id: "A04", name: "Cryptographic Failures" },
    { id: "A05", name: "Injection" },
    { id: "A06", name: "Insecure Design" },
    { id: "A07", name: "Authentication Failures" },
    { id: "A08", name: "Software or Data Integrity Failures" },
    { id: "A09", name: "Security Logging and Alerting Failures" },
    { id: "A10", name: "Mishandling of Exceptional Conditions" }
  ]
};

/* ---------- EDIT: Phrases typed out in the hero ---------- */
const typedPhrases = [
  "validate --every-input",
  "escape --all-output",
  "hash --passwords --salted",
  "grant --least-privilege",
  "trust nothing; verify everything"
];
