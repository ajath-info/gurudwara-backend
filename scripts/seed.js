/**
 * Seed script - loads live/demo data with real images into the database.
 *
 *   node scripts/seed.js            -> seeds only if no gurudwaras exist yet
 *   node scripts/seed.js --reset    -> wipes all app tables + seeded uploads, then seeds
 *
 * Images (freely licensed, from Wikimedia Commons) are downloaded and stored in
 * public/uploads/<folder>/ exactly like images uploaded from the admin panel.
 * Generated admin credentials are printed and written to seed-credentials.txt
 */
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import bcrypt from "bcrypt";
import { connect_db, db } from "../utils/db.js";
import { createDbSchema } from "../utils/dbSchema.js";
import { generateGurudwaraQR } from "../services/qrCode.js";
import { UPLOAD_ROOT, PUBLIC_DIR } from "../services/upload.js";

const RESET = process.argv.includes("--reset");
const UA = "GurudwaraAppSeeder/1.0 (https://github.com/ajath-info/gurudwara-backend)";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// ---------------------------------------------------------------------------
// DATA
// ---------------------------------------------------------------------------
const GURUDWARAS = [
  {
    name: "Sri Harmandir Sahib (Golden Temple)",
    address: "Golden Temple Rd, Atta Mandi, Katra Ahluwalia, Amritsar, Punjab 143006",
    lat: 31.6200, lng: 74.8765, points: 25,
    images: ["page:Golden Temple",
      "File:Akal Takht illuminated, in Harmandir Sahib complex, Amritsar.jpg",
      "File:A group of volunteers helping with daily food preparation for Langar at the Golden Temple.jpg"],
  },
  {
    name: "Gurudwara Bangla Sahib",
    address: "Ashoka Rd, Hanuman Road Area, Connaught Place, New Delhi, Delhi 110001",
    lat: 28.6264, lng: 77.2090, points: 15,
    images: ["File:Front view of Gurudwara Bangla Sahib, Delhi.jpg",
      "File:Night view of Gurdwara Bangla Sahib and the Sarovar.jpg",
      "File:Gurudwara Bangla Sahib, Sarowar view.jpg"],
  },
  {
    name: "Gurudwara Sis Ganj Sahib",
    address: "Chandni Chowk, Old Delhi, New Delhi, Delhi 110006",
    lat: 28.6560, lng: 77.2322, points: 15,
    images: ["File:Sheesh Ganj Gurudwara.jpg",
      "File:Interior-view-Gurudwara-Sis-Ganj-Sahib-Night-View.jpg",
      "File:Gurdwara sis ganj.jpg"],
  },
  {
    name: "Gurudwara Rakab Ganj Sahib",
    address: "Pandit Pant Marg, Near Parliament House, New Delhi, Delhi 110001",
    lat: 28.6175, lng: 77.2058, points: 10,
    images: ["page:Gurdwara Rakab Ganj Sahib",
      "File:Photograph of Gurdwara Rakab Ganj Sahib, Delhi, ca.1920's.jpg"],
  },
  {
    name: "Takht Sri Keshgarh Sahib",
    address: "Anandpur Sahib, Rupnagar, Punjab 140118",
    lat: 31.2325, lng: 76.5003, points: 20,
    images: ["page:Takht Sri Keshgarh Sahib",
      "File:Photograph of Takht Kesgarh Sahib, Anandpur Sahib, Punjab, India, ca.1952 02.jpg"],
  },
  {
    name: "Takht Sri Damdama Sahib",
    address: "Talwandi Sabo, Bathinda, Punjab 151302",
    lat: 29.9850, lng: 75.0817, points: 20,
    images: ["File:Takht Sri Damdama Sahib, Talwandi Sabo.jpg",
      "File:Mata Sunder Kaur ji Langar Hall, Talwandi Sabo.jpg"],
  },
  {
    name: "Gurudwara Fatehgarh Sahib",
    address: "Sirhind-Fatehgarh Sahib, Fatehgarh Sahib, Punjab 140406",
    lat: 30.6489, lng: 76.3922, points: 15,
    images: ["File:Gurdwara Fatehgarh Sahib.jpg",
      "File:Main Entrance of Gurudwara Fatehgarh Sahib.jpg",
      "File:Sarovar (sacred pool) at Fatehgarh Sahib Gurdwara, Punjab, India.jpg"],
  },
  {
    name: "Takht Sri Patna Sahib",
    address: "Harmandir Gali, Patna Sahib, Patna, Bihar 800008",
    lat: 25.5958, lng: 85.2303, points: 20,
    images: ["page:Takht Sri Patna Sahib", "File:GuruGobindBirthPlace.jpg", "File:Harmandir Patna.jpg"],
  },
  {
    name: "Takht Sachkhand Sri Hazur Sahib",
    address: "Gurudwara Rd, Nanded, Maharashtra 431601",
    lat: 19.1531, lng: 77.3103, points: 20,
    images: ["page:Takht Sri Hazur Sahib", "File:Takht Sri Hazur Sahib.jpg"],
  },
  {
    name: "Gurudwara Sri Hemkunt Sahib",
    address: "Hemkund, Chamoli, Uttarakhand 246443",
    lat: 30.6981, lng: 79.6064, points: 30,
    images: ["File:Gurudwara Shri Hemkund Sahib by Panjab Digital Library.jpg",
      "File:Hemkund Lake.JPG", "File:Hs 03.JPG"],
  },
];

