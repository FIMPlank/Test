-- Run once in the Supabase SQL editor (or psql) after applying the migrations.
-- Nobody can join until a code is set. Comparison is case-insensitive and trims spaces.
-- Share the code with your group by chat — it is NOT in the frontend bundle.
update marathon_private.settings set group_code = 'CHANGE-ME' where id = 1;
