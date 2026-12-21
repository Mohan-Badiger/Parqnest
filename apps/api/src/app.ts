import express from "express";
import helmet from "helmet";
import { z } from "zod";
import { parkingQuote } from "../../../packages/shared/src/index.js";
export const app = express();
app.disable("x-powered-by");
app.use(helmet());
app.get("/health", (_req, res) => {
  res.json({ service: "parqnest-api", status: "ok" });
});
// Public development fixture. No hold, payment, user state or PIN is accepted.
app.get("/v1/demo/quote", (req, res) => {
  const input = z
    .object({
      minutes: z
        .string()
        .regex(/^[0-9]{1,4}$/)
        .transform(Number)
        .pipe(z.number().min(30).max(1440).multipleOf(30)),
    })
    .strict()
    .safeParse(req.query);
  if (!input.success) {
    res.status(422).json({ code: "INVALID_DURATION" });
    return;
  }
  res.json(parkingQuote(input.data.minutes, 4000));
});
