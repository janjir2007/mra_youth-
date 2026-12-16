export type Page<T> = { items: T[]; total: number; page: number; limit: number; pages: number };

export type AdminRole = "superadmin" | "staff";
export type Admin = {
  id: number;
  name: string;
  username: string;
  role: AdminRole;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Tier = "basic" | "plus" | "gold";
export type MemberStatus = "pending" | "approved" | "rejected";
export type Member = {
  id: number;
  name: string;
  phone: string;
  role: string;
  company: string;
  city: string;
  memberNo: number | null;
  tier: Tier;
  status: MemberStatus;
  createdAt: string;
  updatedAt: string;
};

export type Kind = "event" | "course" | "workshop" | "meeting";
export type Activity = {
  id: number;
  code: string | null;
  kind: Kind;
  title: string;
  category: string;
  description: string;
  host: string;
  company: string;
  date: string;
  deadline: string | null;
  time: string;
  days: number | null;
  place: string;
  capacity: number;
  topics: string[];
  image: string;
  published: boolean;
  teamSize: number | null;
  usedSeats: number;
  freeSeats: number;
  registrationOpen: boolean;
  createdAt: string;
  updatedAt: string;
};

export type RegStatus = "pending" | "approved" | "rejected";
export type Player = { name: string; gameId: string };
export type Registration = {
  id: number;
  memberId: number;
  activityId: number;
  status: RegStatus;
  teamName: string;
  players: Player[];
  adminNote: string;
  createdAt: string;
  updatedAt: string;
  member: Pick<Member, "id" | "name" | "phone" | "memberNo" | "tier" | "status">;
  activity: Pick<Activity, "id" | "kind" | "title" | "date" | "teamSize">;
};

export type Partner = {
  id: number;
  name: string;
  kind: string;
  discount: number;
  description: string;
  published: boolean;
};

export type HistoryItem = { id: number; year: string; title: string; text: string; sortOrder: number };

export type Dashboard = {
  totalMembers: number;
  pendingMembers: number;
  pendingRegistrations: number;
  publishedWorkshops: number;
  publishedCourses: number;
  newestPendingMembers: Member[];
  newestPendingRegistrations: Registration[];
};
