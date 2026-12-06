import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      /** Always present for signed-in users; every DB query is scoped by it. */
      id: string;
    } & DefaultSession["user"];
  }
}
