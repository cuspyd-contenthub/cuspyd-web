import { z } from "zod";

export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(25),
});

export const pageOf = ({ page, pageSize }) => ({ limit: pageSize, offset: (page - 1) * pageSize });

/** Escape a user-supplied string for use inside ILIKE. */
export const likeTerm = (q) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
