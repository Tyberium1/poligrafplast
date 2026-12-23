import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.js';
import { hashPassword } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
}

const dbPath = path.join(dataDir, 'poligrafplast.db');
export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  PRAGMA secure_delete = ON;

  CREATE TABLE IF NOT EXISTS admin_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'admin',
    token_version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS security_audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_type TEXT NOT NULL,
    severity TEXT NOT NULL DEFAULT 'info',
    ip TEXT NOT NULL DEFAULT '',
    path TEXT NOT NULL DEFAULT '',
    user_agent TEXT NOT NULL DEFAULT '',
    details TEXT NOT NULL DEFAULT '',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS site_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS film_materials (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    name_uk TEXT NOT NULL,
    name_ru TEXT NOT NULL,
    density REAL NOT NULL,
    price_per_kg REAL NOT NULL DEFAULT 165,
    typical_thickness TEXT NOT NULL DEFAULT '20–40 мкм',
    description_uk TEXT DEFAULT '',
    description_ru TEXT DEFAULT '',
    is_omela_standard INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT UNIQUE NOT NULL,
    category TEXT NOT NULL,
    title_uk TEXT NOT NULL,
    title_ru TEXT NOT NULL,
    subtitle_uk TEXT NOT NULL,
    subtitle_ru TEXT NOT NULL,
    description_uk TEXT NOT NULL,
    description_ru TEXT NOT NULL,
    image_url TEXT NOT NULL,
    badge_uk TEXT DEFAULT '',
    badge_ru TEXT DEFAULT '',
    materials_spec TEXT NOT NULL DEFAULT 'BOPP / PE / PET',
    thickness_range TEXT NOT NULL DEFAULT '20–120 мкм',
    min_order_kg INTEGER NOT NULL DEFAULT 50,
    default_material_code TEXT DEFAULT 'BOPP',
    default_thickness REAL DEFAULT 25,
    default_width REAL DEFAULT 0.42,
    is_featured INTEGER NOT NULL DEFAULT 1,
    is_active INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS faqs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    question_uk TEXT NOT NULL,
    question_ru TEXT NOT NULL,
    answer_uk TEXT NOT NULL,
    answer_ru TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS leads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL DEFAULT 'quote',
    name TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL,
    email TEXT DEFAULT '',
    company TEXT DEFAULT '',
    message TEXT DEFAULT '',
    product_name TEXT DEFAULT '',
    calc_data TEXT DEFAULT NULL,
    status TEXT NOT NULL DEFAULT 'new',
    manager_notes TEXT DEFAULT '',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS calculation_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    material_code TEXT NOT NULL,
    mode TEXT NOT NULL DEFAULT 'weight',
    length_m REAL NOT NULL,
    thickness_um REAL NOT NULL,
    width_m REAL NOT NULL,
    density REAL NOT NULL,
    weight_kg REAL NOT NULL,
    estimated_uah REAL DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

// Schema migration for existing DB: ensure token_version exists
const cols = db.prepare('PRAGMA table_info(admin_users)').all();
if (!cols.some((c) => c.name === 'token_version')) {
  db.exec('ALTER TABLE admin_users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 1');
}

export function seedDatabase() {
  // 1. Admin user — password comes strictly from .env (never hardcoded in source!)
  const adminCount = db.prepare('SELECT COUNT(*) as c FROM admin_users').get().c;
  if (adminCount === 0) {
    const initPassword =
      config.adminInitPassword || crypto.randomBytes(12).toString('base64url') + '9A!';
    db.prepare(
      'INSERT INTO admin_users (username, password_hash, full_name, role, token_version) VALUES (?, ?, ?, ?, 1)'
    ).run(config.adminInitUsername, hashPassword(initPassword), 'Адміністратор PoligrafPlast', 'superadmin');

    if (!config.adminInitPassword) {
      console.log(
        `[SECURITY] Generated one-time initial admin password for "${config.adminInitUsername}". Please change it immediately.`
      );
    }
  } else if (config.adminInitPassword) {
    // If migrating from old legacy PBKDF2 hash in dev, upgrade to scrypt using configured .env password
    const existingAdmin = db
      .prepare('SELECT id, password_hash FROM admin_users WHERE username = ?')
      .get(config.adminInitUsername);
    if (existingAdmin && !existingAdmin.password_hash.startsWith('scrypt$')) {
      db.prepare('UPDATE admin_users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?').run(
        hashPassword(config.adminInitPassword),
        existingAdmin.id
      );
    }
  }

  // 2. Site Settings
  const defaultSettings = {
    company_name: 'POLIGRAFPLAST',
    tagline_uk: 'ВИРОБНИК ГНУЧКОЇ УПАКОВКИ З ФЛЕКСОДРУКОМ',
    tagline_ru: 'ПРОИЗВОДИТЕЛЬ ГИБКОЙ УПАКОВКИ С ФЛЕКСОПЕЧАТЬЮ',
    phone: '+38 068 397-74-82',
    email: 'poligrafof@gmail.com',
    address_uk: 'вул. Набережна Заводська 82, м. Дніпро, 49000, Україна',
    address_ru: 'ул. Набережная Заводская 82, г. Днепр, 49000, Украина',
    work_hours_uk: 'Пн–Пт: 08:30 – 17:30',
    work_hours_ru: 'Пн–Пт: 08:30 – 17:30',
    min_order_kg: '50',
    usd_rate: '41.5',
    print_surcharge_pct: '18',
    waste_allowance_pct: '5',
    hero_phrases_uk: JSON.stringify([
      'ГНУЧКУ УПАКОВКУ З ФЛЕКСОДРУКОМ',
      'ФЛОУПАКИ ТА ПАКЕТИ ДОЙ-ПАК',
      'БАГАТОШАРОВІ РУЛОННІ ПЛІВКИ',
      'ПАКЕТИ САШЕ ДЛЯ ФАСУВАННЯ',
    ]),
    hero_phrases_ru: JSON.stringify([
      'ГИБКУЮ УПАКОВКУ С ФЛЕКСОПЕЧАТЬЮ',
      'ФЛОУПАКИ И ПАКЕТЫ ДОЙ-ПАК',
      'МНОГОСЛОЙНЫЕ РУЛОННЫЕ ПЛЁНКИ',
      'ПАКЕТЫ САШЕ ДЛЯ ФАСОВКИ',
    ]),
    kpi_stats: JSON.stringify([
      { value: '50 кг', label_uk: 'Мінімальне замовлення', label_ru: 'Минимальный заказ' },
      { value: '100%', label_uk: 'Власна лабораторія якості', label_ru: 'Собственная лаборатория' },
      { value: '8+', label_uk: 'Кольорів флексодруку', label_ru: 'Цветов флексопечати' },
      { value: '7 днів', label_uk: 'Оперативне виконання', label_ru: 'Оперативное выполнение' },
    ]),
    telegram_handle: '@poligrafplast_dnipro',
    viber_phone: '+380683977482',
  };

  const insertSetting = db.prepare(
    'INSERT OR IGNORE INTO site_settings (key, value) VALUES (?, ?)'
  );
  for (const [k, v] of Object.entries(defaultSettings)) {
    insertSetting.run(k, v);
  }

  // 3. Film Materials
  const matCount = db.prepare('SELECT COUNT(*) as c FROM film_materials').get().c;
  if (matCount === 0) {
    const materials = [
      {
        code: 'BOPP',
        name_uk: 'БОПП (двовісно-орієнтований поліпропілен)',
        name_ru: 'БОПП (двухосно-ориентированная полипропиленовая плёнка)',
        density: 900,
        price_per_kg: 175,
        typical_thickness: '20–40 мкм',
        description_uk: 'Висока прозорість, глянець, ідеальна для флоупаків, снеків та кондитерки.',
        description_ru: 'Высокая прозрачность, глянец, идеальна для флоупаков, снеков и кондитерки.',
        is_omela_standard: 1,
        sort_order: 1,
      },
      {
        code: 'LDPE',
        name_uk: 'ПЕНЩ / ПЭНП (поліетилен низької щільності)',
        name_ru: 'ПЭНП / LDPE (полиэтилен низкой плотности)',
        density: 920,
        price_per_kg: 145,
        typical_thickness: '30–120 мкм',
        description_uk: 'Еластична плівка з надійним зварним швом для молочної продукції та заморозки.',
        description_ru: 'Эластичная плёнка с надёжным сварным швом для молочной продукции и заморозки.',
        is_omela_standard: 1,
        sort_order: 2,
      },
      {
        code: 'HDPE',
        name_uk: 'ПЕВЩ / ПЭВП (поліетилен високої щільності)',
        name_ru: 'ПЭВП / HDPE (полиэтилен высокой плотности)',
        density: 960,
        price_per_kg: 150,
        typical_thickness: '15–60 мкм',
        description_uk: 'Міцна на розрив, вологонепроникна плівка для технічних та харчових пакетів.',
        description_ru: 'Прочная на разрыв, влагонепроницаемая плёнка для технических и пищевых пакетов.',
        is_omela_standard: 1,
        sort_order: 3,
      },
      {
        code: 'PA',
        name_uk: 'ПА / PA (поліамідна бар’єрна плівка)',
        name_ru: 'ПА / PA (полиамидная барьерная плёнка)',
        density: 1200,
        price_per_kg: 260,
        typical_thickness: '15–40 мкм',
        description_uk: 'Високий кисневий бар’єр і стійкість до проколів для вакуумної упаковки.',
        description_ru: 'Высокий кислородный барьер и стойкость к проколам для вакуумной упаковки.',
        is_omela_standard: 1,
        sort_order: 4,
      },
      {
        code: 'PET',
        name_uk: 'ПЕТ / PET (поліетилентерефталат)',
        name_ru: 'ПЭТ / PET (полиэтилентерефталат)',
        density: 1400,
        price_per_kg: 215,
        typical_thickness: '12–23 мкм',
        description_uk: 'Жорсткий термостійкий зовнішній шар для дойпаків, саше, кави та соусів.',
        description_ru: 'Жёсткий термостойкий внешний слой для дойпаков, саше, кофе и соусов.',
        is_omela_standard: 1,
        sort_order: 5,
      },
      {
        code: 'BOPP_PEARL',
        name_uk: 'БОПП Перламутровий (спінений)',
        name_ru: 'БОПП Перламутровый (вспененный)',
        density: 700,
        price_per_kg: 190,
        typical_thickness: '30–40 мкм',
        description_uk: 'Знижена щільність (економія ваги до 22%), ідеально для морозива та глазурованих сирків.',
        description_ru: 'Пониженная плотность (экономия веса до 22%), идеально для мороженого и сырков.',
        is_omela_standard: 0,
        sort_order: 6,
      },
      {
        code: 'CPP',
        name_uk: 'CPP (неорентований поліпропілен)',
        name_ru: 'CPP (неориентированный полипропилен)',
        density: 910,
        price_per_kg: 170,
        typical_thickness: '25–60 мкм',
        description_uk: 'Внутрішній зварювальний шар для ламінатів, пакування хлібобулочних виробів і макаронів.',
        description_ru: 'Внутренний свариваемый слой для ламинатов, упаковки хлебобулочных изделий и макарон.',
        is_omela_standard: 0,
        sort_order: 7,
      },
      {
        code: 'MET_PET',
        name_uk: 'Металізований ПЕТ (MET-PET)',
        name_ru: 'Металлизированный ПЭТ (MET-PET)',
        density: 1400,
        price_per_kg: 235,
        typical_thickness: '12 мкм',
        description_uk: 'Світло- та ароматобар’єрний шар для кави, спецій, чаю та вологих серветок.',
        description_ru: 'Свето- и ароматобарьерный слой для кофе, специй, чая и влажных салфеток.',
        is_omela_standard: 0,
        sort_order: 8,
      },
    ];

    const stmt = db.prepare(`
      INSERT INTO film_materials
      (code, name_uk, name_ru, density, price_per_kg, typical_thickness, description_uk, description_ru, is_omela_standard, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const m of materials) {
      stmt.run(
        m.code,
        m.name_uk,
        m.name_ru,
        m.density,
        m.price_per_kg,
        m.typical_thickness,
        m.description_uk,
        m.description_ru,
        m.is_omela_standard,
        m.sort_order
      );
    }
  }

  // 4. Products Catalog
  const prodCount = db.prepare('SELECT COUNT(*) as c FROM products').get().c;
  if (prodCount === 0) {
    const products = [
      {
        slug: 'doy-pack',
        category: 'pouches',
        title_uk: 'Пакети Дой-пак (Doy-Pack)',
        title_ru: 'Пакеты Дой-пак (Doy-Pack)',
        subtitle_uk: 'Кава, чай, снеки, соуси, горіхи, корми для тварин, побутова хімія',
        subtitle_ru: 'Кофе, чай, снеки, соусы, орехи, корма для животных, бытовая химия',
        description_uk:
          'Стійкі багатошарові пакети з гнучким дном, zip-lock застібкою, єврослотом або штуцером. Повноколірний флексодрук, матова або глянцева ламінація, бар’єрний металізований шар.',
        description_ru:
          'Устойчивые многослойные пакеты с гибким дном, zip-lock застёжкой, еврослотом или штуцером. Полноцветная флексопечать, матовая или глянцевая ламинация, барьерный металлизированный слой.',
        image_url: '/images/cat-doypack.jpg',
        badge_uk: 'Хіт продажів',
        badge_ru: 'Хит продаж',
        materials_spec: 'PET 12 + MET-PET 12 + PE 70',
        thickness_range: '80–130 мкм',
        min_order_kg: 50,
        default_material_code: 'PET',
        default_thickness: 95,
        default_width: 0.36,
        is_featured: 1,
        sort_order: 1,
      },
      {
        slug: 'flow-pack-rolls',
        category: 'rolls',
        title_uk: 'Рулонна упаковка та Флоупаки',
        title_ru: 'Рулонная упаковка и Флоупаки',
        subtitle_uk: 'Кондитерка, морозиво, батончики, випічка, глазуровані сирки, мило',
        subtitle_ru: 'Кондитерка, мороженое, батончики, выпечка, глазированные сырки, мыло',
        description_uk:
          'Одношарові та багатошарові полімерні плівки в рулонах для високошвидкісних горизонтальних і вертикальних фасувальних автоматів. Точна фотомітка, стабільне ковзання та висока якість флексодруку.',
        description_ru:
          'Однослойные и многослойные полимерные плёнки в рулонах для высокоскоростных горизонтальных и вертикальных фасовочных автоматов. Точная фотометка, стабильное скольжение и высокое качество флексопечати.',
        image_url: '/images/cat-flowpack.jpg',
        badge_uk: 'Від 50 кг',
        badge_ru: 'От 50 кг',
        materials_spec: 'BOPP 20–40 / BOPP + CPP / BOPP Pearl',
        thickness_range: '20–65 мкм',
        min_order_kg: 50,
        default_material_code: 'BOPP',
        default_thickness: 30,
        default_width: 0.42,
        is_featured: 1,
        sort_order: 2,
      },
      {
        slug: 'sachet-sticks',
        category: 'pouches',
        title_uk: 'Пакети Саше та Стік-паки',
        title_ru: 'Пакеты Саше и Стик-паки',
        subtitle_uk: 'Спеції, приправи, косметичні маски, кава 3-в-1, соуси, гігієна',
        subtitle_ru: 'Специи, приправы, косметические маски, кофе 3-в-1, соусы, гигиена',
        description_uk:
          'Герметична три- або чотиришовна порційна упаковка з високим захистом від вологи, ультрафіолету та втрати аромату. Ідеально підходить для автоматичних вертикальних ліній фасування.',
        description_ru:
          'Герметичная трёх- или четырёхшовная порционная упаковка с высокой защитой от влаги, ультрафиолета и потери аромата. Идеально подходит для автоматических вертикальных линий фасовки.',
        image_url: '/images/cat-sachet-grocery.jpg',
        badge_uk: 'Високий бар’єр',
        badge_ru: 'Высокий барьер',
        materials_spec: 'PET 12 + AL/MET + PE 50',
        thickness_range: '60–110 мкм',
        min_order_kg: 50,
        default_material_code: 'MET_PET',
        default_thickness: 75,
        default_width: 0.3,
        is_featured: 1,
        sort_order: 3,
      },
      {
        slug: 'food-dairy-grocery',
        category: 'food',
        title_uk: 'Упаковка для молочних і бакалійних продуктів',
        title_ru: 'Упаковка для молочных и бакалейных продуктов',
        subtitle_uk: 'Молоко, кефір, макарони, крупи, цукор, борошно, заморожені напівфабрикати',
        subtitle_ru: 'Молоко, кефир, макароны, крупы, сахар, мука, замороженные полуфабрикаты',
        description_uk:
          'Морозостійкі та міцні на прокол плівки з харчовим допуском. Стійкі до низьких температур до -25°C, агресивного жирового середовища та механічних навантажень при транспортуванні.',
        description_ru:
          'Морозостойкие и прочные на прокол плёнки с пищевым допуском. Устойчивы к низким температурам до -25°C, агрессивной жировой среде и механическим нагрузкам при транспортировке.',
        image_url: '/images/hero-flexo.jpg',
        badge_uk: 'Харчовий допуск',
        badge_ru: 'Пищевой допуск',
        materials_spec: 'LDPE 60–90 / BOPP + PE',
        thickness_range: '40–100 мкм',
        min_order_kg: 50,
        default_material_code: 'LDPE',
        default_thickness: 70,
        default_width: 0.5,
        is_featured: 1,
        sort_order: 4,
      },
      {
        slug: 'nonfood-household',
        category: 'nonfood',
        title_uk: 'Нехарчова упаковка та побутова хімія',
        title_ru: 'Непищевая упаковка и бытовая химия',
        subtitle_uk: 'Пральні порошки, вологі серветки, засоби гігієни, добрива, будівельні суміші',
        subtitle_ru: 'Стиральные порошки, влажные салфетки, средства гигиены, удобрения, стройсмеси',
        description_uk:
          'Хімічно стійкі багатошарові комбінації з підвищеною міцністю швів і захистом фарбового шару між шарами ламінату (міжшаровий друк).',
        description_ru:
          'Химически стойкие многослойные комбинации с повышенной прочностью швов и защитой красочного слоя между слоями ламината (межслойная печать).',
        image_url: '/images/cat-sachet-grocery.jpg',
        badge_uk: 'Хімстійка',
        badge_ru: 'Химстойкая',
        materials_spec: 'PET + PE / PA + PE',
        thickness_range: '70–140 мкм',
        min_order_kg: 50,
        default_material_code: 'PA',
        default_thickness: 90,
        default_width: 0.45,
        is_featured: 0,
        sort_order: 5,
      },
      {
        slug: 'snacks-confectionery',
        category: 'food',
        title_uk: 'Упаковка для снеків та кондитерських виробів',
        title_ru: 'Упаковка для снеков и кондитерских изделий',
        subtitle_uk: 'Чіпси, сухарики, насіння, горішки, печиво, вафлі, цукерки',
        subtitle_ru: 'Чипсы, сухарики, семечки, орешки, печенье, вафли, конфеты',
        description_uk:
          'Яскравий високолініатурний флексодрук до 8 кольорів + вибірковий матовий лак, що виділяє продукт на полиці рітейлу. Захист від згіркнення та збереження хрусткості.',
        description_ru:
          'Яркая высоколиниатурная флексопечать до 8 цветов + выборочный матовый лак, выделяющий продукт на полке ритейла. Защита от прогоркания и сохранение хруста.',
        image_url: '/images/cat-flowpack.jpg',
        badge_uk: 'Преміум друк',
        badge_ru: 'Премиум печать',
        materials_spec: 'BOPP 20 + MET-BOPP 20',
        thickness_range: '35–55 мкм',
        min_order_kg: 50,
        default_material_code: 'BOPP',
        default_thickness: 40,
        default_width: 0.38,
        is_featured: 0,
        sort_order: 6,
      },
    ];

    const stmt = db.prepare(`
      INSERT INTO products
      (slug, category, title_uk, title_ru, subtitle_uk, subtitle_ru, description_uk, description_ru, image_url, badge_uk, badge_ru, materials_spec, thickness_range, min_order_kg, default_material_code, default_thickness, default_width, is_featured, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of products) {
      stmt.run(
        p.slug,
        p.category,
        p.title_uk,
        p.title_ru,
        p.subtitle_uk,
        p.subtitle_ru,
        p.description_uk,
        p.description_ru,
        p.image_url,
        p.badge_uk,
        p.badge_ru,
        p.materials_spec,
        p.thickness_range,
        p.min_order_kg,
        p.default_material_code,
        p.default_thickness,
        p.default_width,
        p.is_featured,
        p.sort_order
      );
    }
  }

  // 5. FAQs
  const faqCount = db.prepare('SELECT COUNT(*) as c FROM faqs').get().c;
  if (faqCount === 0) {
    const faqs = [
      {
        q_uk: 'Яке мінімальне замовлення гнучкої упаковки?',
        q_ru: 'Какой минимальный заказ гибкой упаковки?',
        a_uk: 'Мінімальна партія в PoligrafPlast стартує всього від 50 кг плівки одного виду. Скористайтеся нашим онлайн-калькулятором вище, щоб точно перевести потрібний метраж або кількість пакетів у кілограми.',
        a_ru: 'Минимальная партия в PoligrafPlast стартует всего от 50 кг плёнки одного вида. Воспользуйтесь нашим онлайн-калькулятором выше, чтобы точно перевести нужный метраж или количество пакетов в килограммы.',
        sort: 1,
      },
      {
        q_uk: 'Від чого залежить вартість тиражу упаковки?',
        q_ru: 'От чего зависит стоимость тиража упаковки?',
        a_uk: 'Ціна формується з типу та структури матеріалу (одношарова плівка або багатошаровий ламінат), товщини в мікронах (мкм), ширини рулону, кількості кольорів флексодруку та загального обсягу замовлення в кілограмах.',
        a_ru: 'Цена формируется из типа и структуры материала (однослойная плёнка или многослойный ламинат), толщины в микронах (мкм), ширины рулона, количества цветов флексопечати и общего объёма заказа в килограммах.',
        sort: 2,
      },
      {
        q_uk: 'Чи допомагаєте ви з дизайном та додрукарською підготовкою?',
        q_ru: 'Помогаете ли вы с дизайном и допечатной подготовкой?',
        a_uk: 'Так! Наш відділ дизайну та додрукарської підготовки адаптує ваш макет під вимоги флексодруку, зробить трепінг, кольороподіл, розставить фотомітки або розробить дизайн упаковки з нуля.',
        a_ru: 'Да! Наш отдел дизайна и допечатной подготовки адаптирует ваш макет под требования флексопечати, выполнит треппинг, цветоделение, расставит фотометки или разработает дизайн упаковки с нуля.',
        sort: 3,
      },
      {
        q_uk: 'Як оплачуються флексоформи (кліше) при повторних замовленнях?',
        q_ru: 'Как оплачиваются флексоформы (клише) при повторных заказах?',
        a_uk: 'Комплект фотополімерних флексоформ виготовляється та оплачується лише один раз перед першим тиражем. Ми дбайливо зберігаємо ваші кліше на нашому складі, тому при повторних замовленнях ви за них більше не платите.',
        a_ru: 'Комплект фотополимерных флексоформ изготавливается и оплачивается только один раз перед первым тиражом. Мы бережно храним ваши клише на нашем складе, поэтому при повторных заказах вы за них больше не платите.',
        sort: 4,
      },
      {
        q_uk: 'Як перевіряється якість готової плівки та упаковки?',
        q_ru: 'Как проверяется качество готовой плёнки и упаковки?',
        a_uk: 'На виробничому майданчику PoligrafPlast у Дніпрі діє власна лабораторія контролю якості. Кожна партія проходить перевірку адгезії фарби, міцності ламінації та зварного шва, точності товщини та коефіцієнта тертя.',
        a_ru: 'На производственной площадке PoligrafPlast в Днепре работает собственная лаборатория контроля качества. Каждая партия проходит проверку адгезии краски, прочности ламинации и сварного шва, точности толщины и коэффициента трения.',
        sort: 5,
      },
    ];
    const stmt = db.prepare(
      'INSERT INTO faqs (question_uk, question_ru, answer_uk, answer_ru, sort_order) VALUES (?, ?, ?, ?, ?)'
    );
    for (const f of faqs) {
      stmt.run(f.q_uk, f.q_ru, f.a_uk, f.a_ru, f.sort);
    }
  }
}

seedDatabase();
