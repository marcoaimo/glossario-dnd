-- Fonti SRD ufficiali in italiano: 5.1 (regole 2014) e 5.2.1 (regole 2024).
-- I contenuti si importano con tools/importa.mjs (inbox/srd51.json, inbox/srd521.json).

insert into public.fonti (id, titolo, titolo_it, tipo, ruleset, url, estratta_il, note, ordine)
values ('srd51', 'System Reference Document 5.1', 'Regole base 2014 (SRD 5.1)', 'srd', '2014', 'https://dnd.wizards.com/it/resources/systems-reference-document', date '2026-12-04', 'Questo lavoro include materiale del System Reference Document 5.1 (“SRD 5.1”) di Wizards of the Coast LLC disponibile al sito https://dnd.wizards.com/it/resources/systems-reference-document. L’SRD 5.1 è concesso in licenza sotto l’Attribuzione 4.0 Internazionale di Creative Commons disponibile al sito https://creativecommons.org/licenses/by/4.0/legalcode.it.', 1)
on conflict (id) do update set titolo = excluded.titolo, titolo_it = excluded.titolo_it, ruleset = excluded.ruleset,
  url = excluded.url, note = excluded.note;

-- il 5.2.1 non è più una sintesi: testo ufficiale italiano
update public.fonti
   set titolo_it = 'Regole base 2024 (SRD 5.2.1)', url = 'https://www.dndbeyond.com/srd', estratta_il = date '2026-12-04', note = 'Quest''opera include materiale tratto dal System Reference Document 5.2.1 ("SRD 5.2.1") di Wizards of the Coast LLC, disponibile all''indirizzo https://www.dndbeyond.com/srd. Il SRD 5.2.1 è concesso in licenza ai sensi della licenza di attribuzione 4.0 Internazionale di Creative Commons, disponibile all''indirizzo https://creativecommons.org/licenses/by/4.0/legalcode.'
 where id = 'srd521';
