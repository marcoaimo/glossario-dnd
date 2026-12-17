-- Tipi di voce per le avventure quickplay del VTT di D&D Beyond:
-- personaggi non giocanti e mappe (immagine nel bucket "immagini" più i punti d'interesse)
insert into public.tipi (id, nome, plurale, ordine) values
  ('png',   'PNG',   'Personaggi non giocanti', 52),
  ('mappa', 'Mappa', 'Mappe',                   92)
on conflict (id) do nothing;
