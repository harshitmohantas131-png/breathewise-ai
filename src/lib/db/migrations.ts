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
  {
    version: 4,
    name: "004_community_interventions_and_outcome_intelligence",
    up: () => {
      const db = getDb();
      const now = new Date().toISOString();

      // 1. Community Interventions Table
      db.exec(`
        CREATE TABLE IF NOT EXISTS community_interventions (
          id TEXT PRIMARY KEY,
          campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
          community_id TEXT NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          description TEXT NOT NULL,
          category TEXT NOT NULL CHECK (category IN (
            'low_emission_transportation',
            'community_energy_conservation',
            'waste_reduction_and_segregation',
            'indoor_air_quality_improvement',
            'green_space_and_vegetation',
            'pollution_awareness_activities'
          )),
          environmental_objective TEXT NOT NULL,
          geographic_scope TEXT NOT NULL,
          planned_start_date TEXT NOT NULL,
          planned_end_date TEXT NOT NULL,
          actual_start_date TEXT,
          actual_end_date TEXT,
          status TEXT NOT NULL CHECK (status IN ('planned', 'active', 'completed', 'cancelled')),
          expected_outcome_indicators TEXT NOT NULL, -- JSON array
          is_demo INTEGER NOT NULL DEFAULT 0,
          created_by TEXT NOT NULL REFERENCES users(id),
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `);

      // 2. Environmental Observations Table
      db.exec(`
        CREATE TABLE IF NOT EXISTS environmental_observations (
          id TEXT PRIMARY KEY,
          intervention_id TEXT NOT NULL REFERENCES community_interventions(id) ON DELETE CASCADE,
          community_id TEXT NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
          period_type TEXT NOT NULL CHECK (period_type IN ('baseline', 'during_intervention', 'post_intervention', 'follow_up')),
          observation_timestamp TEXT NOT NULL,
          geographic_reference TEXT NOT NULL,
          provider_name TEXT NOT NULL,
          provider_measurement_id TEXT,
          pollutant TEXT NOT NULL,
          original_value REAL NOT NULL,
          original_unit TEXT NOT NULL,
          original_scale TEXT NOT NULL CHECK (original_scale IN ('cpcb_naqi', 'us_epa_aqi', 'openweather_index', 'raw_concentration')),
          methodology TEXT NOT NULL CHECK (methodology IN ('regulatory_reference_station', 'indicative_low_cost_sensor', 'numerical_atmospheric_model', 'manual_self_reported')),
          calibration_state TEXT,
          averaging_interval TEXT,
          data_freshness TEXT NOT NULL CHECK (data_freshness IN ('fresh', 'stale', 'historical')),
          source_attribution TEXT NOT NULL,
          verification_status TEXT NOT NULL CHECK (verification_status IN ('self_reported', 'organizer_recorded', 'official_feed', 'independently_verified')),
          recorded_by TEXT NOT NULL REFERENCES users(id),
          is_correction INTEGER NOT NULL DEFAULT 0,
          original_record_id TEXT REFERENCES environmental_observations(id) ON DELETE SET NULL,
          correction_reason TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `);

      // 3. Intervention Outcome Assessments Table
      db.exec(`
        CREATE TABLE IF NOT EXISTS intervention_outcome_assessments (
          id TEXT PRIMARY KEY,
          intervention_id TEXT NOT NULL REFERENCES community_interventions(id) ON DELETE CASCADE,
          community_id TEXT NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
          baseline_observation_ids TEXT NOT NULL, -- JSON array
          follow_up_observation_ids TEXT NOT NULL, -- JSON array
          comparison_methodology TEXT NOT NULL,
          is_comparable INTEGER NOT NULL,
          comparability_reasons TEXT NOT NULL, -- JSON array
          evaluation_status TEXT NOT NULL CHECK (evaluation_status IN ('insufficient_data', 'non_comparable', 'observed_improvement', 'no_clear_change', 'observed_worsening')),
          baseline_mean REAL,
          follow_up_mean REAL,
          absolute_change REAL,
          percentage_change REAL,
          unit TEXT,
          baseline_summary TEXT, -- JSON object
          follow_up_summary TEXT, -- JSON object
          directional_change TEXT NOT NULL CHECK (directional_change IN ('improved', 'similar', 'worsened', 'inconclusive')),
          evidence_quality TEXT NOT NULL CHECK (evidence_quality IN ('high', 'moderate', 'low', 'insufficient')),
          missing_data_explanation TEXT,
          confounding_factors TEXT NOT NULL, -- JSON array
          causality_disclaimer TEXT NOT NULL,
          change_interpretation_methodology TEXT,
          change_tolerance_percentage REAL,
          statistical_interpretation TEXT,
          is_demo INTEGER NOT NULL DEFAULT 0,
          evaluated_by TEXT NOT NULL REFERENCES users(id),
          created_at TEXT NOT NULL
        );
      `);

      // 4. Performance & Query Indexes
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_interventions_campaign ON community_interventions(campaign_id);
        CREATE INDEX IF NOT EXISTS idx_interventions_community ON community_interventions(community_id);
        CREATE INDEX IF NOT EXISTS idx_interventions_status ON community_interventions(status);
        CREATE INDEX IF NOT EXISTS idx_interventions_category ON community_interventions(category);
        CREATE INDEX IF NOT EXISTS idx_observations_intervention ON environmental_observations(intervention_id);
        CREATE INDEX IF NOT EXISTS idx_observations_community ON environmental_observations(community_id);
        CREATE INDEX IF NOT EXISTS idx_observations_period ON environmental_observations(period_type);
        CREATE INDEX IF NOT EXISTS idx_observations_pollutant ON environmental_observations(pollutant);
        CREATE INDEX IF NOT EXISTS idx_assessments_intervention ON intervention_outcome_assessments(intervention_id);
        CREATE INDEX IF NOT EXISTS idx_assessments_community ON intervention_outcome_assessments(community_id);
      `);

      // 5. Seed Benchmark Interventions & Observations
      const insertIntervention = db.prepare(`
        INSERT OR IGNORE INTO community_interventions (
          id, campaign_id, community_id, title, description, category,
          environmental_objective, geographic_scope, planned_start_date, planned_end_date,
          actual_start_date, actual_end_date, status, expected_outcome_indicators,
          is_demo, created_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      // Seed Intervention 1: Anand Vihar Anti-Burning Patrol
      insertIntervention.run(
        "intv-anand-vihar-anti-burning",
        "camp-delhi-anti-burning-2026",
        "comm-anand-vihar",
        "[DEMO BENCHMARK] Winter Night Vigilance & Anti-Open-Burning Patrols",
        "[ILLUSTRATIVE DEMO BENCHMARK] Synthetic demonstration scenario; not an independently verified regulatory intervention. Community night patrols across Anand Vihar residential buffer corridors to deter open waste burning and provide warm blanket alternatives to night security staff.",
        "pollution_awareness_activities",
        "Mitigate localized evening and pre-dawn particulate spikes caused by municipal and informal solid waste burning.",
        "Anand Vihar Residential Sector & ISBT Perimeter (2 km radius)",
        "2026-11-01",
        "2026-12-15",
        "2026-11-01",
        null,
        "active",
        JSON.stringify(["ambient_pm25_concentration", "nighttime_incident_reports", "open_burning_curbs"]),
        1,
        "user-rwa-owner",
        now,
        now
      );

      // Seed Intervention 2: Central Delhi School Zero-Idling Drop-Off Zone
      insertIntervention.run(
        "intv-delhi-school-zero-idling",
        "camp-school-zero-idling-2026",
        "comm-delhi-central",
        "[DEMO BENCHMARK] Campus Gate Clean Air Zone & Zero-Idling Enforcement",
        "[ILLUSTRATIVE DEMO BENCHMARK] Synthetic demonstration scenario; not an independently verified regulatory intervention. Student and volunteer marshals coordinate with parents, buses, and private cabs to enforce 0-minute engine idling within 300 meters of the school gates during morning and afternoon drop-off.",
        "low_emission_transportation",
        "Reduce direct tailpipe emission exposure to elementary and secondary school children during afternoon dismissal peaks.",
        "Central Delhi School District Gate 1 & 2 Buffer (300 m radius)",
        "2026-10-15",
        "2026-11-20",
        "2026-10-15",
        "2026-11-20",
        "completed",
        JSON.stringify(["gate_zone_pm25", "idling_vehicle_count", "parent_modal_shift"]),
        1,
        "user-school-organizer",
        now,
        now
      );

      // Seed Baseline & Follow-up Observations for School Zero-Idling
      const insertObservation = db.prepare(`
        INSERT OR IGNORE INTO environmental_observations (
          id, intervention_id, community_id, period_type, observation_timestamp,
          geographic_reference, provider_name, provider_measurement_id, pollutant,
          original_value, original_unit, original_scale, methodology, averaging_interval,
          data_freshness, source_attribution, verification_status, recorded_by,
          is_correction, original_record_id, correction_reason, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, NULL, ?, ?)
      `);

      // Baseline & Follow-up observations for Anand Vihar Anti-Burning
      insertObservation.run(
        "obs-anand-vihar-base-1",
        "intv-anand-vihar-anti-burning",
        "comm-anand-vihar",
        "baseline",
        "2026-11-01T22:00:00.000Z",
        "Anand Vihar Residential Sector 4 (28.6500° N, 77.3150° E)",
        "DPCC_CAAQMS_AnandVihar",
        "dpcc-av-01",
        "pm25",
        185.0,
        "ug/m3",
        "raw_concentration",
        "regulatory_reference_station",
        "1_hour",
        "historical",
        "DPCC Continuous Telemetry Feed",
        "official_feed",
        "user-rwa-owner",
        now,
        now
      );

      insertObservation.run(
        "obs-anand-vihar-base-2",
        "intv-anand-vihar-anti-burning",
        "comm-anand-vihar",
        "baseline",
        "2026-11-02T22:00:00.000Z",
        "Anand Vihar Residential Sector 4 (28.6500° N, 77.3150° E)",
        "DPCC_CAAQMS_AnandVihar",
        "dpcc-av-01",
        "pm25",
        180.0,
        "ug/m3",
        "raw_concentration",
        "regulatory_reference_station",
        "1_hour",
        "historical",
        "DPCC Continuous Telemetry Feed",
        "official_feed",
        "user-rwa-owner",
        now,
        now
      );

      insertObservation.run(
        "obs-anand-vihar-followup-1",
        "intv-anand-vihar-anti-burning",
        "comm-anand-vihar",
        "follow_up",
        "2026-11-15T22:00:00.000Z",
        "Anand Vihar Residential Sector 4 (28.6500° N, 77.3150° E)",
        "DPCC_CAAQMS_AnandVihar",
        "dpcc-av-01",
        "pm25",
        135.0,
        "ug/m3",
        "raw_concentration",
        "regulatory_reference_station",
        "1_hour",
        "historical",
        "DPCC Continuous Telemetry Feed",
        "official_feed",
        "user-rwa-owner",
        now,
        now
      );

      insertObservation.run(
        "obs-anand-vihar-followup-2",
        "intv-anand-vihar-anti-burning",
        "comm-anand-vihar",
        "follow_up",
        "2026-11-16T22:00:00.000Z",
        "Anand Vihar Residential Sector 4 (28.6500° N, 77.3150° E)",
        "DPCC_CAAQMS_AnandVihar",
        "dpcc-av-01",
        "pm25",
        130.0,
        "ug/m3",
        "raw_concentration",
        "regulatory_reference_station",
        "1_hour",
        "historical",
        "DPCC Continuous Telemetry Feed",
        "official_feed",
        "user-rwa-owner",
        now,
        now
      );

      // Baseline observations (pre-intervention dismissal hour PM2.5 in ug/m3)
      insertObservation.run(
        "obs-school-base-1",
        "intv-delhi-school-zero-idling",
        "comm-delhi-central",
        "baseline",
        "2026-10-10T14:30:00.000Z",
        "Central Delhi School Gate 1 (28.6250° N, 77.2150° E)",
        "Central Delhi Indicative Sensor Node",
        "node-delhi-gate-1",
        "pm25",
        98.4,
        "ug/m3",
        "raw_concentration",
        "indicative_low_cost_sensor",
        "1_hour",
        "historical",
        "School Eco-Club Indicative Optical Monitor",
        "organizer_recorded",
        "user-school-organizer",
        now,
        now
      );

      insertObservation.run(
        "obs-school-base-2",
        "intv-delhi-school-zero-idling",
        "comm-delhi-central",
        "baseline",
        "2026-10-11T14:30:00.000Z",
        "Central Delhi School Gate 1 (28.6250° N, 77.2150° E)",
        "Central Delhi Indicative Sensor Node",
        "node-delhi-gate-1",
        "pm25",
        94.2,
        "ug/m3",
        "raw_concentration",
        "indicative_low_cost_sensor",
        "1_hour",
        "historical",
        "School Eco-Club Indicative Optical Monitor",
        "organizer_recorded",
        "user-school-organizer",
        now,
        now
      );

      // Follow-up observations (post-intervention dismissal hour PM2.5 in ug/m3)
      insertObservation.run(
        "obs-school-followup-1",
        "intv-delhi-school-zero-idling",
        "comm-delhi-central",
        "follow_up",
        "2026-11-18T14:30:00.000Z",
        "Central Delhi School Gate 1 (28.6250° N, 77.2150° E)",
        "Central Delhi Indicative Sensor Node",
        "node-delhi-gate-1",
        "pm25",
        82.1,
        "ug/m3",
        "raw_concentration",
        "indicative_low_cost_sensor",
        "1_hour",
        "historical",
        "School Eco-Club Indicative Optical Monitor",
        "organizer_recorded",
        "user-school-organizer",
        now,
        now
      );

      insertObservation.run(
        "obs-school-followup-2",
        "intv-delhi-school-zero-idling",
        "comm-delhi-central",
        "follow_up",
        "2026-11-19T14:30:00.000Z",
        "Central Delhi School Gate 1 (28.6250° N, 77.2150° E)",
        "Central Delhi Indicative Sensor Node",
        "node-delhi-gate-1",
        "pm25",
        80.5,
        "ug/m3",
        "raw_concentration",
        "indicative_low_cost_sensor",
        "1_hour",
        "historical",
        "School Eco-Club Indicative Optical Monitor",
        "organizer_recorded",
        "user-school-organizer",
        now,
        now
      );

      // Seed Pre-Evaluated Assessment for School Zero-Idling
      const insertAssessment = db.prepare(`
        INSERT OR IGNORE INTO intervention_outcome_assessments (
          id, intervention_id, community_id, baseline_observation_ids, follow_up_observation_ids,
          comparison_methodology, is_comparable, comparability_reasons, evaluation_status,
          baseline_mean, follow_up_mean, absolute_change, percentage_change, unit,
          directional_change, evidence_quality, missing_data_explanation, confounding_factors,
          causality_disclaimer, change_interpretation_methodology, change_tolerance_percentage,
          statistical_interpretation, is_demo, evaluated_by, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      insertAssessment.run(
        "eval-school-zero-idling-assessment-1",
        "intv-delhi-school-zero-idling",
        "comm-delhi-central",
        JSON.stringify(["obs-school-base-1", "obs-school-base-2"]),
        JSON.stringify(["obs-school-followup-1", "obs-school-followup-2"]),
        "Paired Dismissal-Hour Micro-Environment Optical Sensor Delta Evaluation",
        1,
        JSON.stringify([
          "Exact same environmental indicator: PM2.5",
          "Identical sensor hardware and optical scattering methodology",
          "Matching geographic placement at Campus Gate 1",
          "Synchronized 14:30 IST dismissal window averaging interval"
        ]),
        "observed_improvement",
        96.3,
        81.3,
        -15.0,
        -15.58,
        "ug/m3",
        "improved",
        "moderate",
        null,
        JSON.stringify([
          "Ambient meteorological dispersion and localized wind speed variations",
          "Regional seasonal crop residue transport across NCR airshed",
          "Citywide odd-even or arterial road traffic flow diversions"
        ]),
        "NON-CAUSALITY NOTICE: Observed micro-environment PM2.5 reductions cannot independently establish that the community zero-idling campaign caused the ambient improvement. Local atmospheric dilution, wind shifts, and regional background variations represent significant confounding factors.",
        "application_defined_change_tolerance",
        5.0,
        "Descriptive cohort comparison only. Observational air quality telemetry does not satisfy parametric independence assumptions; no causal confidence intervals or statistical significance are claimed.",
        1,
        "user-school-organizer",
        now
      );
    },
  },
  {
    version: 5,
    name: "005_evidence_integrity_and_demo_tagging",
    up: () => {
      const db = getDb();

      // 1. Column additions to community_interventions if not present
      const intvCols = db.prepare("PRAGMA table_info(community_interventions)").all() as Array<{ name: string }>;
      if (!intvCols.some((c) => c.name === "is_demo")) {
        db.exec("ALTER TABLE community_interventions ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0;");
      }

      // 2. Column additions to intervention_outcome_assessments if not present
      const assessCols = db.prepare("PRAGMA table_info(intervention_outcome_assessments)").all() as Array<{ name: string }>;
      if (!assessCols.some((c) => c.name === "change_interpretation_methodology")) {
        db.exec("ALTER TABLE intervention_outcome_assessments ADD COLUMN change_interpretation_methodology TEXT;");
      }
      if (!assessCols.some((c) => c.name === "change_tolerance_percentage")) {
        db.exec("ALTER TABLE intervention_outcome_assessments ADD COLUMN change_tolerance_percentage REAL;");
      }
      if (!assessCols.some((c) => c.name === "statistical_interpretation")) {
        db.exec("ALTER TABLE intervention_outcome_assessments ADD COLUMN statistical_interpretation TEXT;");
      }
      if (!assessCols.some((c) => c.name === "is_demo")) {
        db.exec("ALTER TABLE intervention_outcome_assessments ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0;");
      }

      // 3. Mark seeded benchmark interventions explicitly as demo
      db.prepare(`
        UPDATE community_interventions
        SET is_demo = 1,
            title = CASE WHEN title LIKE '[DEMO BENCHMARK]%' THEN title ELSE '[DEMO BENCHMARK] ' || title END,
            description = CASE WHEN description LIKE '[ILLUSTRATIVE DEMO BENCHMARK]%' THEN description ELSE '[ILLUSTRATIVE DEMO BENCHMARK] Synthetic demonstration scenario; not an independently verified regulatory intervention. ' || description END
        WHERE id IN ('intv-anand-vihar-anti-burning', 'intv-delhi-school-zero-idling')
      `).run();

      // 4. Mark seeded benchmark observations with demo attribution
      db.prepare(`
        UPDATE environmental_observations
        SET source_attribution = CASE WHEN source_attribution LIKE '[DEMO BENCHMARK]%' THEN source_attribution ELSE '[DEMO BENCHMARK] ' || source_attribution END
        WHERE intervention_id IN ('intv-anand-vihar-anti-burning', 'intv-delhi-school-zero-idling')
      `).run();

      // 5. Update seeded assessment
      db.prepare(`
        UPDATE intervention_outcome_assessments
        SET is_demo = 1,
            change_interpretation_methodology = 'application_defined_change_tolerance',
            change_tolerance_percentage = 5.0,
            statistical_interpretation = 'Descriptive cohort comparison only. Observational air quality telemetry does not satisfy parametric independence assumptions; no causal confidence intervals or statistical significance are claimed.'
        WHERE intervention_id IN ('intv-anand-vihar-anti-burning', 'intv-delhi-school-zero-idling')
      `).run();
    },
  },
  {
    version: 6,
    name: "006_observation_calibration_state",
    up: () => {
      const db = getDb();
      const obsCols = db.prepare("PRAGMA table_info(environmental_observations)").all() as Array<{ name: string }>;
      if (!obsCols.some((c) => c.name === "calibration_state")) {
        db.exec("ALTER TABLE environmental_observations ADD COLUMN calibration_state TEXT;");
      }
    },
  },
  {
    version: 7,
    name: "007_predictive_air_quality_intelligence",
    up: () => {
      const db = getDb();

      // 1. Predictive Forecasts Table
      db.exec(`
        CREATE TABLE IF NOT EXISTS predictive_forecasts (
          id TEXT PRIMARY KEY,
          location_id TEXT NOT NULL,
          geographic_reference TEXT NOT NULL,
          pollutant TEXT NOT NULL,
          unit TEXT NOT NULL,
          prediction_horizon TEXT NOT NULL CHECK (prediction_horizon IN ('6h', '12h', '24h')),
          horizon_hours INTEGER NOT NULL,
          generation_timestamp TEXT NOT NULL,
          target_timestamp TEXT NOT NULL,
          input_observation_ids TEXT NOT NULL, -- JSON array
          input_snapshot TEXT NOT NULL, -- JSON object
          methodology TEXT NOT NULL,
          methodology_version TEXT NOT NULL,
          is_eligible INTEGER NOT NULL DEFAULT 1,
          predicted_value REAL,
          baseline_value REAL,
          predicted_change_percent REAL,
          trend_classification TEXT NOT NULL CHECK (trend_classification IN ('increasing', 'decreasing', 'stable', 'volatile', 'insufficient_data')),
          confidence_classification TEXT NOT NULL CHECK (confidence_classification IN ('high', 'moderate', 'low', 'insufficient_evidence')),
          confidence_justification TEXT NOT NULL,
          weather_influence TEXT, -- JSON object or NULL
          weather_association_note TEXT,
          limitations TEXT NOT NULL, -- JSON array
          warnings TEXT NOT NULL, -- JSON array
          is_demo INTEGER NOT NULL DEFAULT 0,
          created_by TEXT NOT NULL REFERENCES users(id),
          created_at TEXT NOT NULL
        );
      `);

      // 2. Predictive Risk Assessments Table
      db.exec(`
        CREATE TABLE IF NOT EXISTS predictive_risk_assessments (
          id TEXT PRIMARY KEY,
          forecast_id TEXT REFERENCES predictive_forecasts(id) ON DELETE SET NULL,
          location_id TEXT NOT NULL,
          geographic_reference TEXT NOT NULL,
          assessment_timestamp TEXT NOT NULL,
          target_horizon TEXT NOT NULL CHECK (target_horizon IN ('6h', '12h', '24h')),
          target_timestamp TEXT NOT NULL,
          risk_classification TEXT NOT NULL CHECK (risk_classification IN ('low', 'moderate', 'high', 'critical', 'indeterminate')),
          current_observed_condition TEXT NOT NULL,
          historical_trend_summary TEXT NOT NULL,
          projected_condition_summary TEXT NOT NULL,
          potential_deterioration_risk TEXT NOT NULL CHECK (potential_deterioration_risk IN ('unlikely', 'possible', 'likely', 'imminent', 'indeterminate')),
          confidence_classification TEXT NOT NULL CHECK (confidence_classification IN ('high', 'moderate', 'low', 'insufficient_evidence')),
          methodology TEXT NOT NULL,
          explanation TEXT NOT NULL,
          limitations TEXT NOT NULL, -- JSON array
          is_demo INTEGER NOT NULL DEFAULT 0,
          assessed_by TEXT NOT NULL REFERENCES users(id),
          created_at TEXT NOT NULL
        );
      `);

      // 3. Query Optimization Indexes
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_forecasts_location_horizon ON predictive_forecasts(location_id, prediction_horizon);
        CREATE INDEX IF NOT EXISTS idx_forecasts_target ON predictive_forecasts(target_timestamp);
        CREATE INDEX IF NOT EXISTS idx_forecasts_created ON predictive_forecasts(created_at);
        CREATE INDEX IF NOT EXISTS idx_risk_location ON predictive_risk_assessments(location_id, target_horizon);
        CREATE INDEX IF NOT EXISTS idx_risk_created ON predictive_risk_assessments(created_at);
      `);

      // 4. Seed Dedicated Predictive Monitoring Intervention & Historical Observations
      const nowMs = Date.now();
      const nowIsoStr = new Date(nowMs).toISOString();

      const insertIntervention = db.prepare(`
        INSERT OR IGNORE INTO community_interventions (
          id, campaign_id, community_id, title, description, category,
          environmental_objective, geographic_scope, planned_start_date, planned_end_date,
          actual_start_date, actual_end_date, status, expected_outcome_indicators,
          is_demo, created_by, created_at, updated_at
        ) VALUES (
          'intv-predictive-monitoring', 'camp-delhi-anti-burning-2026', 'comm-anand-vihar',
          '[DEMO BENCHMARK] Continuous Ambient Air Quality Predictive Monitoring',
          '[ILLUSTRATIVE DEMO BENCHMARK] Dedicated continuous telemetry stream for predictive trend analysis and near-term forecasting.',
          'pollution_awareness_activities', 'Near-term trend forecasting and risk detection.',
          'Anand Vihar Sector 4 (28.6500° N, 77.3150° E)', '2026-11-01', '2026-12-31',
          '2026-11-01', NULL, 'active', '["pm25_concentration"]',
          1, 'user-rwa-owner', ?, ?
        )
      `);
      insertIntervention.run(nowIsoStr, nowIsoStr);

      const insertObs = db.prepare(`
        INSERT OR IGNORE INTO environmental_observations (
          id, intervention_id, community_id, period_type, observation_timestamp,
          geographic_reference, provider_name, provider_measurement_id, pollutant,
          original_value, original_unit, original_scale, methodology, calibration_state, averaging_interval,
          data_freshness, source_attribution, verification_status, recorded_by,
          is_correction, original_record_id, correction_reason, created_at, updated_at
        ) VALUES (
          ?, 'intv-predictive-monitoring', 'comm-anand-vihar', 'during_intervention', ?,
          ?, 'DPCC_CAAQMS_AnandVihar', 'dpcc-hist', 'PM2.5',
          ?, 'µg/m³', 'raw_concentration', 'regulatory_reference_station', 'regulatory_certified', '1_hour',
          'historical', '[DEMO BENCHMARK] CPCB/DPCC Historical Telemetry Archive', 'official_feed', 'user-rwa-owner',
          0, NULL, NULL, ?, ?
        )
      `);

      // 24 hours of hourly observations for Anand Vihar showing an increasing evening trend
      const anandViharProfile = [
        110, 115, 120, 122, 125, 128, 130, 132,
        135, 138, 140, 142, 145, 150, 155, 162,
        170, 178, 185, 192, 198, 205, 212, 220
      ];

      for (let i = 0; i < anandViharProfile.length; i++) {
        const obsTime = new Date(nowMs - (24 - i) * 3600 * 1000).toISOString();
        insertObs.run(
          `obs-hist-av-${i + 1}`,
          obsTime,
          "Anand Vihar Reference Point (Modelled Coordinate)",
          anandViharProfile[i],
          obsTime,
          obsTime
        );
      }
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
