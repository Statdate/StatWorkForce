CREATE TABLE "FileVaultState" (
  id INTEGER PRIMARY KEY CHECK (id=1),
  verifier TEXT NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT false
);
