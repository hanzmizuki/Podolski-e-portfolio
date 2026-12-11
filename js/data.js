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

/* ---------- EDIT: Labs (add or remove objects as needed) ---------- */
const labs = [
  { title: "", description: "", video: "", reflection: "" },
  { title: "", description: "", video: "", reflection: "" },
  { title: "", description: "", video: "", reflection: "" }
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
    title: "Login Test", owasp: "A07",
    description: "", fix: "", video: "", repo: "", before: "", after: "", reflection: "",
    language: "", vulnerableCode: ``, fixedCode: ``
  },
    { /*Flaw 2*/
    title: "Weak PRNG for Session Keys", owasp: "A04",
    description: "Session keys and reset tokens were generated with java.util.Random, seeded by the server's start time. Since the seed is just a timestamp, an attacker can brute-force it and predict every future token.",
    fix: "Session keys are now generated with java.security.SecureRandom, which draws entropy from the operating system instead of a guessable seed. The token length was also increased from 128 bits to 256 bits for additional hardening.",
    video: "",
    repo: "https://github.com/<your-org>/logisupply-podolski/tree/fix-weak-token",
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
    repo: "https://github.com/<your-org>/logisupply-podolski/tree/fix-resource-leak",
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
    title: "SQL Injection", owasp: "A05",
    description: "", fix: "", video: "", repo: "", before: "", after: "", reflection: "",
    language: "", vulnerableCode: ``, fixedCode: ``
  },
  { /*Flaw 5*/
    title: "Vulnerability topic to be decided", owasp: "",
    description: "", fix: "", video: "", repo: "", before: "", after: "", reflection: "",
    language: "", vulnerableCode: ``, fixedCode: ``
  },
  { /*Flaw 6*/
    title: "Vulnerability topic to be decided", owasp: "",
    description: "", fix: "", video: "", repo: "", before: "", after: "", reflection: "",
    language: "", vulnerableCode: ``, fixedCode: ``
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
