import { getDb, runInTransaction } from "./connection";
import { hashPassword } from "../auth/password";
import { calculateCampaignImpact } from "../community/campaign-manager";

export interface Migration {
  version: number;
  name: string;
  up: () => void;
}

const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: "001_initial_relational_schema",
    up: () => {
      const db = getDb();

      // 1. Communities Table
      db.exec(`
        CREATE TABLE IF NOT EXISTS communities (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          slug TEXT UNIQUE NOT NULL,
          description TEXT NOT NULL,
          location_id TEXT NOT NULL,
          created_by TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `);

      // 2. Users Table
      db.exec(`
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          email TEXT UNIQUE NOT NULL,
          display_name TEXT NOT NULL,
          password_hash TEXT NOT NULL,
          salt TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `);

      // 3. Community Memberships Table
      db.exec(`
        CREATE TABLE IF NOT EXISTS community_memberships (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          community_id TEXT NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
          role TEXT NOT NULL CHECK (role IN ('owner', 'organizer', 'contributor', 'viewer')),
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          UNIQUE (user_id, community_id)
        );
      `);

      // 4. Authenticated Sessions Table
      db.exec(`
        CREATE TABLE IF NOT EXISTS sessions (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          token_hash TEXT UNIQUE NOT NULL,
          expires_at TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
      `);

      // 5. Campaigns Table
      db.exec(`
        CREATE TABLE IF NOT EXISTS campaigns (
          id TEXT PRIMARY KEY,
          community_id TEXT NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
          created_by TEXT NOT NULL REFERENCES users(id),
          title TEXT NOT NULL,
          objective TEXT NOT NULL,
          target_participant_group TEXT NOT NULL,
          selected_action_ids TEXT NOT NULL, -- JSON array
          start_date TEXT NOT NULL,
          end_date TEXT NOT NULL,
          required_resources TEXT NOT NULL, -- JSON array
          status TEXT NOT NULL CHECK (status IN ('planned', 'ongoing', 'completed', 'cancelled')),
          location_id TEXT,
          notes TEXT,
          potential_operational_co2_kg REAL,
          potential_lifecycle_co2e_kg REAL,
          potential_total_co2e_kg REAL,
          accounting_boundary TEXT,
          calculation_assumptions TEXT, -- JSON array
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `);

      // 6. Campaign Activities Table
      db.exec(`
        CREATE TABLE IF NOT EXISTS activities (
          id TEXT PRIMARY KEY,
          campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
          community_action_id TEXT NOT NULL,
          title TEXT NOT NULL,
          description TEXT NOT NULL,
          assigned_role TEXT NOT NULL,
          start_date TEXT NOT NULL,
          end_date TEXT NOT NULL,
          status TEXT NOT NULL CHECK (status IN ('planned', 'ongoing', 'completed', 'cancelled')),
          target_participation_count INTEGER,
          location_description TEXT,
          resource_requirements TEXT NOT NULL, -- JSON array
          created_by TEXT NOT NULL REFERENCES users(id),
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `);

      // 7. Voluntary Participation Ledger Table
      db.exec(`
        CREATE TABLE IF NOT EXISTS participations (
          id TEXT PRIMARY KEY,
          activity_id TEXT NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
          campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          contributor_name TEXT NOT NULL,
          contribution_type TEXT NOT NULL,
          quantity REAL,
          unit TEXT,
          verification_status TEXT NOT NULL CHECK (verification_status IN ('self_reported', 'organizer_recorded', 'independently_verified')),
          is_correction INTEGER NOT NULL DEFAULT 0,
          original_record_id TEXT REFERENCES participations(id) ON DELETE SET NULL,
          notes TEXT,
          recorded_by TEXT NOT NULL REFERENCES users(id),
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `);

      // 8. Operational Audit Log Table
      db.exec(`
        CREATE TABLE IF NOT EXISTS audit_logs (
          id TEXT PRIMARY KEY,
          community_id TEXT NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
          campaign_id TEXT REFERENCES campaigns(id) ON DELETE SET NULL,
          user_id TEXT NOT NULL REFERENCES users(id),
          action TEXT NOT NULL,
          entity_type TEXT NOT NULL,
          entity_id TEXT NOT NULL,
          details TEXT NOT NULL, -- JSON object
          created_at TEXT NOT NULL
        );
      `);

      // 9. Relational Performance Indexes
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_memberships_user ON community_memberships(user_id);
        CREATE INDEX IF NOT EXISTS idx_memberships_community ON community_memberships(community_id);
        CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token_hash);
        CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
        CREATE INDEX IF NOT EXISTS idx_campaigns_community ON campaigns(community_id);
        CREATE INDEX IF NOT EXISTS idx_campaigns_status ON campaigns(status);
        CREATE INDEX IF NOT EXISTS idx_campaigns_created_by ON campaigns(created_by);
        CREATE INDEX IF NOT EXISTS idx_campaigns_created_at ON campaigns(created_at);
        CREATE INDEX IF NOT EXISTS idx_activities_campaign ON activities(campaign_id);
        CREATE INDEX IF NOT EXISTS idx_activities_status ON activities(status);
        CREATE INDEX IF NOT EXISTS idx_participations_activity ON participations(activity_id);
        CREATE INDEX IF NOT EXISTS idx_participations_campaign ON participations(campaign_id);
        CREATE INDEX IF NOT EXISTS idx_participations_user ON participations(user_id);
        CREATE INDEX IF NOT EXISTS idx_participations_status ON participations(verification_status);
        CREATE INDEX IF NOT EXISTS idx_audit_community ON audit_logs(community_id);
      `);
    },
  },
  {
    version: 2,
    name: "002_seed_demo_communities_and_personas",
    up: () => {
      const db = getDb();
      const now = new Date().toISOString();

      // Default demo password: "Demo@2026"
      const { hash: demoPassHash, salt: demoPassSalt } = hashPassword("Demo@2026", "breathewise_salt_2026");

      // 1. Seed Demo Users
      const insertUser = db.prepare(`
        INSERT OR IGNORE INTO users (id, email, display_name, password_hash, salt, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);

      const users = [
        ["user-rwa-owner", "owner@breathewise.demo", "Priya Sharma (RWA President)", demoPassHash, demoPassSalt, now, now],
        ["user-school-organizer", "organizer@breathewise.demo", "Rajesh Verma (Eco-Club Lead)", demoPassHash, demoPassSalt, now, now],
        ["user-resident-contributor", "contributor@breathewise.demo", "Amit Patel (Resident Contributor)", demoPassHash, demoPassSalt, now, now],
        ["user-citizen-viewer", "viewer@breathewise.demo", "Sunita Rao (Citizen Observer)", demoPassHash, demoPassSalt, now, now],
      ];
      for (const u of users) {
        insertUser.run(...u);
      }

      // 2. Seed Communities
      const insertCommunity = db.prepare(`
        INSERT OR IGNORE INTO communities (id, name, slug, description, location_id, created_by, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);

      const communities = [
        [
          "comm-anand-vihar",
          "Anand Vihar Clean Air Alliance",
          "anand-vihar-alliance",
          "Resident-led neighborhood coalition coordinating night heating, anti-burning, and composting near Anand Vihar ISBT corridor.",
          "delhi-anand-vihar",
          "user-rwa-owner",
          now,
          now,
        ],
        [
          "comm-delhi-central",
          "Central Delhi Eco-Schools Network",
          "central-delhi-schools",
          "Consortium of secondary schools collaborating on campus drop-off idle reduction, filtration safe havens, and air-quality curriculum.",
          "delhi-central",
          "user-school-organizer",
          now,
          now,
        ],
        [
          "comm-delhi-okhla",
          "Okhla Green Community Collective",
          "okhla-green-collective",
          "Workplace and residential alliance advancing BLDC cooling transitions, industrial edge greening, and energy monitoring.",
          "delhi-okhla",
          "user-rwa-owner",
          now,
          now,
        ],
      ];
      for (const c of communities) {
        insertCommunity.run(...c);
      }

      // 3. Seed Memberships
      const insertMembership = db.prepare(`
        INSERT OR IGNORE INTO community_memberships (id, user_id, community_id, role, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `);

      const memberships = [
        ["mem-1", "user-rwa-owner", "comm-anand-vihar", "owner", now, now],
        ["mem-2", "user-school-organizer", "comm-anand-vihar", "organizer", now, now],
        ["mem-3", "user-resident-contributor", "comm-anand-vihar", "contributor", now, now],
        ["mem-4", "user-citizen-viewer", "comm-anand-vihar", "viewer", now, now],
        // Memberships for other communities
        ["mem-5", "user-school-organizer", "comm-delhi-central", "owner", now, now],
        ["mem-6", "user-resident-contributor", "comm-delhi-central", "contributor", now, now],
        ["mem-7", "user-rwa-owner", "comm-delhi-okhla", "owner", now, now],
      ];
      for (const m of memberships) {
        insertMembership.run(...m);
      }

      // 4. Seed Initial Campaigns
      const insertCampaign = db.prepare(`
        INSERT OR IGNORE INTO campaigns (
          id, community_id, created_by, title, objective, target_participant_group,
          selected_action_ids, start_date, end_date, required_resources, status, location_id, notes,
          potential_operational_co2_kg, potential_lifecycle_co2e_kg, potential_total_co2e_kg,
          accounting_boundary, calculation_assumptions, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      const camp1Actions = ["comm_anti_open_burning", "comm_community_composting"];
      const camp1Impact = calculateCampaignImpact(camp1Actions);
      insertCampaign.run(
        "camp-delhi-anti-burning-2026",
        "comm-anand-vihar",
        "user-rwa-owner",
        "Anand Vihar Zero Open Waste Burning & Night Vigilance",
        "Deploy resident and guard vigilance teams to prevent roadside biomass and waste burning during calm winter stagnation nights.",
        "rwa",
        JSON.stringify(camp1Actions),
        "2026-11-01",
        "2026-12-31",
        JSON.stringify(["Electric room heaters for night security posts", "RWA WhatsApp broadcast channel", "Designated garden leaf composting pit"]),
        "ongoing",
        "delhi-anand-vihar",
        "Coordination meeting held with society management; 4 night electric heaters deployed to replace wood/plastic warming fires.",
        camp1Impact.potentialOperationalCO2Kg,
        camp1Impact.potentialLifecycleCO2eKg,
        camp1Impact.potentialAvoidedKgCO2e,
        camp1Impact.accountingBoundary,
        JSON.stringify(camp1Impact.calculationAssumptions),
        "2026-11-01T08:00:00.000Z",
        "2026-11-20T10:00:00.000Z"
      );

      const camp2Actions = ["comm_idle_reduction", "comm_carpool_network", "comm_air_filtration"];
      const camp2Impact = calculateCampaignImpact(camp2Actions);
      insertCampaign.run(
        "camp-school-zero-idling-2026",
        "comm-delhi-central",
        "user-school-organizer",
        "Central Delhi School Gate Zero-Idling & Carpool Initiative",
        "Eliminate passenger car and school bus idling during morning drop-off and afternoon dismissal at campus entry gates.",
        "educational_institution",
        JSON.stringify(camp2Actions),
        "2026-11-15",
        "2026-12-15",
        JSON.stringify(["Turn Key Off informational gate signage", "Student volunteer marshals", "True-HEPA purifiers in library clean-air safe haven"]),
        "ongoing",
        "delhi-central",
        "Zero-idling signage installed at gates 1 and 2.",
        camp2Impact.potentialOperationalCO2Kg,
        camp2Impact.potentialLifecycleCO2eKg,
        camp2Impact.potentialAvoidedKgCO2e,
        camp2Impact.accountingBoundary,
        JSON.stringify(camp2Impact.calculationAssumptions),
        "2026-11-10T09:30:00.000Z",
        "2026-11-22T14:15:00.000Z"
      );

      // 5. Seed Activities
      const insertActivity = db.prepare(`
        INSERT OR IGNORE INTO activities (
          id, campaign_id, community_action_id, title, description, assigned_role,
          start_date, end_date, status, target_participation_count, location_description,
          resource_requirements, created_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      const activities = [
        [
          "act-night-vigilance-1",
          "camp-delhi-anti-burning-2026",
          "comm_anti_open_burning",
          "Perimeter Night Heating Patrols",
          "Conduct hourly walks from 10 PM to 4 AM to verify security posts use electric heaters and extinguish unauthorized leaf fires.",
          "Lead Security Marshal",
          "2026-11-01",
          "2026-12-31",
          "ongoing",
          30,
          "Anand Vihar Sector 4 Boundary",
          JSON.stringify(["Electric room heaters", "High-visibility jackets"]),
          "user-rwa-owner",
          "2026-11-01T08:00:00.000Z",
          "2026-11-20T10:00:00.000Z",
        ],
        [
          "act-composting-collection-1",
          "camp-delhi-anti-burning-2026",
          "comm_community_composting",
          "Fallen Foliage Shredding & Composting",
          "Collect fallen leaves in dedicated mesh bags for central microbial composting rather than burning.",
          "Horticulture Volunteer",
          "2026-11-05",
          "2026-12-25",
          "ongoing",
          50,
          "Central Community Park Compost Pit",
          JSON.stringify(["Leaf shredder", "Mesh collection sacks"]),
          "user-rwa-owner",
          "2026-11-05T09:00:00.000Z",
          "2026-11-22T12:00:00.000Z",
        ],
        [
          "act-school-gate-marshal-1",
          "camp-school-zero-idling-2026",
          "comm_idle_reduction",
          "Gate 1 Morning Turn-Off Patrol",
          "Display zero-idling banners and remind queued drivers to switch off engines during the 7:30 - 8:15 AM drop-off window.",
          "Student Marshal Captain",
          "2026-11-15",
          "2026-12-15",
          "ongoing",
          40,
          "Main School Entry Gate",
          JSON.stringify(["Handheld banners", "Stopwatches"]),
          "user-school-organizer",
          "2026-11-10T09:30:00.000Z",
          "2026-11-22T14:15:00.000Z",
        ],
      ];
      for (const act of activities) {
        insertActivity.run(...act);
      }

      // 6. Seed Participations
      const insertParticipation = db.prepare(`
        INSERT OR IGNORE INTO participations (
          id, activity_id, campaign_id, user_id, contributor_name, contribution_type,
          quantity, unit, verification_status, is_correction, original_record_id, notes,
          recorded_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      const participations = [
        [
          "part-1",
          "act-night-vigilance-1",
          "camp-delhi-anti-burning-2026",
          "user-resident-contributor",
          "Amit Patel",
          "patrol_hours",
          4.0,
          "hours",
          "self_reported",
          0,
          null,
          "Completed late evening boundary check with guard team.",
          "user-resident-contributor",
          "2026-11-20T23:30:00.000Z",
          "2026-11-20T23:30:00.000Z",
        ],
        [
          "part-2",
          "act-night-vigilance-1",
          "camp-delhi-anti-burning-2026",
          "user-resident-contributor",
          "Amit Patel",
          "patrol_hours",
          3.5,
          "hours",
          "self_reported",
          0,
          null,
          "Verified heater operation at gate 3.",
          "user-resident-contributor",
          "2026-11-22T23:00:00.000Z",
          "2026-11-22T23:00:00.000Z",
        ],
        [
          "part-3",
          "act-composting-collection-1",
          "camp-delhi-anti-burning-2026",
          "user-rwa-owner",
          "Priya Sharma",
          "leaf_sacks_diverted",
          12.0,
          "sacks",
          "organizer_recorded",
          0,
          null,
          "Supervised society garden cleanup; diverted 12 sacks of leaves to pit 2.",
          "user-rwa-owner",
          "2026-11-23T11:00:00.000Z",
          "2026-11-23T11:00:00.000Z",
        ],
      ];
      for (const p of participations) {
        insertParticipation.run(...p);
      }
    },
  },
  {
    version: 3,
    name: "003_production_security_and_integrity_hardening",
    up: () => {
      const db = getDb();

      // 1. Add is_demo column to users table
      const userColumns = db.prepare("PRAGMA table_info(users)").all() as Array<{ name: string }>;
      if (!userColumns.some((col) => col.name === "is_demo")) {
        db.exec("ALTER TABLE users ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0;");
      }
      // Explicitly mark all demo personas as demo accounts
      db.exec("UPDATE users SET is_demo = 1 WHERE email LIKE '%@breathewise.demo';");

      // 2. Add is_public column to campaigns table
      const campaignColumns = db.prepare("PRAGMA table_info(campaigns)").all() as Array<{ name: string }>;
      if (!campaignColumns.some((col) => col.name === "is_public")) {
        db.exec("ALTER TABLE campaigns ADD COLUMN is_public INTEGER NOT NULL DEFAULT 1;");
      }

      // 3. Atomic unique partial index to prevent concurrent race-condition duplicate submissions
      db.exec(`
        CREATE UNIQUE INDEX IF NOT EXISTS idx_participations_daily_unique
        ON participations (activity_id, user_id, contribution_type, substr(created_at, 1, 10))
        WHERE is_correction = 0;
      `);
    },
  },
];

/**
 * Initializes the database schema and executes any pending versioned migrations.
 */
export function ensureDatabaseMigrated(): void {
  const db = getDb();

  // Create schema_migrations tracking table
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const appliedRows = db.prepare("SELECT version FROM schema_migrations").all() as Array<{ version: number }>;
  const appliedVersions = new Set(appliedRows.map((r) => r.version));

  for (const migration of MIGRATIONS) {
    if (!appliedVersions.has(migration.version)) {
      runInTransaction(() => {
        migration.up();
        db.prepare("INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)")
          .run(migration.version, migration.name, new Date().toISOString());
      });
    }
  }
}
