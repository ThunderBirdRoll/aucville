// Creates the single superadmin from env: ADMIN_EMAIL + ADMIN_PASSWORD_HASH.
// Run once: node scripts/create-admin.js
// The plaintext password never lives in the code or the database.
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");

function loadEnv() {
  const env = {};
  for (const f of [".env.local", ".env"]) {
    const p = path.join(root, f);
    if (!fs.existsSync(p)) continue;
    fs.readFileSync(p, "utf8").split(/\r?\n/).forEach((l) => {
      const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
      if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
    });
  }
  return env;
}

(async () => {
  const env = loadEnv();
  const email = env.ADMIN_EMAIL;
  const passwordHash = env.ADMIN_PASSWORD_HASH;
  const uri = env.MONGODB_URI || env.DATABASE_URL;

  if (!email || !passwordHash || !uri) {
    console.error("Missing ADMIN_EMAIL / ADMIN_PASSWORD_HASH / MONGODB_URI in .env");
    process.exit(1);
  }

  const mongoose = require(path.join(root, "node_modules", "mongoose"));
  await mongoose.connect(uri);
  const users = mongoose.connection.db.collection("users");

  const existing = await users.findOne({ email });
  if (existing) {
    console.log(`Admin login already exists for ${email} (reusing it).`);
  } else {
    await users.insertOne({
      username: "Aucville Admin",
      email,
      password: passwordHash,
      contact: null,
      address: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    console.log(`Admin user created: ${email}`);
  }
  await mongoose.disconnect();
})().catch((e) => {
  console.error("create-admin failed:", e.message);
  process.exit(1);
});
