import type { Database } from './sqlite';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { addDays, todayIso } from './dates';
import { generatePassword, hashPassword } from './passwords';
import { DEFAULT_SETTINGS } from './settings-defaults';

/**
 * First start only: creates the owner account and, unless switched off, a few
 * sample tours and offers so the site is not empty during a review. The team can
 * edit or delete every sample item from the control panel.
 */
export async function seedIfEmpty(db: Database) {
  const hasUser = await db.prepare('SELECT 1 FROM users LIMIT 1').get();
  if (!hasUser) await createOwner(db);

  const hasSettings = await db.prepare('SELECT 1 FROM settings LIMIT 1').get();
  if (!hasSettings) {
    await db.transaction(async (tx) => {
      for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) await tx.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)').run(key, value);
    });
  }

  const hasTours = await db.prepare('SELECT 1 FROM tours LIMIT 1').get();
  const hasOffers = await db.prepare('SELECT 1 FROM offers LIMIT 1').get();
  if (!hasTours && !hasOffers && process.env.SEED_SAMPLE_CONTENT !== '0') await seedSamples(db);
}

async function createOwner(db: Database) {
  const email = (process.env.ADMIN_EMAIL || 'owner@example.com').trim().toLowerCase();
  let password = process.env.ADMIN_PASSWORD || '';
  const generated = password.length < 8;
  if (generated) password = generatePassword();
  // INSERT OR IGNORE: if two servers start at the same moment, only one owner is created.
  const { changes } = await db.prepare("INSERT OR IGNORE INTO users (email, name, password_hash, role) VALUES (?, ?, ?, 'owner')").run(email, 'Owner', hashPassword(password));
  if (!changes) return;
  if (generated) {
    const dataDir = process.env.DATA_DIR || './data';
    const note = `Control panel login\nEmail: ${email}\nPassword: ${password}\n\nChange this password from Settings after signing in, then delete this file.\n`;
    try {
      writeFileSync(join(dataDir, 'FIRST-LOGIN.txt'), note, { mode: 0o600 });
    } catch {
      /* the log line below still has it */
    }
    console.log(`\n[setup] Control panel account created.\n[setup] Email: ${email}\n[setup] Password: ${password}\n[setup] (also saved in ${join(dataDir, 'FIRST-LOGIN.txt')})\n`);
  }
}

