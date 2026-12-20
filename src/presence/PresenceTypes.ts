export type PresenceState = "active" | "hidden" | "offline";

export interface OnlineUser {
  user_id: number;
  username: string;
  state: PresenceState;
  activity: string;
  idle_seconds: number;
}
