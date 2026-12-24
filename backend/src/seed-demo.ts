import { randomBytes } from 'crypto';
import * as argon2 from 'argon2';
import { EntityManager } from 'typeorm';
import dataSource from './infrastructure/database/typeorm.config';

/**
 * Creates a demo account with a workspace full of sample data.
 * The password is public, so it refuses to run in production by default.
 */
const DEMO = {
  email: 'demo@example.com',
  password: 'Demo@12345',
  firstName: 'Abhishek',
  lastName: 'Kumar',
};

const TEAMMATES = [
  { firstName: 'Nora', lastName: 'Lindqvist', role: 'admin' },
  { firstName: 'Diego', lastName: 'Santos', role: 'member' },
  { firstName: 'Mei', lastName: 'Tanaka', role: 'member' },
  { firstName: 'Zara', lastName: 'Khan', role: 'member' },
];

type SeedTask = [
  title: string,
  status: 'todo' | 'in_progress' | 'done',
  priority: 'low' | 'medium' | 'high' | 'urgent',
  createdDaysAgo: number,
  dueInDays: number,
];

const PROJECTS: { name: string; description: string; tasks: SeedTask[] }[] = [
  {
    name: 'Website refresh',
    description: 'New homepage, pricing page and blog layout.',
    tasks: [
      ['Draft homepage copy', 'in_progress', 'high', 6, 2],
      ['Build pricing table', 'todo', 'urgent', 4, 5],
      ['Compress hero images', 'done', 'medium', 12, -3],
      ['Blog post template', 'todo', 'medium', 3, 9],
      ['Set up redirects', 'in_progress', 'urgent', 8, 1],
      ['Accessibility pass', 'done', 'high', 13, -1],
      ['Footer links audit', 'done', 'low', 10, 4],
    ],
  },
  {
    name: 'Mobile app 2.0',
    description: 'Faster onboarding and offline mode for iOS and Android.',
    tasks: [
      ['Offline task sync', 'in_progress', 'urgent', 9, 3],
      ['Onboarding screens', 'todo', 'high', 5, 6],
      ['Push notification settings', 'in_progress', 'medium', 7, 1],
      ['Crash on slow networks', 'done', 'urgent', 11, -4],
      ['App store listing', 'done', 'low', 9, 8],
      ['Dark theme colours', 'todo', 'low', 2, 14],
      ['Beta tester invites', 'in_progress', 'high', 6, -1],
    ],
  },
  {
    name: 'Customer portal',
    description: 'Self-service invoices, tickets and account settings.',
    tasks: [
      ['Invoice download', 'in_progress', 'medium', 5, 4],
      ['Ticket status page', 'todo', 'medium', 3, 7],
      ['Two-step login', 'done', 'high', 12, 2],
      ['Password reset emails', 'done', 'medium', 8, -2],
      ['Usage limits banner', 'todo', 'low', 1, 12],
    ],
  },
  {
    name: 'Design system',
    description: 'Shared components, tokens and usage guides.',
    tasks: [
      ['Button states', 'done', 'medium', 13, -5],
      ['Form field spacing', 'done', 'low', 11, 1],
      ['Icon naming guide', 'todo', 'medium', 4, 10],
      ['Colour contrast check', 'in_progress', 'high', 2, 3],
      ['Table component', 'todo', 'high', 1, 6],
    ],
  },
];

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const ago = (ms: number) => new Date(Date.now() - ms);

async function insert(
  manager: EntityManager,
  table: string,
  row: Record<string, unknown>,
): Promise<string> {
  const columns = Object.keys(row);
  const [{ id }] = await manager.query(
    `INSERT INTO "${table}" (${columns.map((c) => `"${c}"`).join(', ')})
     VALUES (${columns.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`,
    Object.values(row),
  );
  return id;
}