const REWARD_TEMPLATES = [
  { title: "Steel Kara", points: 50, image: "page:Kara (Sikhism)",
    description: "A traditional steel Kara blessed at the Gurudwara Sahib. Collect it from the reception counter." },
  { title: "Gutka Sahib (Nitnem)", points: 80, image: "page:Gutka",
    description: "Pocket-size Gutka Sahib containing the daily Nitnem Banis, wrapped in a rumala." },
  { title: "Siropa", points: 120, image: "page:Siropa",
    description: "A Siropa (robe of honour) presented by the Gurudwara committee in recognition of your seva and regular visits." },
  { title: "Khanda Pendant", points: 150, image: "page:Khanda (Sikh symbol)",
    description: "Stainless steel Khanda pendant with chain - a symbol of the Sikh faith." },
  { title: "Rumala Sahib Offering", points: 200, image: "page:Rumal (Sikhism)",
    description: "Offer a Rumala Sahib for Sri Guru Granth Sahib Ji on your behalf." },
  { title: "Karah Prashad Seva", points: 30, image: "page:Karah prasad",
    description: "Sponsor Karah Prashad distribution for the sangat at the Gurudwara." },
];

const QUIZZES = [
  ["Who was the first Sikh Guru?", "Guru Angad Dev Ji", "Guru Nanak Dev Ji", "Guru Ram Das Ji", "Guru Arjan Dev Ji", 2, 10],
  ["Who compiled the Adi Granth in 1604?", "Guru Arjan Dev Ji", "Guru Gobind Singh Ji", "Guru Hargobind Ji", "Guru Amar Das Ji", 1, 10],
  ["In which year was the Khalsa Panth established?", "1699", "1604", "1708", "1675", 1, 10],
  ["Where was the Khalsa Panth established?", "Amritsar", "Nanded", "Anandpur Sahib", "Patna Sahib", 3, 10],
  ["Who laid the foundation stone of Sri Harmandir Sahib?", "Guru Ram Das Ji", "Sai Mian Mir Ji", "Baba Buddha Ji", "Maharaja Ranjit Singh", 2, 15],
  ["Which Guru created the Gurmukhi script in its present form?", "Guru Angad Dev Ji", "Guru Nanak Dev Ji", "Guru Amar Das Ji", "Guru Har Rai Ji", 1, 10],
  ["Which Guru is known as 'Hind di Chadar'?", "Guru Hargobind Ji", "Guru Har Krishan Ji", "Guru Tegh Bahadur Ji", "Guru Gobind Singh Ji", 3, 10],
  ["How many Takhts are there in Sikhism?", "Three", "Four", "Five", "Seven", 3, 10],
  ["What is the community kitchen in a Gurudwara called?", "Langar", "Sangat", "Pangat", "Seva", 1, 5],
  ["Which Guru built the Akal Takht?", "Guru Arjan Dev Ji", "Guru Hargobind Ji", "Guru Ram Das Ji", "Guru Tegh Bahadur Ji", 2, 15],
  ["Where was Guru Gobind Singh Ji born?", "Anandpur Sahib", "Nanded", "Patna Sahib", "Talwandi Sabo", 3, 10],
  ["Which of these is NOT one of the 5 Ks?", "Kesh", "Kara", "Kirpan", "Kalgi", 4, 15],
  ["Gurudwara Bangla Sahib is associated with which Guru?", "Guru Har Krishan Ji", "Guru Nanak Dev Ji", "Guru Tegh Bahadur Ji", "Guru Gobind Singh Ji", 1, 10],
  ["What is the opening composition of Sri Guru Granth Sahib Ji?", "Japji Sahib (Mool Mantar)", "Rehras Sahib", "Sukhmani Sahib", "Anand Sahib", 1, 10],
];

