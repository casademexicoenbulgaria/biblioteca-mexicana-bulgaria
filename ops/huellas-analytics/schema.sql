CREATE TABLE IF NOT EXISTS visits_test (
 id TEXT PRIMARY KEY NOT NULL, first_seen INTEGER NOT NULL, last_seen INTEGER NOT NULL,
 country TEXT NOT NULL, city TEXT NOT NULL, language TEXT NOT NULL CHECK(language IN ('ES','EN','BG')),
 home_seconds INTEGER NOT NULL DEFAULT 0 CHECK(home_seconds BETWEEN 0 AND 21600),
 reader_seconds INTEGER NOT NULL DEFAULT 0 CHECK(reader_seconds BETWEEN 0 AND 21600),
 reader_opened INTEGER NOT NULL DEFAULT 0 CHECK(reader_opened IN (0,1))
);
CREATE TABLE IF NOT EXISTS analytics_budget_day (
 day TEXT PRIMARY KEY, writes INTEGER NOT NULL DEFAULT 0 CHECK(writes BETWEEN 0 AND 10000)
);
CREATE TRIGGER IF NOT EXISTS huellas_visits_insert_budget AFTER INSERT ON visits BEGIN
 INSERT INTO analytics_budget_day(day,writes) VALUES(date('now'),1)
 ON CONFLICT(day) DO UPDATE SET writes=writes+1 WHERE writes<10000;
 SELECT CASE WHEN changes()=0 THEN RAISE(ABORT,'HUELLAS_DAILY_CAP') END;
END;
CREATE TRIGGER IF NOT EXISTS huellas_visits_update_budget AFTER UPDATE ON visits BEGIN
 INSERT INTO analytics_budget_day(day,writes) VALUES(date('now'),1)
 ON CONFLICT(day) DO UPDATE SET writes=writes+1 WHERE writes<10000;
 SELECT CASE WHEN changes()=0 THEN RAISE(ABORT,'HUELLAS_DAILY_CAP') END;
END;
CREATE TRIGGER IF NOT EXISTS huellas_test_insert_budget AFTER INSERT ON visits_test BEGIN
 INSERT INTO analytics_budget_day(day,writes) VALUES(date('now'),1)
 ON CONFLICT(day) DO UPDATE SET writes=writes+1 WHERE writes<10000;
 SELECT CASE WHEN changes()=0 THEN RAISE(ABORT,'HUELLAS_DAILY_CAP') END;
END;
CREATE TRIGGER IF NOT EXISTS huellas_test_update_budget AFTER UPDATE ON visits_test BEGIN
 INSERT INTO analytics_budget_day(day,writes) VALUES(date('now'),1)
 ON CONFLICT(day) DO UPDATE SET writes=writes+1 WHERE writes<10000;
 SELECT CASE WHEN changes()=0 THEN RAISE(ABORT,'HUELLAS_DAILY_CAP') END;
END;
