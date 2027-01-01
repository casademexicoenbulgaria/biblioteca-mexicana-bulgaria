CREATE TABLE IF NOT EXISTS campaign_counts_owner (
 day TEXT NOT NULL, source TEXT NOT NULL CHECK(source IN ('link','qr','unknown')),
 page TEXT NOT NULL CHECK(page IN ('home','reader')), is_test INTEGER NOT NULL CHECK(is_test IN (0,1)),
 views INTEGER NOT NULL DEFAULT 0 CHECK(views>=0), PRIMARY KEY(day,source,page,is_test)
);
CREATE TABLE IF NOT EXISTS visits_owner (
 id TEXT PRIMARY KEY NOT NULL, first_seen INTEGER NOT NULL,last_seen INTEGER NOT NULL,
 country TEXT NOT NULL,city TEXT NOT NULL,language TEXT NOT NULL CHECK(language IN ('ES','EN','BG')),
 home_seconds INTEGER NOT NULL DEFAULT 0 CHECK(home_seconds BETWEEN 0 AND 21600),
 reader_seconds INTEGER NOT NULL DEFAULT 0 CHECK(reader_seconds BETWEEN 0 AND 21600),
 reader_opened INTEGER NOT NULL DEFAULT 0 CHECK(reader_opened IN(0,1)),
 source TEXT NOT NULL DEFAULT 'unknown' CHECK(source IN ('link','qr','unknown'))
);
CREATE TABLE IF NOT EXISTS visits_owner_test (
 id TEXT PRIMARY KEY NOT NULL, first_seen INTEGER NOT NULL,last_seen INTEGER NOT NULL,
 country TEXT NOT NULL,city TEXT NOT NULL,language TEXT NOT NULL CHECK(language IN ('ES','EN','BG')),
 home_seconds INTEGER NOT NULL DEFAULT 0 CHECK(home_seconds BETWEEN 0 AND 21600),
 reader_seconds INTEGER NOT NULL DEFAULT 0 CHECK(reader_seconds BETWEEN 0 AND 21600),
 reader_opened INTEGER NOT NULL DEFAULT 0 CHECK(reader_opened IN(0,1)),
 source TEXT NOT NULL DEFAULT 'unknown' CHECK(source IN ('link','qr','unknown'))
);
CREATE TRIGGER IF NOT EXISTS huellas_campaign_counts_owner_insert_budget AFTER INSERT ON campaign_counts_owner BEGIN
 INSERT INTO analytics_budget_day(day,writes) VALUES(date('now'),1)
 ON CONFLICT(day) DO UPDATE SET writes=writes+1 WHERE writes<10000;
 SELECT CASE WHEN changes()=0 THEN RAISE(ABORT,'HUELLAS_DAILY_CAP') END;
END;
CREATE TRIGGER IF NOT EXISTS huellas_campaign_counts_owner_update_budget AFTER UPDATE ON campaign_counts_owner BEGIN
 INSERT INTO analytics_budget_day(day,writes) VALUES(date('now'),1)
 ON CONFLICT(day) DO UPDATE SET writes=writes+1 WHERE writes<10000;
 SELECT CASE WHEN changes()=0 THEN RAISE(ABORT,'HUELLAS_DAILY_CAP') END;
END;
CREATE TRIGGER IF NOT EXISTS huellas_visits_owner_insert_budget AFTER INSERT ON visits_owner BEGIN
 INSERT INTO analytics_budget_day(day,writes) VALUES(date('now'),1)
 ON CONFLICT(day) DO UPDATE SET writes=writes+1 WHERE writes<10000;
 SELECT CASE WHEN changes()=0 THEN RAISE(ABORT,'HUELLAS_DAILY_CAP') END;
END;
CREATE TRIGGER IF NOT EXISTS huellas_visits_owner_update_budget AFTER UPDATE ON visits_owner BEGIN
 INSERT INTO analytics_budget_day(day,writes) VALUES(date('now'),1)
 ON CONFLICT(day) DO UPDATE SET writes=writes+1 WHERE writes<10000;
 SELECT CASE WHEN changes()=0 THEN RAISE(ABORT,'HUELLAS_DAILY_CAP') END;
END;
CREATE TRIGGER IF NOT EXISTS huellas_visits_owner_test_insert_budget AFTER INSERT ON visits_owner_test BEGIN
 INSERT INTO analytics_budget_day(day,writes) VALUES(date('now'),1)
 ON CONFLICT(day) DO UPDATE SET writes=writes+1 WHERE writes<10000;
 SELECT CASE WHEN changes()=0 THEN RAISE(ABORT,'HUELLAS_DAILY_CAP') END;
END;
CREATE TRIGGER IF NOT EXISTS huellas_visits_owner_test_update_budget AFTER UPDATE ON visits_owner_test BEGIN
 INSERT INTO analytics_budget_day(day,writes) VALUES(date('now'),1)
 ON CONFLICT(day) DO UPDATE SET writes=writes+1 WHERE writes<10000;
 SELECT CASE WHEN changes()=0 THEN RAISE(ABORT,'HUELLAS_DAILY_CAP') END;
END;