const DEMO_USERS = [
  ["Harpreet Singh", "9876500001", "A"], ["Simran Kaur", "9876500002", "I"],
  ["Gurpreet Singh", "9876500003", "A"], ["Manpreet Kaur", "9876500004", "A"],
  ["Jaspreet Singh", "9876500005", "I"], ["Amandeep Kaur", "9876500006", "A"],
  ["Kuldeep Singh", "9876500007", "A"], ["Navneet Kaur", "9876500008", "I"],
  ["Rajinder Singh", "9876500009", "A"], ["Baljit Kaur", "9876500010", "A"],
];

const PRIVACY = [
  ["Information We Collect", "We collect your mobile number for OTP based login, your name and profile photo (optional), and your location only at the time of scanning a Gurudwara QR code to verify your visit."],
  ["How We Use Information", "Your information is used to maintain your account, record Gurudwara visits, calculate reward points, and let you redeem rewards. We never sell your personal data."],
  ["Data Security", "All data is stored on secured servers. Access is restricted to authorised Gurudwara administrators only."],
  ["Contact", "For any privacy related query, please contact the Gurudwara management committee or write to support@gurudwara.app."],
];
const TERMS = [
  ["Acceptance of Terms", "By using the Gurudwara app you agree to these terms and conditions."],
  ["Reward Points", "Points are awarded for verified Gurudwara visits (one QR scan per Gurudwara per day) and correct quiz answers. Points have no cash value and cannot be transferred."],
  ["Redemption", "Rewards are subject to availability at the respective Gurudwara. The Gurudwara committee reserves the right to modify or withdraw rewards at any time."],
  ["Fair Use", "Any misuse such as fake location or QR sharing may lead to suspension of the account and forfeiture of points."],
];

// ---------------------------------------------------------------------------
// IMAGE HELPERS
// ---------------------------------------------------------------------------
const wikiApi = async (base, params) => {
  const url = `${base}?format=json&redirects=1&${new URLSearchParams(params)}`;
  const r = await fetch(url, { headers: { "User-Agent": UA } });
  if (!r.ok) throw new Error(`Wiki API ${r.status}`);
  return r.json();
};

