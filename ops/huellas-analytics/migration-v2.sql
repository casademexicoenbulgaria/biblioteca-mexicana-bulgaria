ALTER TABLE visits ADD COLUMN source TEXT NOT NULL DEFAULT 'unknown' CHECK(source IN ('link','qr','unknown'));
ALTER TABLE visits_test ADD COLUMN source TEXT NOT NULL DEFAULT 'unknown' CHECK(source IN ('link','qr','unknown'));
CREATE TABLE IF NOT EXISTS campaign_counts (
 day TEXT NOT NULL, source TEXT NOT NULL CHECK(source IN ('link','qr','unknown')),
 page TEXT NOT NULL CHECK(page IN ('home','reader')), is_test INTEGER NOT NULL CHECK(is_test IN (0,1)),
 views INTEGER NOT NULL DEFAULT 0 CHECK(views>=0), PRIMARY KEY(day,source,page,is_test)
);
CREATE TRIGGER IF NOT EXISTS huellas_counts_insert_budget AFTER INSERT ON campaign_counts BEGIN
 INSERT INTO analytics_budget_day(day,writes) VALUES(date('now'),1)
 ON CONFLICT(day) DO UPDATE SET writes=writes+1 WHERE writes<10000;
 SELECT CASE WHEN changes()=0 THEN RAISE(ABORT,'HUELLAS_DAILY_CAP') END;
END;
CREATE TRIGGER IF NOT EXISTS huellas_counts_update_budget AFTER UPDATE ON campaign_counts BEGIN
 INSERT INTO analytics_budget_day(day,writes) VALUES(date('now'),1)
 ON CONFLICT(day) DO UPDATE SET writes=writes+1 WHERE writes<10000;
 SELECT CASE WHEN changes()=0 THEN RAISE(ABORT,'HUELLAS_DAILY_CAP') END;
END;