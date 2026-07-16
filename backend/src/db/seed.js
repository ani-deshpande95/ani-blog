import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { pool } from '../config/db.js';
import { slugify } from '../utils/slugify.js';

dotenv.config();

const categories = [
  { name: 'Space Technology', slug: 'space-technology' },
  { name: 'Software QA', slug: 'software-qa' },
  { name: 'Data Engineering', slug: 'data-engineering' },
];

const posts = [
  {
    title: 'Testing Flight Software: How QA Works When You Cannot Patch in Orbit',
    category: 'Space Technology',
    tags: ['testing', 'aerospace', 'reliability'],
    excerpt:
      'Spacecraft firmware has to be right the first time. A look at the verification culture behind flight software.',
    content: `When code ships to low Earth orbit, there is no hotfix Friday. Verification for flight software leans on redundancy, formal methods, and exhaustive hardware-in-the-loop simulation.

## Why it is different
On the ground we lean on observability and fast rollbacks. In space, the cost of a defect is measured in millions of dollars and years of schedule. That inverts the whole QA pyramid: enormous investment goes into requirements review and static analysis *before* a single line runs on target hardware.

## Hardware-in-the-loop
Teams build "flatsats" — the full avionics stack laid out on a bench — and run the real firmware against simulated sensor and actuator signals. Fault injection is first-class: what happens when a star tracker drops out mid-maneuver?

## Takeaway
The mindset transfers to any high-stakes system: shift verification left, make failure modes explicit, and never trust a path you have not exercised.`,
  },
  {
    title: 'Writing Test Cases That Actually Catch Bugs',
    category: 'Software QA',
    tags: ['testing', 'best-practices', 'career'],
    excerpt:
      'Coverage numbers lie. Here is how I design test cases around risk instead of chasing a percentage.',
    content: `A test suite at 90% coverage can still miss the bug that takes down production. Coverage measures which lines ran, not whether you asserted the thing that matters.

## Start from risk, not code
Before writing a single case I list the ways the feature can hurt a user: wrong data, lost data, leaked data, slow data. Each risk becomes a small cluster of tests.

## Boundary and equivalence
Most defects hide at boundaries. For a numeric field I test min, min-1, max, max+1, zero, and empty. Equivalence partitioning keeps that from exploding into hundreds of redundant cases.

## Make failures obvious
A good test tells you *what* broke without a debugger. One assertion per behavior, descriptive names, and no shared mutable state between cases.`,
  },
  {
    title: 'Building an Idempotent Data Pipeline in PostgreSQL',
    category: 'Data Engineering',
    tags: ['postgresql', 'etl', 'sql'],
    excerpt:
      'Reruns should never double-count. A practical pattern for idempotent upserts and safe backfills.',
    content: `The single most useful property of a batch pipeline is that running it twice produces the same result as running it once. Idempotency turns a fragile 3 a.m. page into a shrug and a rerun.

## Upsert on a natural key
\`INSERT ... ON CONFLICT (natural_key) DO UPDATE\` is the workhorse. The natural key must be stable across runs — never a surrogate id generated during the load.

## Watermarks over "today"
Track the last successfully processed timestamp in a control table and read strictly greater than it. If a run dies halfway, the watermark stays put and the rerun picks up cleanly.

## Test the rerun
In CI I run each transform twice against the same fixture and assert the output tables are byte-identical. If they are not, the pipeline is not idempotent yet.`,
  },
  {
    title: 'Reusable Rockets and the Economics of Getting to Orbit',
    category: 'Space Technology',
    tags: ['rockets', 'economics', 'reusability'],
    excerpt:
      'Reusability changed the cost curve of spaceflight. A plain-language breakdown of why it matters.',
    content: `For decades every launch threw away a vehicle worth as much as a j. Reusability attacks the biggest line item: the hardware itself.

## Marginal cost vs sticker price
A reusable booster still costs a fortune to build, but if it flies ten times the cost is amortized across ten missions. The number that matters shifts from "price of a rocket" to "cost of refurbishment plus fuel."

## The second-order effects
Cheaper access to orbit does not just save money — it changes what missions are *thinkable*. Large constellations, rapid iteration on satellite designs, and science payloads that would never have survived a budget review all become viable.

## What is still hard
Upper stages, heat shielding, and turnaround time remain the frontier. The economics only close if the refurbishment is fast and cheap, not just technically possible.`,
  },
  {
    title: 'From Manual Tester to Automation: A Roadmap',
    category: 'Software QA',
    tags: ['automation', 'career', 'best-practices'],
    excerpt:
      'You do not need to become a full-time developer to automate well. Here is a staged path that worked for me.',
    content: `Automation is a force multiplier, not a replacement for testing judgment. The goal is to free your attention for the exploratory work machines cannot do.

## Stage 1 — automate the boring checks
Start with the smoke tests you run by hand every release. These are stable, high-value, and give you an immediate return on the time invested.

## Stage 2 — API before UI
UI tests are flaky and slow. Push as much verification as you can down to the API layer, where the contract is explicit and the feedback is fast.

## Stage 3 — own the pipeline
Wire the suite into CI so it runs on every change. A test that only runs when someone remembers to run it protects nothing.`,
  },
  {
    title: 'Schema Evolution Without Downtime',
    category: 'Data Engineering',
    tags: ['postgresql', 'migrations', 'sql'],
    excerpt:
      'Adding a NOT NULL column to a busy table can lock it for minutes. Here is the expand-and-contract pattern.',
    content: `Migrations that "worked in staging" can take a production table offline under real load. The fix is to make every change backward compatible for one deploy.

## Expand and contract
Add the new column as nullable, backfill in batches, start writing to it from the app, and only then add the constraint. Reverse the order to remove a column safely.

## Backfill in batches
A single \`UPDATE\` over millions of rows holds locks and bloats WAL. Loop in chunks of a few thousand rows with a short pause, and the table stays responsive.

## Verify before the constraint
Before flipping a column to NOT NULL, assert there are zero nulls. Adding the constraint with \`NOT VALID\` and validating separately avoids a long exclusive lock.`,
  },
];

