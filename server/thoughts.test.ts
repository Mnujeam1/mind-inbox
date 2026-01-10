import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(userId: number = 1): TrpcContext {
  const user: AuthenticatedUser = {
    id: userId,
    openId: `sample-user-${userId}`,
    email: `user${userId}@example.com`,
    name: `User ${userId}`,
    loginMethod: "manus",
    role: "user",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  const ctx: TrpcContext = {
    user,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: () => {},
    } as TrpcContext["res"],
  };

  return ctx;
}

describe("thoughts router", () => {
  it("creates a thought and returns it with id and timestamps", async () => {
    const ctx = createAuthContext(1);
    const caller = appRouter.createCaller(ctx);

    const result = await caller.thoughts.create({
      content: "This is a test thought",
    });

    expect(result).toBeDefined();
    expect(result.id).toBeDefined();
    expect(result.content).toBe("This is a test thought");
    expect(result.userId).toBe(1);
    expect(result.createdAt).toBeInstanceOf(Date);
    expect(result.updatedAt).toBeInstanceOf(Date);
  });

  it("lists thoughts for a user in reverse chronological order", async () => {
    const ctx = createAuthContext(2);
    const caller = appRouter.createCaller(ctx);

    // Create multiple thoughts
    const thought1 = await caller.thoughts.create({
      content: "First thought",
    });

    // Add a small delay to ensure different timestamps
    await new Promise((resolve) => setTimeout(resolve, 10));

    const thought2 = await caller.thoughts.create({
      content: "Second thought",
    });

    // List thoughts
    const thoughts = await caller.thoughts.list();

    expect(thoughts).toBeDefined();
    expect(thoughts.length).toBeGreaterThanOrEqual(2);

    // Most recent should be first
    const recentThoughts = thoughts.slice(0, 2);
    expect(recentThoughts[0].content).toBe("Second thought");
    expect(recentThoughts[1].content).toBe("First thought");
  });

  it("rejects empty thoughts", async () => {
    const ctx = createAuthContext(3);
    const caller = appRouter.createCaller(ctx);

    try {
      await caller.thoughts.create({ content: "" });
      expect.fail("Should have thrown an error");
    } catch (error: any) {
      expect(error.code).toBe("BAD_REQUEST");
    }
  });

  it("returns only the current user's thoughts", async () => {
    const ctx1 = createAuthContext(4);
    const ctx2 = createAuthContext(5);
    const caller1 = appRouter.createCaller(ctx1);
    const caller2 = appRouter.createCaller(ctx2);

    // User 1 creates a thought
    await caller1.thoughts.create({ content: "User 1 thought" });

    // User 2 creates a thought
    await caller2.thoughts.create({ content: "User 2 thought" });

    // User 1 lists thoughts - should only see their own
    const user1Thoughts = await caller1.thoughts.list();
    const user1ThoughtContents = user1Thoughts.map((t) => t.content);

    expect(user1ThoughtContents).toContain("User 1 thought");
    expect(user1ThoughtContents).not.toContain("User 2 thought");
  });
});
