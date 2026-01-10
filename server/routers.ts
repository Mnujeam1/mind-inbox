import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { createThought, getUserThoughts } from "./db";
import { invokeLLM } from "./_core/llm";

export const appRouter = router({
    // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  thoughts: router({
    create: protectedProcedure
      .input(z.object({ content: z.string().min(1) }))
      .mutation(async ({ ctx, input }) => {
        return createThought(ctx.user.id, input.content);
      }),
    list: protectedProcedure.query(async ({ ctx }) => {
      return getUserThoughts(ctx.user.id, 100);
    }),
    ask: protectedProcedure
      .input(z.object({ question: z.string().min(1) }))
      .query(async ({ ctx, input }) => {
        const thoughts = await getUserThoughts(ctx.user.id, 100);
        const thoughtsText = thoughts.map(t => t.content).join("\n\n");

        const response = await invokeLLM({
          messages: [
            {
              role: "system",
              content: "You are a thoughtful assistant helping users reflect on their captured thoughts. Provide concise, insightful summaries with bullet points when relevant. Keep responses brief and focused."
            },
            {
              role: "user",
              content: `Here are my captured thoughts:\n\n${thoughtsText}\n\nQuestion: ${input.question}`
            }
          ]
        });

        return {
          answer: response.choices[0]?.message.content || ""
        };
      })
  }),
});

export type AppRouter = typeof appRouter;