async function seed(manager: EntityManager): Promise<void> {
  const createUser = async (
    person: { firstName: string; lastName: string },
    email: string,
    password: string,
  ) =>
    insert(manager, 'users', {
      email,
      password_hash: await argon2.hash(password),
      first_name: person.firstName,
      last_name: person.lastName,
      email_verified_at: ago(20 * DAY),
    });

  const owner = await createUser(DEMO, DEMO.email, DEMO.password);
  const organizationId = await insert(manager, 'organizations', {
    name: 'Northwind Studio',
    slug: `northwind-studio-${randomBytes(3).toString('hex')}`,
    created_by: owner,
    created_at: ago(20 * DAY),
  });

  const members = [owner];
  await insert(manager, 'memberships', {
    user_id: owner,
    organization_id: organizationId,
    role: 'admin',
    created_at: ago(20 * DAY),
  });

  for (const [i, mate] of TEAMMATES.entries()) {
    // Unique address and random password: teammates are only there to fill the team.
    const id = await createUser(
      mate,
      `${mate.firstName.toLowerCase()}.${randomBytes(3).toString('hex')}@example.com`,
      randomBytes(24).toString('hex'),
    );
    members.push(id);
    await insert(manager, 'memberships', {
      user_id: id,
      organization_id: organizationId,
      role: mate.role,
      created_at: ago((19 - i) * DAY),
    });
  }

  await manager.query(
    'UPDATE users SET current_organization_id = $1 WHERE id = ANY($2)',
    [organizationId, members],
  );

  let n = 0;
  for (const [p, project] of PROJECTS.entries()) {
    const createdAt = ago((18 - p) * DAY);
    const createdBy = members[p % members.length];
    const projectId = await insert(manager, 'projects', {
      organization_id: organizationId,
      name: project.name,
      description: project.description,
      created_by: createdBy,
      created_at: createdAt,
      updated_at: ago((p + 1) * 5 * HOUR),
    });
    await insert(manager, 'activities', {
      organization_id: organizationId,
      event_type: 'project.created',
      entity_type: 'project',
      entity_id: projectId,
      payload: { entityId: projectId, snapshot: { name: project.name } },
      triggered_by: createdBy,
      created_at: createdAt,
    });

    for (const [title, status, priority, createdDaysAgo, dueInDays] of project.tasks) {
      const taskCreatedBy = members[n % members.length];
      const taskCreatedAt = ago(createdDaysAgo * DAY + (n % 7) * HOUR);
      const taskId = await insert(manager, 'tasks', {
        project_id: projectId,
        organization_id: organizationId,
        title,
        description:
          'Agree the approach with the team, then share a first version for review.',
        status,
        priority,
        assigned_to: members[(n + p) % members.length],
        due_date: new Date(Date.now() + dueInDays * DAY).toISOString().slice(0, 10),
        created_by: taskCreatedBy,
        created_at: taskCreatedAt,
        updated_at:
          status === 'todo'
            ? taskCreatedAt
            : ago((createdDaysAgo * DAY * ((n % 4) + 1)) / 6),
      });
      await insert(manager, 'activities', {
        organization_id: organizationId,
        event_type: 'task.created',
        entity_type: 'task',
        entity_id: taskId,
        payload: { entityId: taskId, snapshot: { title, status, priority, projectId } },
        triggered_by: taskCreatedBy,
        created_at: taskCreatedAt,
      });
      n++;
    }
  }
}

async function main(): Promise<void> {
  if (
    process.env.NODE_ENV === 'production' &&
    process.env.ALLOW_DEMO_SEED !== 'true'
  ) {
    throw new Error(
      'Refusing to create a demo account with a public password in production. ' +
        'Set ALLOW_DEMO_SEED=true if this is a test setup.',
    );
  }

  await dataSource.initialize();
  try {
    const existing = await dataSource.query('SELECT 1 FROM users WHERE email = $1', [
      DEMO.email,
    ]);
    if (existing.length > 0) {
      console.log('The demo account already exists.');
    } else {
      await dataSource.transaction(seed);
      console.log('Demo account created.');
    }
    console.log(`  Email:    ${DEMO.email}\n  Password: ${DEMO.password}`);
  } finally {
    await dataSource.destroy();
  }
}

main().catch((err: Error) => {
  console.error(`Could not create the demo account: ${err.message}`);
  process.exit(1);
});
