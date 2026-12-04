const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const bcrypt = require('bcrypt');
const { Client } = require('pg');

const DEMO_USERS = [
  {
    name: 'Ayesha Khan',
    email: 'ayesha.khan@shu.edu.pk',
    bio: 'BSCS 7th Sem • Always happy to help return lost items on campus.',
    phone: '0300-1122334',
  },
  {
    name: 'Bilal Ahmed',
    email: 'bilal.ahmed@shu.edu.pk',
    bio: 'BBA Student • Football team & Sports Complex regular.',
    phone: '0321-4455667',
  },
  {
    name: 'Zainab Fatima',
    email: 'zainab.fatima@shu.edu.pk',
    bio: 'Software Engineering • Library 2nd floor regular.',
    phone: '0333-7788990',
  },
  {
    name: 'Hamza Raza',
    email: 'hamza.raza@shu.edu.pk',
    bio: 'Electrical Engineering • Buying & selling lab gear and textbooks.',
    phone: '0345-9988776',
  },
];

async function run() {
  const client = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USER || process.env.DB_USERNAME || 'postgres',
    password: process.env.DB_PASSWORD || process.env.DB_PASS,
    database: process.env.DB_NAME || process.env.DB_DATABASE || 'lost_and_found',
  });
  await client.connect();

  const passwordHash = await bcrypt.hash('Password123!', 10);
  const userIds = [];

  for (const u of DEMO_USERS) {
    const existing = await client.query(`SELECT id FROM users WHERE email = $1`, [u.email]);
    if (existing.rows.length > 0) {
      userIds.push(existing.rows[0].id);
    } else {
      const ins = await client.query(
        `INSERT INTO users (name, email, password, role, bio, phone)
         VALUES ($1, $2, $3, 'user', $4, $5) RETURNING id`,
        [u.name, u.email, passwordHash, u.bio, u.phone],
      );
      userIds.push(ins.rows[0].id);
    }
  }

  // Primary user (for inbox / notifications demo)
  const firstUserRes = await client.query(`SELECT id, name FROM users ORDER BY id ASC LIMIT 1`);
  const primaryUserId = firstUserRes.rows[0]?.id || userIds[0];

  // Check if demo items already seeded
  const existingLost = await client.query(
    `SELECT id FROM lost_item WHERE title = 'Apple AirPods Pro (2nd Gen) in White Case'`,
  );
  if (existingLost.rows.length > 0) {
    console.log('Demo data already seeded. Skipping duplicate inserts.');
    await client.end();
    return;
  }

  const lostSeeds = [
    {
      title: 'Apple AirPods Pro (2nd Gen) in White Case',
      description: 'Left on the 2nd floor study table near the window in Central Library around 1:30 PM. Has a small scratch on the back hinge.',
      category: 'Electronics',
      location: 'Library',
      lat: 24.8607,
      lng: 67.0011,
      isUrgent: true,
      status: 'lost',
      imageUrl: '1766881078956-445313382.png',
      userId: userIds[0],
    },
    {
      title: 'SHU Student ID Card & Metro Card',
      description: 'Dropped near the FBS entrance stairs right after the 11 AM lecture. Blue lanyard attached.',
      category: 'ID Card / Documents',
      location: 'FBS',
      lat: 24.8618,
      lng: 67.0005,
      isUrgent: true,
      status: 'lost',
      imageUrl: '1766881380252-690418973.png',
      userId: userIds[1],
    },
    {
      title: 'Black Leather Wallet with University Card',
      description: 'Lost near the Sports Complex bleachers after the futsal match. Contains student ID and some cash.',
      category: 'Wallet / Bag',
      location: 'Sports Complex',
      lat: 24.863,
      lng: 67.0014,
      isUrgent: true,
      status: 'lost',
      imageUrl: '1766891168736-128542037.png',
      userId: userIds[2],
    },
    {
      title: 'Honda Motorcycle Keychain & Locker Key',
      description: 'Fell somewhere between the Masjid wudu area and the main walkway.',
      category: 'Keys',
      location: 'Masjid',
      lat: 24.8605,
      lng: 67.0029,
      isUrgent: false,
      status: 'lost',
      imageUrl: null,
      userId: userIds[3],
    },
    {
      title: 'Casio Scientific Calculator fx-991EX',
      description: 'Left on the bench at the Cricket Ground after afternoon break.',
      category: 'Electronics',
      location: 'Ground',
      lat: 24.8626,
      lng: 67.0032,
      isUrgent: false,
      status: 'lost',
      imageUrl: null,
      userId: userIds[0],
    },
    {
      title: 'Silver Helmet & Riding Gloves',
      description: 'Misplaced near Bike Parking Row B around 4 PM.',
      category: 'Accessories',
      location: 'Parking',
      lat: 24.8598,
      lng: 67.0004,
      isUrgent: false,
      status: 'lost',
      imageUrl: null,
      userId: userIds[1],
    },
  ];

  const lostIds = [];
  for (const l of lostSeeds) {
    const res = await client.query(
      `INSERT INTO lost_item (title, description, category, location, lat, lng, "isUrgent", status, "imageUrl", "createdById", "eventDate")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW()) RETURNING id`,
      [l.title, l.description, l.category, l.location, l.lat, l.lng, l.isUrgent, l.status, l.imageUrl, l.userId],
    );
    lostIds.push(res.rows[0].id);
  }

  const foundSeeds = [
    {
      title: 'HP 65W USB-C Laptop Charger',
      description: 'Found plugged into the wall socket at Cafeteria corner booth. Handed to cafe counter / available to claim.',
      category: 'Electronics',
      location: 'Cafeteria',
      lat: 24.8614,
      lng: 67.0018,
      status: 'found',
      imageUrl: '1766925725822-83000239.png',
      userId: userIds[2],
    },
    {
      title: 'Database Systems Textbook (Silberschatz)',
      description: 'Found in CS Block Lab 3 with handwritten sticky notes inside. Message me with your name written on page 1.',
      category: 'Books',
      location: 'CS Block',
      lat: 24.8621,
      lng: 67.0025,
      status: 'found',
      imageUrl: '1766937239800-619942479.png',
      userId: userIds[0],
    },
    {
      title: 'Stainless Steel Insulated Water Bottle',
      description: 'Matte navy bottle found at Main Gate security bench.',
      category: 'Accessories',
      location: 'Main Gate',
      lat: 24.8592,
      lng: 66.9998,
      status: 'resolved',
      imageUrl: null,
      userId: userIds[0],
    },
    {
      title: 'USB Flash Drive 64GB (SanDisk)',
      description: 'Found near Admin Block photocopy counter. Returned to owner!',
      category: 'Electronics',
      location: 'Admin Block',
      lat: 24.8602,
      lng: 67.0009,
      status: 'resolved',
      imageUrl: null,
      userId: userIds[2],
    },
  ];

  const foundIds = [];
  for (const f of foundSeeds) {
    const res = await client.query(
      `INSERT INTO found_item (title, description, category, location, lat, lng, status, "imageUrl", "createdById", "eventDate")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW()) RETURNING id`,
      [f.title, f.description, f.category, f.location, f.lat, f.lng, f.status, f.imageUrl, f.userId],
    );
    foundIds.push(res.rows[0].id);
  }

  const marketSeeds = [
    {
      listingType: 'sell',
      title: 'Casio fx-991EX ClassWiz Scientific Calculator',
      description: 'Original Casio ClassWiz in mint condition with slide cover. Used for 2 semesters only.',
      price: 3200,
      isNegotiable: true,
      category: 'Electronics',
      condition: 'like_new',
      location: 'FBS',
      status: 'available',
      imageUrl: '/uploads/1766881078956-445313382.png',
      userId: userIds[3],
    },
    {
      listingType: 'sell',
      title: 'Operating System Concepts + Compiler Design Bundle',
      description: 'Clean spiral-bound editions with zero torn pages. Great for 6th/7th semester.',
      price: 1800,
      isNegotiable: true,
      category: 'Books & Notes',
      condition: 'good',
      location: 'Library',
      status: 'available',
      imageUrl: '/uploads/1766937239800-619942479.png',
      userId: userIds[0],
    },
    {
      listingType: 'sell',
      title: 'Logitech Wireless Mouse M185',
      description: 'Includes nano USB receiver and fresh AA battery. Meetup at CS Block.',
      price: 2100,
      isNegotiable: false,
      category: 'Electronics',
      condition: 'like_new',
      location: 'CS Block',
      status: 'available',
      imageUrl: '/uploads/1766925725822-83000239.png',
      userId: userIds[2],
    },
    {
      listingType: 'buy',
      title: 'Looking for Arduino Uno + Breadboard Kit',
      description: 'Need an Arduino Uno starter kit for final year hardware prototype. Budget up to 3,500 PKR.',
      price: 3500,
      isNegotiable: true,
      category: 'Electronics',
      condition: null,
      location: 'Cafeteria',
      status: 'available',
      imageUrl: null,
      userId: userIds[1],
    },
    {
      listingType: 'buy',
      title: 'Want to Buy: Hostel Study Lamp (Rechargeable)',
      description: 'Looking for a warm LED desk lamp in good working condition.',
      price: 1500,
      isNegotiable: true,
      category: 'Hostel & Room',
      condition: null,
      location: 'Hostel',
      status: 'available',
      imageUrl: null,
      userId: userIds[0],
    },
    {
      listingType: 'sell',
      title: '16-inch Laptop Sleeve (Waterproof Charcoal)',
      description: 'Padded sleeve with front charger pocket. Sold to a junior at Main Gate!',
      price: 1400,
      isNegotiable: false,
      category: 'Accessories',
      condition: 'new',
      location: 'Main Gate',
      status: 'sold',
      imageUrl: '/uploads/1766891168736-128542037.png',
      userId: userIds[3],
    },
  ];

  const mktIds = [];
  for (const m of marketSeeds) {
    const res = await client.query(
      `INSERT INTO marketplace_items ("listingType", title, description, price, "isNegotiable", category, condition, location, status, "imageUrl", "imageUrls", "createdById")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`,
      [
        m.listingType,
        m.title,
        m.description,
        m.price,
        m.isNegotiable,
        m.category,
        m.condition,
        m.location,
        m.status,
        m.imageUrl,
        m.imageUrl ? m.imageUrl : null,
        m.userId,
      ],
    );
    mktIds.push(res.rows[0].id);
  }

  // Marketplace rating on sold item
  await client.query(
    `INSERT INTO marketplace_ratings ("listingId", "targetUserId", "raterId", stars, comment)
     VALUES ($1, $2, $3, 5, 'Super smooth meetup at Main Gate, sleeve was brand new!')`,
    [mktIds[5], userIds[3], userIds[1]],
  );

  // Comments & Replies on Lost, Found, and Marketplace
  const c1 = await client.query(
    `INSERT INTO comments (text, "itemId", "itemType", "userId")
     VALUES ('I saw someone hand a white AirPods case to the 2nd floor librarian around 2 PM!', $1, 'lost', $2) RETURNING id`,
    [lostIds[0], userIds[2]],
  );
  await client.query(
    `INSERT INTO comments (text, "itemId", "itemType", "userId", "parentId")
     VALUES ('Thank you so much Zainab! Going to check with the librarian right now.', $1, 'lost', $2, $3)`,
    [lostIds[0], userIds[0], c1.rows[0].id],
  );
  await client.query(
    `INSERT INTO comments (text, "itemId", "itemType", "userId")
     VALUES ('Is 2,800 PKR okay if I pick it up from FBS today?', $1, 'marketplace', $2)`,
    [mktIds[0], userIds[1]],
  );

  // Sample DM Conversation for primaryUserId (if different from userIds[0], else userIds[1])
  const chatPartnerId = primaryUserId !== userIds[0] ? userIds[0] : userIds[1];
  const [u1, u2] = primaryUserId < chatPartnerId ? [primaryUserId, chatPartnerId] : [chatPartnerId, primaryUserId];
  const convRes = await client.query(
    `INSERT INTO conversations ("user1Id", "user2Id", "itemType", "itemId", "itemTitle", "lastMessageAt")
     VALUES ($1, $2, 'lost', $3, $4, NOW()) RETURNING id`,
    [u1, u2, lostIds[0], 'Apple AirPods Pro (2nd Gen) in White Case'],
  );
  const convId = convRes.rows[0].id;
  await client.query(
    `INSERT INTO direct_messages ("conversationId", "senderId", text, "isRead")
     VALUES ($1, $2, 'Hi! I think I saw your AirPods case near the Library 2nd floor desk.', false)`,
    [convId, chatPartnerId],
  );

  // Notification for primaryUserId
  await client.query(
    `INSERT INTO notifications ("userId", type, message, "itemType", "itemId", "isRead")
     VALUES ($1, 'comment', 'Zainab Fatima commented on "Apple AirPods Pro (2nd Gen) in White Case"', 'lost', $2, false)`,
    [primaryUserId, lostIds[0]],
  );

  console.log('SEED_DEMO_COMPLETE:', {
    users: userIds.length,
    lost: lostIds.length,
    found: foundIds.length,
    marketplace: mktIds.length,
  });
  await client.end();
}

run().catch((e) => {
  console.error('SEED_FAILED:', e);
  process.exit(1);
});
