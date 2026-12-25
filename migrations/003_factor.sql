CREATE TABLE wallet_factor (
  id uuid PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_step bigint NOT NULL DEFAULT -1,
  failures integer NOT NULL DEFAULT 0,
  retry_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pending_factor ON wallet_factor(created_at) WHERE last_step = -1;
