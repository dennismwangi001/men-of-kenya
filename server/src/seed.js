'use strict';

const bcrypt = require('bcryptjs');
const { db } = require('./db');
const { COUNTIES } = require('./counties');

const FORCE = process.argv.includes('--force');
const NO_DEMO = process.argv.includes('--no-demo');

// Deterministic PRNG so repeated seeds produce the same demo community.
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function alreadySeeded() {
  const r = db.prepare('SELECT COUNT(*) AS n FROM users').get();
  return r.n > 0;
}

function reset() {
  for (const t of ['notifications', 'post_likes', 'comments', 'posts', 'event_attendees', 'events',
    'group_members', 'groups', 'reports', 'resources',
    'opportunity_interests', 'opportunities', 'email_verifications', 'users',
    'user_streaks', 'prompts']) {
    db.exec(`DELETE FROM ${t};`);
  }
  db.exec(`DELETE FROM sqlite_sequence WHERE name IN
    ('users','groups','posts','comments','events','reports','resources','opportunities','prompts');`);
}

function seed() {
  if (alreadySeeded() && !FORCE) {
    console.log('Database already has data. Use "npm run seed -- --force" to reset and reseed.');
    return;
  }
  if (FORCE) reset();

  const hash = (p) => bcrypt.hashSync(p, 10);

  const insertUser = db.prepare(`
    INSERT INTO users (id, full_name, email, password_hash, county, age_group, interests, bio, avatar_color, role, is_founding)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  const people = [
    ['MoK Admin', 'adminmok@gmail.com', hash('dennis001$'), 'Nairobi', 'adult',
      JSON.stringify(['Leadership', 'Business']), 'Platform steward. Keeps MoK safe and useful.', '#0b6b3a', 'admin'],
    ['MoK Moderator', 'moderamok@gmail.com', hash('modmok001$'), 'Nairobi', 'adult',
      JSON.stringify(['Wellness']), 'Community moderator and safeguarding lead.', '#1f6feb', 'moderator'],
    ['Brian Otieno', 'brian@example.com', hash('Member@1234'), 'Nairobi', 'young',
      JSON.stringify(['Business', 'Technology']), 'Building a logistics startup in Nairobi. Happy to talk shop.', '#b45309', 'member'],
    ['Kevin Mwangi', 'kevin@example.com', hash('Member@1234'), 'Nakuru', 'adult',
      JSON.stringify(['Farming', 'Fatherhood']), 'Farmer and father of two. Believer in small-group brotherhood.', '#7c3aed', 'member'],
    ['Samuel Kipchoge', 'samuel@example.com', hash('Member@1234'), 'Uasin Gishu', 'adult',
      JSON.stringify(['Fitness', 'Recreation']), 'Runner. Let us meet and train together.', '#dc2626', 'member'],
    ['Yusuf Ali', 'yusuf@example.com', hash('Member@1234'), 'Mombasa', 'adult',
      JSON.stringify(['Business', 'Recreation']), 'Coastal trader. Organising meetups in Mombasa.', '#0891b2', 'member'],
    ['Dennis Wafula', 'dennis@example.com', hash('Member@1234'), 'Kisumu', 'young',
      JSON.stringify(['Technology', 'Mentorship']), 'Developer in Kisumu looking for a mentor.', '#059669', 'member'],
    ['Peter Kamau', 'peter@example.com', hash('Member@1234'), 'Nairobi', 'adult',
      JSON.stringify(['Wellness', 'Leadership']), 'Recovering and rebuilding, one day at a time.', '#334155', 'member']
  ];
  let uidSeq = 0;
  for (const p of people) insertUser.run(++uidSeq, ...p);

  let gidSeq = 0;
  const insertGroup = db.prepare(`
    INSERT INTO groups (id, name, description, county, interest, audience, min_age, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const groups = [
    ['Nairobi Young Professionals', 'Young working men in Nairobi building careers and businesses.', 'Nairobi', 'Business', 'young', 18, 3],
    ['Kisumu Fathers\u2019 Circle', 'Fathers supporting each other on parenting, family and finances.', 'Kisumu', 'Fatherhood', 'adult', 18, 7],
    ['Mombasa Entrepreneurs', 'Coastal traders and founders sharing opportunities and suppliers.', 'Mombasa', 'Business', 'all', 18, 6],
    ['Eldoret Men\u2019s Fitness Group', 'Morning runs, gym and football around Uasin Gishu.', 'Uasin Gishu', 'Fitness', 'all', 18, 5],
    ['Men in Tech Kenya', 'Developers, designers and digital hustlers nationwide.', 'National', 'Technology', 'all', 18, 3],
    ['Men Recovering Together', 'A private, judgement-free circle for men in recovery.', 'National', 'Wellness', 'adult', 18, 8],
    ['Farmers\u2019 Cooperative Circle', 'Agribusiness, land and markets for men in farming.', 'Nakuru', 'Farming', 'all', 18, 4],
    ['Mombasa Hikers & Outdoor', 'Hikes, fishing and outdoor meetups on the coast.', 'Mombasa', 'Recreation', 'all', 18, 6],
    ['Chama & Sacco Circle', 'Savings, table banking and investment groups for men building wealth together.', 'National', 'Money', 'all', 18, 3],
    ['Boda Boda & Transport Hustlers', 'Riders, matatu and taxi operators sharing routes, safety and income tips.', 'National', 'Transport', 'all', 18, 6],
    ['Fundis & Contractors Circle', 'Masons, electricians, plumbers and contractors \u2014 tenders, rates and jobs.', 'National', 'Construction', 'all', 18, 5],
    ['Job Hunters & Interview Prep', 'CVs, interviews and referrals for young men entering the job market.', 'National', 'Career', 'young', 18, 7],
    ['Debt & Loan Stress Circle', 'Private help for men dealing with loans, CRB and money pressure.', 'National', 'Money', 'all', 18, 4],
    ['Betting & Gambling Recovery', 'A judgement-free circle for men cutting down or quitting betting.', 'National', 'Recovery', 'all', 18, 8],
    ['Grief & Loss Circle', 'Men supporting each other through the loss of loved ones.', 'National', 'Wellness', 'all', 18, 8],
    ['Single Fathers Circle', 'Fathers raising children alone \u2014 practical and emotional support.', 'National', 'Fatherhood', 'all', 18, 4],
    ['Young Fathers Under 30', 'Young dads balancing work, school and family.', 'National', 'Fatherhood', 'young', 18, 3],
    ['Men of Faith Fellowship', 'Brothers growing in faith, prayer and purpose together.', 'National', 'Faith', 'all', 18, 2],
    ['Diaspora Men', 'Kenyans abroad \u2014 connecting, investing back home and staying rooted.', 'National', 'Diaspora', 'all', 18, 3],
    ['Football & Rugby Fans', 'Harambee Stars, Shujaa and weekend match talk.', 'National', 'Sports', 'all', 18, 5]
  ];
  for (const g of groups) insertGroup.run(++gidSeq, ...g);

  const joinGroup = db.prepare('INSERT OR IGNORE INTO group_members (group_id, user_id) VALUES (?, ?)');
  const memberships = [
    [1, 3], [1, 7], [2, 7], [2, 4], [3, 6], [3, 3], [4, 5], [5, 3], [5, 7],
    [6, 8], [7, 4], [8, 6], [8, 5],
    [9, 3], [9, 7], [10, 6], [10, 5], [11, 5], [11, 3], [12, 7], [12, 3],
    [13, 4], [13, 7], [14, 8], [14, 4], [15, 8], [15, 3], [16, 4], [16, 7],
    [17, 3], [17, 7], [18, 2], [18, 8], [19, 3], [19, 6], [20, 5], [20, 6]
  ];
  for (const m of memberships) joinGroup.run(...m);

  let pidSeq = 0;
  const insertPost = db.prepare(`
    INSERT INTO posts (id, user_id, group_id, content, category, is_anonymous)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const posts = [
    [3, 1, 'Just closed my first client for my delivery business. Two years of grinding. If you are starting out, keep going \u2014 the first yes changes everything.', 'Business', 0],
    [8, 6, 'I have been sober for 90 days today. I could not have done it alone. Thank you to the brothers who check on me.', 'Wellness', 0],
    [4, null, 'I am 34 and feel like I have failed compared to my age mates. Losing my job hit hard. How do you rebuild confidence when you feel behind?', 'Wellness', 1],
    [4, 2, 'Fathers: how do you balance long work hours and being present at home? I keep failing at this and it is affecting my marriage.', 'Fatherhood', 0],
    [6, 3, 'Looking for a supplier of quality printing services in Mombasa. Any trusted referrals from the brothers here?', 'Business', 0],
    [7, 5, 'Anyone else learning web development? I want a study partner for African Dev jobs. Anonymous for now but ready to link up.', 'Technology', 1],
    [5, 4, 'Saturday 6am run at Eldoret Sports Club. All paces welcome, we finish with tea. Come let us move.', 'Fitness', 0],
    [7, 5, 'Got my first internship after 40 rejections. To young men out there: rejection is redirection. Sharpen your skills and keep applying.', 'Career', 0],
    [8, null, 'Struggling with grief after losing my dad. Some days I cannot talk to family. This space helps me feel less alone.', 'Wellness', 1]
  ];
  for (const p of posts) insertPost.run(++pidSeq, ...p);

  const insertComment = db.prepare('INSERT INTO comments (post_id, user_id, content, is_anonymous) VALUES (?, ?, ?, ?)');
  const comments = [
    [1, 7, 'Congratulations bro! What product do you deliver?', 0],
    [1, 6, 'This is the motivation I needed today.', 0],
    [2, 3, 'Proud of you. Keep showing up.', 0],
    [3, 6, 'You are not behind, you are building. Small steps count.', 1],
    [4, 7, 'Quality time beats quantity. Even one meal together matters.', 0],
    [7, 4, 'Well done! Which field are you interning in?', 0]
  ];
  for (const c of comments) insertComment.run(...c);

  const like = db.prepare('INSERT OR IGNORE INTO post_likes (post_id, user_id, reaction) VALUES (?, ?, ?)');
  const likes = [
    [1, 7, 'respect'], [1, 6, 'strength'], [1, 4, 'with_you'],
    [2, 3, 'strength'], [2, 7, 'strength'], [2, 5, 'respect'],
    [7, 6, 'with_you'], [7, 3, 'respect'], [8, 4, 'strength'], [3, 6, 'with_you']
  ];
  for (const l of likes) like.run(...l);

  let eidSeq = 0;
  const insertEvent = db.prepare(`
    INSERT INTO events (id, title, description, county, location, starts_at, max_attendees, cost, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const events = [
    ['Nairobi Business Networking Brunch', 'Meet fellow founders, share opportunities and find collaborators.', 'Nairobi', 'Kilimani Community Hall', '2027-01-17T10:00', 40, 'KES 500', 3],
    ['Saturday Morning Run \u2013 Eldoret', 'All-paces friendly run followed by tea and conversation.', 'Uasin Gishu', 'Eldoret Sports Club', '2027-01-10T06:00', 30, 'Free', 5],
    ['Fathers\u2019 Talk \u2013 Kisumu', 'Open conversation on fatherhood, money and family.', 'Kisumu', 'Milimani Social Hall', '2027-01-24T14:00', 25, 'Free', 7],
    ['Mombasa Coastal Hike', 'Beginner-friendly hike with a safety briefing. No alcohol.', 'Mombasa', 'Haller Park Gate', '2027-02-01T07:00', 35, 'KES 300', 6],
    ['Men\u2019s Wellness Circle (Online)', 'A moderated online circle on stress, loss and resilience.', 'National', 'Online', '2027-01-15T19:00', 50, 'Free', 2]
  ];
  for (const e of events) insertEvent.run(++eidSeq, ...e);

  const attend = db.prepare('INSERT OR IGNORE INTO event_attendees (event_id, user_id) VALUES (?, ?)');
  for (const a of [[1, 7], [1, 3], [2, 3], [2, 4], [3, 4], [4, 7], [5, 8]]) attend.run(...a);

  const insertResource = db.prepare('INSERT INTO resources (title, category, body, contact, is_crisis) VALUES (?, ?, ?, ?, ?)');
  const resources = [
    ['If you are in immediate danger', 'Crisis', 'If you may hurt yourself or someone else, reach out for human help right now. You are not a burden \u2014 this moment can pass with support.',
      'Emergency: 999 or 112 \u00b7 Kenya Red Cross: 1199', 1],
    ['Befrienders Kenya \u2013 Emotional Support', 'Crisis', 'Free, confidential emotional support by trained volunteers, 24/7.',
      '+254 722 178 177', 1],
    ['Understanding Depression in Men', 'Wellness', 'Depression can look like anger, withdrawal or overwork in men. It is a health condition, not weakness. Sleep, movement, talking and professional care all help.', '', 0],
    ['Dealing with Grief and Loss', 'Wellness', 'Grief has no timetable. Name what you feel, keep routines gentle, and let trusted people in. Professional counselling helps when grief feels stuck.', '', 0],
    ['Money Stress and Pressure', 'Wellness', 'Financial pressure is one of the biggest silent burdens for men. Breaking it into small, written steps and talking to others reduces shame.', '', 0],
    ['Fatherhood: Being Present', 'Family', 'Presence beats perfection. A short daily check-in with your children builds more than occasional grand gestures.', '', 0],
    ['Building Healthy Friendships', 'Wellness', 'Real friendship needs regular contact and honesty. Two or three trusted men who know your real life is worth more than many acquaintances.', '', 0],
    ['Starting a Small Business', 'Business', 'Start with a problem people pay to solve, validate with real customers, keep records, and separate personal and business money from day one.', '', 0],
    ['Substance Use and Recovery', 'Wellness', 'Recovery works best with support: peer circles, professional help, and structure. Relapse is not the end \u2014 reach out and restart.', '', 0]
  ];
  for (const r of resources) insertResource.run(...r);

  /* ----------------------------------------------------------------------
   * Demo county presence — so a member joining any county finds brothers
   * already there. Every generated profile is flagged is_demo = 1 and shares
   * one password (printed below). Wipe it any time with:
   *   npm run seed -- --force
   * -------------------------------------------------------------------- */
  const demoHash = hash('Demo@1234');
  const insertDemoUser = db.prepare(`
    INSERT INTO users (id, full_name, email, password_hash, county, age_group, interests, bio, avatar_color, is_demo)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  const rnd = mulberry32(20261230);
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const sample = (arr, n) => {
    const c = [...arr]; const out = [];
    while (out.length < n && c.length) out.push(c.splice(Math.floor(rnd() * c.length), 1)[0]);
    return out;
  };

  const FIRST = ['Brian', 'Kevin', 'Samuel', 'Dennis', 'Peter', 'John', 'James', 'Michael', 'Joseph',
    'Daniel', 'David', 'Erick', 'Fredrick', 'George', 'Anthony', 'Paul', 'Simon', 'Victor', 'Elijah',
    'Moses', 'Alfred', 'Collins', 'Nicholas', 'Bernard', 'Vincent', 'Martin', 'Patrick', 'Stephen',
    'Timothy', 'Isaac', 'Abel', 'Boniface', 'Cyrus', 'Douglas', 'Emmanuel', 'Geoffrey', 'Hillary', 'Ian', 'Julius'];
  const LAST = ['Otieno', 'Mwangi', 'Kipchoge', 'Wafula', 'Kamau', 'Odhiambo', 'Njoroge', 'Kiptoo',
    'Omondi', 'Maina', 'Wanjala', 'Mutua', 'Kariuki', 'Barasa', 'Cheruiyot', 'Njenga', 'Kimani',
    'Rotich', 'Ochieng', 'Mugo', 'Kilonzo', 'Langat', 'Ndungu', 'Onyango', 'Mwenda', 'Chebet',
    'Sifuna', 'Kirui', 'Mureithi', 'Ogutu', 'Kibirige'];
  const INTEREST_POOL = ['Business', 'Technology', 'Fitness', 'Fatherhood', 'Wellness', 'Farming',
    'Recreation', 'Mentorship', 'Leadership', 'Faith', 'Career', 'Education'];
  const CIRCLE_INTEREST = ['Business', 'Farming', 'Fitness', 'Wellness', 'Recreation', 'Mentorship', 'Career'];
  const COLORS_D = ['#0b6b3a', '#b45309', '#7c3aed', '#dc2626', '#0891b2', '#059669', '#1f6feb', '#334155'];
  const BIOS = [
    'Finding my footing and glad to be among men who get it.',
    'Believer in small circles, honest talk and steady work.',
    'Building something small and learning as I go.',
    'Here to grow, share and lift the next man up.',
    'Father, hustler and lifelong student.'
  ];
  const POST_TEMPLATES = [
    ['General', (c) => `Any brothers in ${c} up for a Saturday morning run? Looking for training partners.`],
    ['Business', (c) => `Just settled back in ${c}. Who is building something here? Let us link up and share ideas.`],
    ['Money', (c) => `Planting season is here in ${c}. Anyone open to sharing inputs and market leads?`],
    ['Career', (c) => `Looking for a mentor around ${c} \u2014 business or career. I am ready to learn and put in the work.`],
    ['Wellness', (c) => `Rough week. Grateful for this space. Any man in ${c} free for a coffee and an honest talk?`],
    ['Encouragement', (c) => `${c} brothers: any trusted fundi or supplier you can recommend? Growing my small business.`]
  ];

  const memberIds = new Map();
  const usedEmails = new Set();

  // Demo county presence — skipped entirely when seeding with --no-demo, which
  // is how you prepare a clean database for real members.
  if (!NO_DEMO) COUNTIES.forEach((county, ci) => {
    const ageCycle = ['adult', 'young', 'adult'];
    const ids = [];
    for (let k = 0; k < 3; k++) {
      const first = FIRST[(ci * 3 + k) % FIRST.length];
      const last = LAST[(ci * 5 + k) % LAST.length];
      const slug = (s) => s.toLowerCase().replace(/[^a-z]/g, '');
      let email = `${slug(first)}.${slug(last)}@demo.mok`;
      let n = 2;
      while (usedEmails.has(email)) email = `${slug(first)}.${slug(last)}${n++}@demo.mok`;
      usedEmails.add(email);
      const info = insertDemoUser.run(
        ++uidSeq,
        `${first} ${last}`, email, demoHash, county, ageCycle[k],
        JSON.stringify(sample(INTEREST_POOL, 2)), pick(BIOS), COLORS_D[(ci + k) % COLORS_D.length]
      );
      ids.push(Number(info.lastInsertRowid));
    }
    memberIds.set(county, ids);

    const g = insertGroup.run(
      ++gidSeq,
      `${county} Men\u2019s Circle`,
      `Men from ${county} meeting to talk honestly, support each other and build together.`,
      county, CIRCLE_INTEREST[ci % CIRCLE_INTEREST.length], 'all', 18, ids[0]
    );
    const gid = Number(g.lastInsertRowid);
    for (const uid of ids) joinGroup.run(gid, uid);

    const [cat, make] = POST_TEMPLATES[ci % POST_TEMPLATES.length];
    const pid = Number(insertPost.run(++pidSeq, ids[1], gid, make(county), cat, 0).lastInsertRowid);
    like.run(pid, ids[0], 'strength');
    like.run(pid, ids[2], 'respect');
  });

  // Extra meetups so the Meetups page feels alive outside the big cities.
  const EVENT_COUNTIES = ['Kiambu', 'Nakuru', 'Kakamega', 'Machakos', 'Meru', 'Nyeri', 'Kisii', 'Kilifi', 'Garissa', 'Turkana'];
  const EVENT_TEMPLATES = [
    (c) => [`${c} Brothers\u2019 Breakfast`, `An easy morning of food, honest conversation and new connections in ${c}.`, `${c} Town`],
    (c) => [`${c} Saturday Run`, `All-paces friendly run followed by tea. Come let us move together.`, `${c} Stadium`],
    (c) => [`${c} Business Meetup`, `Founders and hustlers in ${c} sharing opportunities and finding collaborators.`, `${c} Social Hall`]
  ];
  EVENT_COUNTIES.forEach((county, i) => {
    const ids = memberIds.get(county) || [];
    if (!ids.length) return;
    const [title, desc, location] = EVENT_TEMPLATES[i % EVENT_TEMPLATES.length](county);
    const day = String(8 + i).padStart(2, '0');
    const eid = Number(insertEvent.run(++eidSeq, title, desc, county, location, `2027-03-${day}T09:00`, 30, i % 3 === 0 ? 'KES 300' : 'Free', ids[0]).lastInsertRowid);
    attend.run(eid, ids[1]);
  });

  /* ----------------------------------------------------------------------
   * Opportunities & mentorship board — jobs, gigs, tenders, partnerships,
   * mentorship offers and requests, so men can find economic opportunity and
   * guidance, not only conversation.
   * -------------------------------------------------------------------- */
  const insertOpp = db.prepare(`
    INSERT INTO opportunities (user_id, type, title, description, county, contact)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const oppInterest = db.prepare('INSERT OR IGNORE INTO opportunity_interests (opportunity_id, user_id) VALUES (?, ?)');

  const NATIONAL_OPPS = [
    [3, 'gig', 'Delivery riders needed \u2014 Nairobi & Kiambu',
      'Growing logistics team hiring dependable riders with a motorcycle. Weekly pay. Reply if you or a brother is interested.',
      'Nairobi', 'Express interest through the board \u2014 Brian'],
    [7, 'mentorship_offer', 'I will mentor 2 young men in web development',
      'Free mentorship for young men in Kenya: HTML, CSS, JavaScript, Git and your first interview. Ten weeks, one online session a week.',
      'National', 'Tap interested and I will reach out'],
    [8, 'mentorship_request', 'Seeking an older brother to keep me on track',
      'Rebuilding after a hard year. Looking for a trusted man to check in on me and help me set weekly goals.',
      'National', ''],
    [4, 'partnership', 'Farming partner wanted \u2014 Nakuru',
      'I have five acres under maize near Nakuru. Looking for a partner to co-invest and supply hotels and markets.',
      'Nakuru', 'Message through the board'],
    [6, 'tender', 'Freight clearing support needed \u2014 Mombasa port',
      'Clearing and forwarding work around Mombasa port. Experienced men only, references required.',
      'Mombasa', ''],
    [5, 'tender', 'Event security & logistics crew \u2014 Eldoret',
      'Weekend events in Eldoret need a reliable, sober crew for security and logistics. Good rates, paid on the day.',
      'Uasin Gishu', 'Express interest through the board']
  ];
  for (const o of NATIONAL_OPPS) insertOpp.run(...o);

  const OPP_TYPES = ['job', 'gig', 'tender', 'partnership', 'mentorship_offer', 'mentorship_request'];
  const OPP_TEMPLATES = {
    job: (c) => [`Hiring in ${c}`, `A local business in ${c} is looking for dependable men. Share this with a brother who needs steady work.`],
    gig: (c) => [`Weekend gigs around ${c}`, `Short-term paid work available around ${c}. Good for anyone hustling part-time while they build.`],
    tender: (c) => [`Trusted supplier needed \u2014 ${c}`, `Looking for a reliable supplier or contractor based in ${c}. References preferred.`],
    partnership: (c) => [`Looking for a business partner in ${c}`, `Want to grow something real in ${c}? Looking for a serious partner to share the work and the upside.`],
    mentorship_offer: (c) => [`Happy to mentor a younger man in ${c}`, `I have years of experience and want to pass it on. Any young man in ${c} building a career can reach out.`],
    mentorship_request: (c) => [`Seeking a mentor in ${c}`, `Young man in ${c} looking for an older brother to guide him on career and life decisions.`]
  };
  COUNTIES.forEach((county, ci) => {
    const ids = memberIds.get(county) || [];
    if (!ids.length) return;
    const type = OPP_TYPES[ci % OPP_TYPES.length];
    const [title, desc] = OPP_TEMPLATES[type](county);
    const oid = Number(insertOpp.run(ids[0], type, title, desc, county, 'Express interest through the board').lastInsertRowid);
    oppInterest.run(oid, ids[1]);
    oppInterest.run(oid, ids[2]);
  });

  /* ----------------------------------------------------------------------
   * Pinned welcome / launch post — the very first thing a new member sees.
   * The copy reads like the social launch ad; the image is the landing-page
   * screenshot shipped at client/public/landing.png. Inserted last so it gets
   * the highest id and therefore sits at the top of the feed.
   * -------------------------------------------------------------------- */
  const WELCOME_TEXT =
    'Karibu, brother. Welcome to Men of Kenya.\n\n' +
    'We built a quiet place for Kenyan men. No noise. No judging. Just brothers talking about real things \u2014 money, work, fatherhood, faith, and the days that feel heavy.\n\n' +
    'Here you can:\n' +
    '\u2022 Join your county and find brothers nearby\n' +
    '\u2022 Find your circle \u2014 business, fitness, recovery, fatherhood, faith and more\n' +
    '\u2022 Meet up in person, and find mentorship or work\n' +
    '\u2022 Talk in real time in your county and area chats\n\n' +
    'You are not meant to carry it alone. Say what you have been holding in.\n\n' +
    'Strictly 18+. Be kind, keep it real. Karibu.';
  db.prepare(`
    INSERT INTO posts (id, user_id, group_id, content, category, is_anonymous, image_url)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(++pidSeq, 1, null, WELCOME_TEXT, 'Announcement', 0, '/landing.png');

  /* ----------------------------------------------------------------------
   * Daily / Weekly Prompts — the daily prompt encourages honest sharing;
   * the Wednesday Wisdom prompt is the special weekly one.
   * -------------------------------------------------------------------- */
  const insertPrompt = db.prepare(`
    INSERT INTO prompts (content, is_weekly, is_active) VALUES (?, ?, 1)
  `);
  const DAILY_PROMPTS = [
    'What is one thing you are proud of this week?',
    'What is a challenge you are facing right now that you have not told anyone about?',
    'Who is a man you respect and why?',
    'What is a money lesson you learned the hard way?',
    'If you could tell your 20-year-old self one thing, what would it be?',
    'What does "being a provider" mean to you today?',
    'What is one habit that changed your life?',
    'Where do you feel most at peace?',
    'What is a skill you want to learn this year?',
    'When did you last ask for help? How did it go?',
    'What is something you are grateful for right now?',
    'What does brotherhood look like in practice?'
  ];
  for (const p of DAILY_PROMPTS) insertPrompt.run(p, 0);

  const WEDNESDAY_PROMPTS = [
    'Wednesday Wisdom: A man who knows his values makes decisions faster. What are yours?',
    'Wednesday Wisdom: Discipline beats motivation. What is one discipline you are keeping this week?',
    'Wednesday Wisdom: Your network is your net worth — but only if it is real. Who did you check on recently?',
    'Wednesday Wisdom: Money is a tool, not a master. What is it building for you?',
    'Wednesday Wisdom: Fatherhood is not about being perfect. It is about showing up. How did you show up today?',
    'Wednesday Wisdom: The strongest men are not afraid to say "I am struggling." What is weighing on you?',
    'Wednesday Wisdom: Rest is not quitting. It is part of the work. When did you last rest properly?',
    'Wednesday Wisdom: A man\'s word is his bond. What promise are you keeping this week?',
    'Wednesday Wisdom: You become who you spend time with. Who sharpens you?',
    'Wednesday Wisdom: Small wins compound. What is one small win you can claim today?'
  ];
  for (const p of WEDNESDAY_PROMPTS) insertPrompt.run(p, 1);

  const stats = {
    users: db.prepare('SELECT COUNT(*) AS n FROM users').get().n,
    groups: db.prepare('SELECT COUNT(*) AS n FROM groups').get().n,
    posts: db.prepare('SELECT COUNT(*) AS n FROM posts').get().n,
    events: db.prepare('SELECT COUNT(*) AS n FROM events').get().n,
    opportunities: db.prepare('SELECT COUNT(*) AS n FROM opportunities').get().n
  };

  console.log('Seed complete.');
  console.log(`  Members: ${stats.users}  \u00b7  Circles: ${stats.groups}  \u00b7  Posts: ${stats.posts}  \u00b7  Meetups: ${stats.events}  \u00b7  Opportunities: ${stats.opportunities}`);
  console.log('  Admin:     adminmok@gmail.com / dennis001$');
  console.log('  Moderator: moderamok@gmail.com / modmok001$');
  console.log('  Member:    brian@example.com / Member@1234');
  if (NO_DEMO) {
    console.log('  Clean launch mode (--no-demo): no demo placeholder profiles were created.');
  } else {
    console.log('  Demo county profiles: <first>.<last>@demo.mok / Demo@1234  (flagged is_demo; remove with "npm run purge-demo")');
    console.log('  NOTE: demo profiles are sample data for development, not real people.');
    console.log('  To launch with real members only: "npm run seed -- --force --no-demo"');
  }
}

seed();
