import { Prisma } from '@prisma/client'

export function agentMessageBodySql(): Prisma.Sql {
  return Prisma.sql`CASE
    WHEN c.type <> 'IMPORTED' THEN m.content
    WHEN m.metadata->'agentReview'->>'status' = 'approved'
      AND m.metadata->'agentReview'->>'version' = '1'
      AND m.metadata->'agentReview'->>'contentDigest' = md5(m.content)
      AND length(m.metadata->'agentReview'->>'reviewedById') > 0
      AND length(m.metadata->'agentReview'->>'reviewedAt') > 0
      AND jsonb_typeof(m.metadata->'agentReview'->'redactions') = 'array'
    THEN (
      WITH raw_spans AS (
        SELECT CASE WHEN r->>'start' ~ '^[0-9]{1,9}$' THEN (r->>'start')::int END AS start_pos,
          CASE WHEN r->>'end' ~ '^[0-9]{1,9}$' THEN (r->>'end')::int END AS end_pos,
          ord
        FROM jsonb_array_elements(m.metadata->'agentReview'->'redactions') WITH ORDINALITY AS ranges(r, ord)
      ), spans AS (
        SELECT *, lag(end_pos, 1, 0) OVER (ORDER BY ord) AS previous_end FROM raw_spans
      )
      SELECT CASE WHEN coalesce(bool_and(coalesce(
        start_pos >= previous_end AND end_pos > start_pos AND end_pos <= char_length(m.content), false
      )), true) THEN
        coalesce(string_agg(substring(m.content FROM previous_end + 1 FOR greatest(start_pos - previous_end, 0))
          || '[Commercial details removed.]', '' ORDER BY ord), '')
        || substring(m.content FROM coalesce(max(end_pos), 0) + 1)
      END FROM spans
    )
    ELSE NULL END`
}