async function seedSamples(db: Database) {
  const today = todayIso();
  const nextMonthStart = (months: number, day: number) => {
    const [y, m] = today.split('-').map(Number) as [number, number];
    const date = new Date(Date.UTC(y, m - 1 + months, day));
    return date.toISOString().slice(0, 10);
  };

  const tours = [
    {
      title: 'Kashmir Valley Escape',
      destination: 'Srinagar, Gulmarg & Pahalgam',
      days: 6,
      price: 28500,
      featured: 1,
      summary: 'Houseboat nights on Dal Lake, a gondola ride in Gulmarg and slow walks along the Lidder river in Pahalgam.',
      description:
        'Six unhurried days across the three valleys most people come to Kashmir for.\n\nWe begin with two nights on a family-run houseboat on Dal Lake, with a shikara ride at sunrise and an evening in the old city. From there we drive to Gulmarg for the gondola and a day in the meadows, then on to Pahalgam, where the days are for Betaab Valley, Aru and long walks by the river.\n\nIncluded: stays on a twin-sharing basis, breakfast and dinner, all transfers in a private vehicle, and a local guide in each valley.\nNot included: flights to Srinagar, gondola tickets and pony rides.',
      dates: [nextMonthStart(1, 6), nextMonthStart(1, 20), nextMonthStart(2, 10)],
    },
    {
      title: 'Spiti Valley Road Journey',
      destination: 'Shimla, Kaza & Chandratal',
      days: 8,
      price: 34900,
      featured: 1,
      summary: 'A high-altitude loop through Kinnaur and Spiti, with monastery mornings and a night beside Chandratal lake.',
      description:
        'Eight days on one of the most beautiful roads in the country, at a pace that lets everyone acclimatise.\n\nWe drive up through Kinnaur to Kalpa, cross into Spiti at Tabo, and spend three nights around Kaza with visits to Key Monastery, Langza and Hikkim. The journey ends with a night in camps near Chandratal before we return over Kunzum Pass.\n\nIncluded: homestays and camps, all meals in Spiti, an experienced mountain driver, oxygen on board and a trip lead throughout.\nNot included: travel to Shimla and personal expenses.',
      dates: [nextMonthStart(5, 2), nextMonthStart(5, 16), nextMonthStart(6, 6)],
    },
    {
      title: 'Kerala Backwaters & Munnar',
      destination: 'Kochi, Munnar & Alleppey',
      days: 5,
      price: 22000,
      featured: 1,
      summary: 'Tea-covered hills in Munnar, a night on a private houseboat and a walking tour of Fort Kochi.',
      description:
        'A short, easy trip that fits a long weekend plus a couple of days.\n\nStart in Fort Kochi with an evening walk past the Chinese fishing nets. Two nights in Munnar give you time for the tea estates, Eravikulam and Mattupetty. We finish with a private houseboat through the Alleppey backwaters, with meals cooked on board.\n\nIncluded: hotels and one night on a houseboat, breakfast daily, all meals on the houseboat, and a private car with driver.\nNot included: flights and entry tickets.',
      dates: [nextMonthStart(1, 12), nextMonthStart(2, 2), nextMonthStart(2, 23)],
    },
    {
      title: 'Rajasthan Royal Circuit',
      destination: 'Jaipur, Jodhpur & Udaipur',
      days: 7,
      price: 31500,
      featured: 0,
      summary: 'Forts, old bazaars and lake palaces across three of Rajasthan’s great cities, with heritage stays along the way.',
      description:
        'A week through the classic Rajasthan circuit, planned around the cooler hours of the day.\n\nIn Jaipur we see Amber Fort early and keep the afternoons for the old city. Jodhpur brings Mehrangarh and the blue lanes below it, and the trip ends in Udaipur with a boat on Lake Pichola and an evening at the City Palace.\n\nIncluded: heritage hotels, breakfast daily, a private car with driver and guided visits at the main forts.\nNot included: train or flight to Jaipur and back from Udaipur, and monument tickets.',
      dates: [nextMonthStart(1, 15), nextMonthStart(2, 14)],
    },
  ];

  const TOUR_SQL =
    'INSERT INTO tours (title, destination, duration_days, price, summary, description, is_published, is_featured) VALUES (?, ?, ?, ?, ?, ?, 1, ?)';
  const DATE_SQL = 'INSERT INTO tour_dates (tour_id, start_date) VALUES (?, ?)';
  const OFFER_SQL = 'INSERT INTO offers (title, highlight, details, terms, valid_from, valid_until, tour_id, is_published) VALUES (?, ?, ?, ?, ?, ?, ?, 1)';

  await db.transaction(async (tx) => {
    // Another server may have filled the samples a moment ago.
    if (await tx.prepare('SELECT 1 FROM tours LIMIT 1').get()) return;
    const ids: number[] = [];
    for (const tour of tours) {
      const { lastInsertRowid } = await tx.prepare(TOUR_SQL).run(tour.title, tour.destination, tour.days, tour.price, tour.summary, tour.description, tour.featured);
      ids.push(Number(lastInsertRowid));
      for (const date of tour.dates) await tx.prepare(DATE_SQL).run(lastInsertRowid, date);
    }
    await tx.prepare(OFFER_SQL).run(
      'Early-bird price for Spiti',
      '₹3,000 off',
      'Book any Spiti Valley departure before the offer ends and pay ₹3,000 less per person.',
      'Valid on new bookings only. Cannot be combined with other offers.',
      today,
      addDays(today, 45),
      ids[1] ?? null,
    );
    await tx.prepare(OFFER_SQL).run(
      'Travel as a group of six',
      '10% off',
      'Groups of six or more travelling together get 10% off the tour price on any of our trips.',
      'All travellers must be on the same booking and departure date.',
      today,
      addDays(today, 90),
      null,
    );
    await tx.prepare(OFFER_SQL).run(
      'Festive weekend in Kerala',
      '₹2,000 off',
      'A festive-season discount on the Kerala Backwaters & Munnar trip.',
      '',
      addDays(today, -40),
      addDays(today, -5),
      ids[2] ?? null,
    );
  });
}