async function seed() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    console.log('Clearing existing content...');
    await client.query('TRUNCATE comments, posts, categories, tags RESTART IDENTITY CASCADE');

    // ---- Admin user ----
    const adminEmail = process.env.ADMIN_EMAIL || 'admin@example.com';
    const adminPassword = process.env.ADMIN_PASSWORD || 'ChangeMe123!';
    const adminName = process.env.ADMIN_NAME || 'Ani';
    const passwordHash = await bcrypt.hash(adminPassword, 10);

    const userRes = await client.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'admin')
       ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash
       RETURNING id`,
      [adminName, adminEmail, passwordHash]
    );
    const authorId = userRes.rows[0].id;
    console.log(`✔ Admin user ready: ${adminEmail}`);

    // ---- Categories ----
    const categoryIdByName = {};
    for (const cat of categories) {
      const res = await client.query(
        `INSERT INTO categories (name, slug) VALUES ($1, $2)
         ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
         RETURNING id`,
        [cat.name, cat.slug]
      );
      categoryIdByName[cat.name] = res.rows[0].id;
    }
    console.log(`✔ ${categories.length} categories seeded.`);

    // ---- Posts + a sample comment each ----
    for (const post of posts) {
      const slug = slugify(post.title);
      const res = await client.query(
        `INSERT INTO posts (title, slug, excerpt, content, tags, category_id, author_id, published)
         VALUES ($1, $2, $3, $4, $5, $6, $7, true)
         RETURNING id`,
        [
          post.title,
          slug,
          post.excerpt,
          post.content,
          post.tags,
          categoryIdByName[post.category],
          authorId,
        ]
      );
      const postId = res.rows[0].id;

      await client.query(
        `INSERT INTO comments (post_id, author_name, body)
         VALUES ($1, $2, $3)`,
        [postId, 'Reader', 'Great write-up — thanks for sharing this!']
      );
    }
    console.log(`✔ ${posts.length} posts seeded (with sample comments).`);

    // Populate the managed tags vocabulary from the seeded posts.
    await client.query(
      `INSERT INTO tags (name)
       SELECT DISTINCT unnest(tags) FROM posts
       ON CONFLICT (name) DO NOTHING`
    );
    console.log('✔ Tags vocabulary populated.');

    await client.query('COMMIT');
    console.log('\nSeed complete. ✅');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Seed failed, rolled back:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
