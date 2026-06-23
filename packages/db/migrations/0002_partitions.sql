-- Monthly partition management for `invocations` (PRD §8, §13).
-- Create partitions ahead of ingest; drop partitions older than retention.

-- Create the monthly partition covering p_month (truncated to month start), if
-- it does not already exist. Create partitions BEFORE rows for that month land,
-- so they do not collide with the DEFAULT partition.
CREATE OR REPLACE FUNCTION ensure_invocation_partition(p_month date)
RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  start_date date := date_trunc('month', p_month)::date;
  end_date   date := (date_trunc('month', p_month) + interval '1 month')::date;
  part_name  text := format('invocations_%s', to_char(start_date, 'YYYY_MM'));
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = part_name) THEN
    EXECUTE format(
      'CREATE TABLE %I PARTITION OF invocations FOR VALUES FROM (%L) TO (%L)',
      part_name, start_date, end_date
    );
  END IF;
END;
$$;

-- Drop every monthly partition whose range ends on or before p_cutoff.
-- Used by retention enforcement (free=30d, builder=90d, team=180d).
CREATE OR REPLACE FUNCTION drop_invocation_partitions_before(p_cutoff date)
RETURNS TABLE(dropped text)
LANGUAGE plpgsql AS $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT c.relname
    FROM pg_class c
    WHERE c.relname ~ '^invocations_[0-9]{4}_[0-9]{2}$'
  LOOP
    -- Reconstruct the month from the partition name and compare to cutoff.
    IF to_date(substring(r.relname FROM 'invocations_(.*)'), 'YYYY_MM')
         + interval '1 month' <= p_cutoff THEN
      EXECUTE format('DROP TABLE IF EXISTS %I', r.relname);
      dropped := r.relname;
      RETURN NEXT;
    END IF;
  END LOOP;
END;
$$;
