import { CommunityRole } from "@/types/community-persistence";

export interface DemoPersona {
  role: CommunityRole;
  userId: string;
  email: string;
  displayName: string;
  title: string;
  description: string;
  primaryCommunityId: string;
}

export const DEMO_PERSONAS: Record<CommunityRole, DemoPersona> = {
  owner: {
    role: "owner",
    userId: "user-rwa-owner",
    email: "owner@breathewise.demo",
    displayName: "Priya Sharma",
    title: "RWA President (Owner)",
    description: "Full administrative control: create/delete campaigns, manage memberships, oversee all activities.",
    primaryCommunityId: "comm-anand-vihar",
  },
  organizer: {
    role: "organizer",
    userId: "user-school-organizer",
    email: "organizer@breathewise.demo",
    displayName: "Rajesh Verma",
    title: "Eco-Club Lead (Organizer)",
    description: "Operational management: schedule activities, record member participation, view analytics.",
    primaryCommunityId: "comm-anand-vihar",
  },
  contributor: {
    role: "contributor",
    userId: "user-resident-contributor",
    email: "contributor@breathewise.demo",
    displayName: "Amit Patel",
    title: "Resident Contributor",
    description: "Active community member: log voluntary participation, view campaign progress, correct own records.",
    primaryCommunityId: "comm-anand-vihar",
  },
  viewer: {
    role: "viewer",
    userId: "user-citizen-viewer",
    email: "viewer@breathewise.demo",
    displayName: "Sunita Rao",
    title: "Citizen Observer (Viewer)",
    description: "Read-only access: inspect campaign activities, environmental estimates, and community analytics.",
    primaryCommunityId: "comm-anand-vihar",
  },
};