// "page:<Wikipedia title>" -> lead image, "File:<name>" -> Commons file
const resolveImageUrl = async (spec) => {
  if (spec.startsWith("page:")) {
    const j = await wikiApi("https://en.wikipedia.org/w/api.php", {
      action: "query", prop: "pageimages", piprop: "thumbnail", pithumbsize: "1200",
      titles: spec.slice(5),
    });
    const p = Object.values(j?.query?.pages || {})[0];
    return p?.thumbnail?.source || null;
  }
  const j = await wikiApi("https://commons.wikimedia.org/w/api.php", {
    action: "query", prop: "imageinfo", iiprop: "url", iiurlwidth: "1200", titles: spec,
  });
  const p = Object.values(j?.query?.pages || {})[0];
  return p?.imageinfo?.[0]?.thumburl || p?.imageinfo?.[0]?.url || null;
};

const EXT = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif" };

const downloadImage = async (spec, folder) => {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const url = await resolveImageUrl(spec);
      if (!url) { console.warn(`   ! no image found for ${spec}`); return null; }
      const r = await fetch(url, { headers: { "User-Agent": UA } });
      if (r.status === 429) { await sleep(3000 * attempt); continue; }
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const type = (r.headers.get("content-type") || "").split(";")[0];
      const ext = EXT[type];
      if (!ext) throw new Error(`unsupported type ${type}`);
      const buf = Buffer.from(await r.arrayBuffer());
      const dir = path.join(UPLOAD_ROOT, folder);
      await fs.mkdir(dir, { recursive: true });
      const name = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
      await fs.writeFile(path.join(dir, name), buf);
      await sleep(400); // be polite to Wikimedia
      return `/uploads/${folder}/${name}`;
    } catch (e) {
      console.warn(`   ! ${spec} attempt ${attempt}: ${e.message}`);
      await sleep(1500 * attempt);
    }
  }
  return null;
};

const copyUpload = async (relUrl, folder) => {
  const src = path.join(PUBLIC_DIR, relUrl);
  const ext = path.extname(src);
  const name = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
  await fs.mkdir(path.join(UPLOAD_ROOT, folder), { recursive: true });
  await fs.copyFile(src, path.join(UPLOAD_ROOT, folder, name));
  return `/uploads/${folder}/${name}`;
};

const genPassword = (prefix) => `${prefix}@${crypto.randomBytes(3).toString("hex")}`;

const fmtDate = (d) => d.toISOString().slice(0, 10);
const fmtTime = (d) => d.toTimeString().slice(0, 8);
const fmtDateTime = (d) => `${fmtDate(d)} ${fmtTime(d)}`;

// ---------------------------------------------------------------------------
// MAIN
// ---------------------------------------------------------------------------
const TABLES = ["quiz_submissions", "points_earned", "attendance_logs", "rewards_redeemed",
  "favourite_gurudwaras", "rewards", "quizzes", "tokens", "otps", "users", "admins",
  "gurudwaras", "privacy_policy", "term_conditions", "terms_conditions"];

