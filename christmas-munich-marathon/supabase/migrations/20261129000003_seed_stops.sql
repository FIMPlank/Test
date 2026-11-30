-- Route in order. Keep in sync with src/data/stops.ts
insert into marathon.stops (id, "order", name, subtitle, lat, lng, radius_m) values
  (1, 1, 'Chinesischer Turm', 'Weihnachtsmarkt im Englischen Garten', 48.1527, 11.5920, 75),
  (2, 2, 'Mittelaltermarkt', 'Wittelsbacherplatz', 48.1437, 11.5769, 75),
  (3, 3, 'Residenz', 'Weihnachtsdorf im Kaiserhof', 48.1416, 11.5792, 75),
  (4, 4, 'Am Alten Hof', 'Advent im Alten Hof', 48.1381, 11.5785, 60),
  (5, 5, 'Marienplatz', 'Münchner Christkindlmarkt', 48.1373, 11.5755, 90),
  (6, 6, 'Viktualienmarkt', 'Weihnachtsmarkt am Viktualienmarkt', 48.1351, 11.5762, 75),
  (7, 7, 'Isartor', 'Wintermarkt am Isartor', 48.1350, 11.5821, 75),
  (8, 8, 'Weißenburger Platz', 'Haidhauser Weihnachtsmarkt', 48.1290, 11.5955, 75),
  (9, 9, 'ZIEL: Gans Woanders', 'Pilgersheimer Str. 13', 48.1195, 11.5785, 50)
on conflict (id) do update set
  "order" = excluded."order",
  name = excluded.name,
  subtitle = excluded.subtitle,
  lat = excluded.lat,
  lng = excluded.lng,
  radius_m = excluded.radius_m;
