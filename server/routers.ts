import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { analyzeImage, createCommunicationCard } from "./gemini";
import { z } from "zod";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  scene: router({
    analyze: publicProcedure
      .input(z.object({
        imageDataUrl: z.string().min(100).max(8_000_000),
        profile: z.enum(["low-vision", "wheelchair", "hearing", "language", "general"]),
        language: z.enum(["English", "Tamil", "Hindi", "Telugu"]),
        mode: z.literal("see"),
        mediaKind: z.enum(["image", "video"]),
      }))
      .mutation(({ input }) => analyzeImage(input)),
    communicate: publicProcedure
      .input(z.object({ message: z.string().min(2).max(1000), language: z.enum(["English", "Tamil", "Hindi", "Telugu"]) }))
      .mutation(({ input }) => createCommunicationCard(input)),
  }),
});

export type AppRouter = typeof appRouter;