(async () => {
  await connect_db();
  await createDbSchema();

  const [[{ c }]] = await db.query("SELECT COUNT(*) c FROM gurudwaras");
  if (c > 0 && !RESET) {
    console.log(`Database already has ${c} gurudwaras. Use --reset to wipe and re-seed.`);
    process.exit(0);
  }

  if (RESET) {
    console.log("Resetting tables...");
    await db.query("SET FOREIGN_KEY_CHECKS = 0");
    for (const t of TABLES) await db.query(`TRUNCATE TABLE \`${t}\``).catch(() => {});
    await db.query("SET FOREIGN_KEY_CHECKS = 1");
    for (const f of ["gurudwaras", "rewards", "avatars", "profiles"]) {
      await fs.rm(path.join(UPLOAD_ROOT, f), { recursive: true, force: true });
    }
  }

  const creds = [];

  // ----- Super admin -----
  const superPass = genPassword("Waheguru");
  const adminAvatar = await copyUpload("/images/logo.png", "avatars").catch(() => "");
  await db.query(
    `INSERT INTO admins (username, avatar, email, password, role, gurudwara_id, status)
     VALUES (?, ?, ?, ?, 'super_admin', NULL, '1')`,
    ["superadmin", adminAvatar, "admin@gurudwara.com", await bcrypt.hash(superPass, 10)]
  );
  creds.push(["SUPER ADMIN", "admin@gurudwara.com", superPass]);

  // ----- Gurudwaras + QR + local admins -----
  const gurudwaraIds = [];
  for (const g of GURUDWARAS) {
    console.log(`Gurudwara: ${g.name}`);
    const imgs = [];
    for (const spec of g.images) {
      const u = await downloadImage(spec, "gurudwaras");
      if (u) imgs.push(u);
    }
    const createdAt = new Date(Date.now() - rand(40, 90) * 86400000);
    const [res] = await db.query(
      `INSERT INTO gurudwaras (name, address, image_urls, latitude, longitude, qr_code_url, qr_scan_points, status, created_at)
       VALUES (?, ?, ?, ?, ?, '', ?, '1', ?)`,
      [g.name, g.address, JSON.stringify(imgs), g.lat, g.lng, g.points, fmtDateTime(createdAt)]
    );
    const id = res.insertId;
    await generateGurudwaraQR(id);
    gurudwaraIds.push({ id, ...g, imgs });

    const username = `${g.name.toLowerCase().replace(/[^a-z0-9]/g, "").substring(0, 20)}${id}`;
    const email = `gurudwara${id}@gurudwara.local`;
    const pass = genPassword("Seva");
    await db.query(
      `INSERT INTO admins (username, avatar, email, password, role, gurudwara_id, status)
       VALUES (?, '', ?, ?, 'local_admin', ?, '1')`,
      [username, email, await bcrypt.hash(pass, 10), id]
    );
    creds.push([`LOCAL ADMIN - ${g.name}`, email, pass]);
    console.log(`   ${imgs.length} images, QR generated`);
  }

  // ----- Reward images (download once, copy per reward so each reward owns its file) -----
  console.log("Downloading reward images...");
  for (const t of REWARD_TEMPLATES) t.master = await downloadImage(t.image, "rewards");

  const rewardRows = [];
  for (const g of gurudwaraIds) {
    const templates = [...REWARD_TEMPLATES].sort(() => Math.random() - 0.5).slice(0, rand(3, 4));
    for (const t of templates) {
      let imgs = [];
      if (t.master) imgs = [await copyUpload(t.master, "rewards")];
      else if (g.imgs[0]) imgs = [await copyUpload(g.imgs[0], "rewards")];
      const [r] = await db.query(
        `INSERT INTO rewards (gurudwara_id, title, description, points, image_urls, status) VALUES (?, ?, ?, ?, ?, '1')`,
        [g.id, t.title, t.description, t.points, JSON.stringify(imgs)]
      );
      rewardRows.push({ id: r.insertId, gurudwara_id: g.id, points: t.points });
    }
  }
  // master copies no longer needed (each reward has its own copy)
  for (const t of REWARD_TEMPLATES) {
    if (t.master) await fs.rm(path.join(PUBLIC_DIR, t.master), { force: true });
  }

  // ----- Quizzes -----
  const quizIds = [];
  for (const q of QUIZZES) {
    const [r] = await db.query(
      `INSERT INTO quizzes (question, option_1, option_2, option_3, option_4, correct_option, points, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, '1')`, q
    );
    quizIds.push({ id: r.insertId, correct: q[5], points: q[6] });
  }

  // ----- Privacy / Terms -----
  for (const [t, d] of PRIVACY) await db.query(`INSERT INTO privacy_policy (title, description) VALUES (?, ?)`, [t, d]);
  for (const [t, d] of TERMS) await db.query(`INSERT INTO term_conditions (title, description) VALUES (?, ?)`, [t, d]);

  // ----- Demo users with activity -----
  console.log("Creating demo users & activity...");
  for (const [name, phone, device] of DEMO_USERS) {
    const joined = new Date(Date.now() - rand(20, 35) * 86400000);
    const [u] = await db.query(
      `INSERT INTO users (name, phone, profile_image, fcm_token, device_type, status, created_at) VALUES (?, ?, '', '', ?, '1', ?)`,
      [name, phone, device, fmtDateTime(joined)]
    );
    const userId = u.insertId;
    let balance = 0;

    // Visits (QR scans): at most one per gurudwara per day
    const visited = new Set();
    const favs = new Set();
    for (let i = 0; i < rand(4, 12); i++) {
      const g = pick(gurudwaraIds.slice(0, 7)); // most visits around Punjab/Delhi
      const dayAgo = rand(0, 19);
      const key = `${g.id}-${dayAgo}`;
      if (visited.has(key)) continue;
      visited.add(key);
      const d = new Date(Date.now() - dayAgo * 86400000);
      d.setHours(rand(5, 20), rand(0, 59), rand(0, 59));
      const lat = (g.lat + (Math.random() - 0.5) * 0.0008).toFixed(8);
      const lng = (g.lng + (Math.random() - 0.5) * 0.0008).toFixed(8);
      await db.query(
        `INSERT INTO attendance_logs (user_id, gurudwara_id, visit_date, visit_time, points_awarded, is_first_visit_today, latitude, longitude, created_at)
         VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)`,
        [userId, g.id, fmtDate(d), fmtTime(d), g.points, lat, lng, fmtDateTime(d)]
      );
      await db.query(
        `INSERT INTO points_earned (user_id, reward_type, gurudwara_id, points, created_at) VALUES (?, 'qr_scanned', ?, ?, ?)`,
        [userId, g.id, g.points, fmtDateTime(d)]
      );
      balance += g.points;
      if (Math.random() < 0.4) favs.add(g.id);
    }

    // Quizzes
    for (const q of [...quizIds].sort(() => Math.random() - 0.5).slice(0, rand(3, 9))) {
      const correct = Math.random() < 0.7;
      const selected = correct ? q.correct : ((q.correct % 4) + 1);
      const pts = correct ? q.points : 0;
      const d = new Date(Date.now() - rand(0, 19) * 86400000);
      await db.query(
        `INSERT INTO quiz_submissions (user_id, quiz_id, selected_option, is_correct, points_earned, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
        [userId, q.id, selected, correct, pts, fmtDateTime(d)]
      );
      if (pts > 0) {
        await db.query(
          `INSERT INTO points_earned (user_id, reward_type, quiz_id, points, created_at) VALUES (?, 'quiz', ?, ?, ?)`,
          [userId, q.id, pts, fmtDateTime(d)]
        );
        balance += pts;
      }
    }

    // Favourites
    for (const gid of favs) {
      await db.query(`INSERT INTO favourite_gurudwaras (user_id, gurudwara_id, status) VALUES (?, ?, '1')`, [userId, gid]);
    }

    // Redemptions (only when balance allows)
    for (const r of [...rewardRows].sort(() => Math.random() - 0.5).slice(0, 3)) {
      if (balance >= r.points && Math.random() < 0.6) {
        const d = new Date(Date.now() - rand(0, 10) * 86400000);
        await db.query(
          `INSERT INTO rewards_redeemed (user_id, reward_id, points, created_at) VALUES (?, ?, ?, ?)`,
          [userId, r.id, r.points, fmtDateTime(d)]
        );
        balance -= r.points;
      }
    }
    console.log(`   ${name} (${phone}) balance=${balance}`);
  }

  // ----- Credentials -----
  const lines = creds.map(([role, email, pass]) => `${role}\n   email: ${email}\n   password: ${pass}`).join("\n\n");
  const credFile = path.join(PUBLIC_DIR, "..", "seed-credentials.txt");
  await fs.writeFile(credFile, lines + "\n", { mode: 0o600 });
  console.log("\n================ CREDENTIALS ================\n" + lines);
  console.log(`\nSaved to ${credFile}`);
  console.log("SEED_DONE");
  process.exit(0);
})().catch((e) => {
  console.error("Seed failed:", e);
  process.exit(1);
});
