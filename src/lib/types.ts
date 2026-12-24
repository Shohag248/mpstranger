export type MsgStatus = "sending" | "sent" | "delivered" | "read";

export type Msg = {
  id: number | string;
  role: "you" | "stranger" | "system";
  text: string;
  ts: number;
  // Server persistence fields (absent for local system notes).
  seq?: number;
  serverId?: string;
  clientMsgId?: string;
  status?: MsgStatus;
  reactions?: { mine: string | null; theirs: string | null };
};
