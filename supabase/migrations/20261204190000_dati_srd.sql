-- =============================================================================
-- Dati di base: le 152 voci del glossario nate per la scheda Kindle (sintesi
-- italiane del SRD 5.2.1, CC BY 4.0) e 206 termini del lessico EN → IT.
--
-- Sono una migrazione e non un seed perché l'integrazione GitHub di Supabase
-- applica le migrazioni in produzione ma non il seed.sql.
-- Idempotente: non tocca fonte e termini già presenti né le voci già rivedute.
-- =============================================================================

insert into public.fonti (id, titolo, titolo_it, tipo, ruleset, url, ordine, note) values
  ('srd521', 'System Reference Document 5.2.1', 'Regole base (SRD 5.2.1)', 'srd', '2024', 'https://www.dndbeyond.com/srd', 0,
   'Contiene materiale del System Reference Document 5.2.1 di Wizards of the Coast LLC, con licenza CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Sintesi e adattamento in italiano.')
on conflict (id) do nothing;

insert into public.termini (en, it, verificato) values
  ('Ability Check', 'Prova di caratteristica', false),
  ('Ability Score Increases', 'Incrementi dei punteggi di caratteristica', true),
  ('Abjuration', 'Abiurazione', true),
  ('Acid', 'Acido', false),
  ('Acrobatics', 'Acrobazia', false),
  ('Advantage', 'Vantaggio', true),
  ('Aid', 'Aiuto', true),
  ('Ammunition', 'Munizioni', false),
  ('Animal Handling', 'Addestrare animali', false),
  ('Arcana', 'Arcano', false),
  ('Areas of Effect', 'Aree di effetto', false),
  ('Armor', 'Armatura', true),
  ('Athletics', 'Atletica', false),
  ('Attack', 'Attacco', false),
  ('Attack Roll', 'Tiro per colpire', false),
  ('Attunement', 'Sintonia', false),
  ('Backpack', 'Zaino', true),
  ('Bagpipes', 'Cornamusa', true),
  ('Barbarian', 'Barbaro', true),
  ('Bard', 'Bardo', true),
  ('Bard Subclass', 'Sottoclasse del bardo', true),
  ('Bardic Inspiration', 'Ispirazione bardica', true),
  ('Bedroll', 'Giaciglio', true),
  ('Beguiling Magic', 'Magia ammaliante', true),
  ('Beguiling Magic: Regain Use', 'Magia ammaliante: recupero', true),
  ('Bell', 'Campanella', true),
  ('Blinded', 'Accecato', true),
  ('Blindsight', 'Vista cieca', false),
  ('Bludgeoning', 'contundenti', true),
  ('Bonus Action', 'Azione bonus', false),
  ('Cantrips', 'Trucchetti', false),
  ('Charisma', 'Carisma', false),
  ('Charm Person', 'Charme su persone', true),
  ('Charmed', 'Affascinato', true),
  ('Cleave', 'Fendere', false),
  ('Cleric', 'Chierico', true),
  ('Cold', 'Freddo', false),
  ('College of Glamour', 'Collegio del Fascino', true),
  ('Common', 'Comune', true),
  ('Components', 'Componenti', false),
  ('Concentration', 'Concentrazione', true),
  ('Conjuration', 'Evocazione', true),
  ('Constitution', 'Costituzione', false),
  ('Core Bard Traits', 'Tratti base del bardo', true),
  ('Costume', 'Costume', true),
  ('Cover', 'Copertura', false),
  ('Creature Size', 'Taglia delle creature', false),
  ('Creature Type', 'Tipo di creatura', true),
  ('Critical Hit', 'Colpo critico', false),
  ('D20 Test', 'Prova con d20', false),
  ('Dagger', 'Pugnale', true),
  ('Darkvision', 'Scurovisione', false),
  ('Dash', 'Scatto', false),
  ('Deafened', 'Assordato', true),
  ('Death Saving Throws', 'Tiri salvezza contro morte', false),
  ('Deception', 'Inganno', false),
  ('Detect Magic', 'Individuazione del magico', true),
  ('Dexterity', 'Destrezza', false),
  ('Difficult Terrain', 'Terreno difficile', false),
  ('Difficulty Class', 'Classe Difficoltà', false),
  ('Disadvantage', 'Svantaggio', true),
  ('Disengage', 'Disimpegno', false),
  ('Dissonant Whispers', 'Sussurri dissonanti', true),
  ('Divination', 'Divinazione', true),
  ('Dodge', 'Schivata', false),
  ('Druid', 'Druido', true),
  ('Druidcraft', 'Artificio druidico', true),
  ('Enchantment', 'Ammaliamento', true),
  ('Entertainer', 'Intrattenitore', true),
  ('Entertainer Ability Score Improvements', 'Incrementi di caratteristica dell’intrattenitore', true),
  ('Evocation', 'Invocazione', true),
  ('Exhaustion', 'Indebolimento', true),
  ('Expertise', 'Maestria', true),
  ('Faerie Fire', 'Luminescenza', true),
  ('Fairy', 'Fata', true),
  ('Fairy Magic', 'Magia fatata', true),
  ('Falling', 'Caduta', false),
  ('Fighter', 'Guerriero', true),
  ('Finesse', 'Accurata', false),
  ('Fire', 'Fuoco', false),
  ('Flight', 'Volo', true),
  ('Flute', 'Flauto', true),
  ('Force', 'Forza', false),
  ('Friends', 'Amicizia', true),
  ('Frightened', 'Spaventato', true),
  ('Grappled', 'Afferrato', true),
  ('Graze', 'Sfiorare', false),
  ('Hand Drum', 'Tamburo a mano', true),
  ('Harp', 'Arpa', true),
  ('Healing Word', 'Parola guaritrice', true),
  ('Heavily Obscured', 'Area pesantemente oscurata', false),
  ('Heavy', 'Pesante', false),
  ('Help', 'Aiuto', false),
  ('Heroic Inspiration', 'Ispirazione eroica', false),
  ('Hide', 'Nascondersi', false),
  ('History', 'Storia', false),
  ('Illusion', 'Illusione', true),
  ('Immunity', 'Immunità', false),
  ('Incapacitated', 'Incapacitato', true),
  ('Influence', 'Influenza', false),
  ('Initiative', 'Iniziativa', false),
  ('Insight', 'Intuizione', false),
  ('Intelligence', 'Intelligenza', false),
  ('Intimidation', 'Intimidire', false),
  ('Investigation', 'Indagare', false),
  ('Invisible', 'Invisibile', true),
  ('Jack of All Trades', 'Factotum', true),
  ('Languages', 'Lingue', true),
  ('Leather', 'Armatura di cuoio', true),
  ('Light', 'Luce', false),
  ('Light Armor', 'Armature leggere', true),
  ('Lightly Obscured', 'Area leggermente oscurata', false),
  ('Lightning', 'Fulmine', false),
  ('Loading', 'Ricarica', false),
  ('Long Rest', 'Riposo lungo', false),
  ('Lute', 'Liuto', true),
  ('Lyre', 'Lira', true),
  ('Magic', 'Magia', false),
  ('Mantle of Inspiration', 'Manto di ispirazione', true),
  ('Medicine', 'Medicina', false),
  ('Mirror', 'Specchio', true),
  ('Mirror Image', 'Immagine speculare', true),
  ('Monk', 'Monaco', true),
  ('Moving Around Other Creatures', 'Attraversare altre creature', false),
  ('Musician', 'Musicista', true),
  ('Nature', 'Natura', false),
  ('Necromancy', 'Necromanzia', true),
  ('Necrotic', 'Necrotico', false),
  ('Nick', 'Intaccare', false),
  ('Opportunity Attack', 'Attacco di opportunità', false),
  ('Other Gear', 'Equipaggiamento', true),
  ('Paladin', 'Paladino', true),
  ('Paralyzed', 'Paralizzato', true),
  ('Perception', 'Percezione', false),
  ('Performance', 'Intrattenere', false),
  ('Perfume', 'Profumo', true),
  ('Persuasion', 'Persuasione', false),
  ('Petrified', 'Pietrificato', true),
  ('Phantasmal Force', 'Forza fantasma', true),
  ('Piercing', 'perforanti', true),
  ('Poison', 'Veleno', false),
  ('Poisoned', 'Avvelenato', true),
  ('Proficiency Bonus', 'Bonus di competenza', false),
  ('Prone', 'Prono', true),
  ('Psychic', 'Psichico', false),
  ('Push', 'Spingere', false),
  ('Radiant', 'Radioso', false),
  ('Range', 'Gittata', false),
  ('Ranger', 'Ranger', true),
  ('Rations', 'Razioni', true),
  ('Reach', 'Portata', false),
  ('Reaction', 'Reazione', false),
  ('Ready', 'Prepararsi', false),
  ('Religion', 'Religione', false),
  ('Resistance', 'Resistenza', false),
  ('Restrained', 'Trattenuto', true),
  ('Ritual', 'Rituale', false),
  ('Rogue', 'Ladro', true),
  ('Sap', 'Fiaccare', false),
  ('Saving Throw', 'Tiro salvezza', false),
  ('Search', 'Ricerca', false),
  ('Short Rest', 'Riposo breve', false),
  ('Silence', 'Silenzio', true),
  ('Simple Weapons', 'Armi semplici', true),
  ('Size', 'Taglia', true),
  ('Slashing', 'taglienti', true),
  ('Sleight of Hand', 'Rapidità di mano', false),
  ('Sling', 'Fionda', true),
  ('Sling Bullets', 'Proiettili da fionda', true),
  ('Slow', 'Rallentare', false),
  ('Sorcerer', 'Stregone', true),
  ('Special Movement', 'Movimento speciale', false),
  ('Spell Slots', 'Slot incantesimo', false),
  ('Spellcasting', 'Incantesimi', true),
  ('Stealth', 'Furtività', false),
  ('Strength', 'Forza', false),
  ('Study', 'Studio', false),
  ('Stunned', 'Stordito', true),
  ('Suffocation', 'Soffocamento', false),
  ('Surprise', 'Sorpresa', false),
  ('Survival', 'Sopravvivenza', false),
  ('Sylvan', 'Silvano', true),
  ('Temporary Hit Points', 'Punti ferita temporanei', false),
  ('Thrown', 'Da lancio', false),
  ('Thunder', 'Tuono', false),
  ('Tinderbox', 'Acciarino', true),
  ('Topple', 'Rovesciare', false),
  ('Transmutation', 'Trasmutazione', true),
  ('Traveler''s Clothes', 'Abiti da viaggiatore', true),
  ('Tremorsense', 'Percezione tellurica', false),
  ('Truesight', 'Vista pura', false),
  ('Two-Handed', 'Due mani', false),
  ('Two-Weapon Fighting', 'Combattere con due armi', false),
  ('Unarmed Strike', 'Colpo senz''armi', false),
  ('Unconscious', 'Privo di sensi', true),
  ('Utilize', 'Utilizzo', false),
  ('Versatile', 'Versatile', false),
  ('Vex', 'Tormentare', false),
  ('Vicious Mockery', 'Beffa crudele', true),
  ('Vulnerability', 'Vulnerabilità', false),
  ('Warlock', 'Warlock', true),
  ('Waterskin', 'Otre', true),
  ('Weapon', 'Arma', true),
  ('Wisdom', 'Saggezza', false),
  ('Wizard', 'Mago', true),
  ('Your Turn', 'Il tuo turno', false)
on conflict do nothing;

select public.glossario_importa($voci$[
{
"id": "srd521.accecato",
"fonte_id": "srd521",
"tipo": "condizione",
"titolo": "Accecato",
"titolo_en": "Blinded",
"alias": [
"Accecata"
],
"tag": [],
"testo": "Non puoi vedere e fallisci automaticamente le prove di caratteristica che richiedono la vista. I tuoi attacchi hanno svantaggio; quelli contro di te hanno vantaggio.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.affascinato",
"fonte_id": "srd521",
"tipo": "condizione",
"titolo": "Affascinato",
"titolo_en": "Charmed",
"alias": [
"Affascinata"
],
"tag": [],
"testo": "Non puoi attaccare chi ti ha affascinato né bersagliarlo con effetti dannosi. Chi ti ha affascinato ha vantaggio nelle prove per interagire socialmente con te.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.afferrato",
"fonte_id": "srd521",
"tipo": "condizione",
"titolo": "Afferrato",
"titolo_en": "Grappled",
"alias": [
"Afferrata"
],
"tag": [],
"testo": "Velocità 0, non aumentabile. Svantaggio agli attacchi contro bersagli diversi da chi ti afferra. Chi ti afferra può trascinarti o trasportarti spendendo movimento doppio, salvo che tu sia Minuscolo o almeno due taglie più piccolo. Per liberarti puoi usare un’azione e superare la CD con Atletica o Acrobazia.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.assordato",
"fonte_id": "srd521",
"tipo": "condizione",
"titolo": "Assordato",
"titolo_en": "Deafened",
"alias": [
"Assordata"
],
"tag": [],
"testo": "Non puoi udire e fallisci automaticamente le prove di caratteristica che richiedono l’udito.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.avvelenato",
"fonte_id": "srd521",
"tipo": "condizione",
"titolo": "Avvelenato",
"titolo_en": "Poisoned",
"alias": [
"Avvelenata"
],
"tag": [],
"testo": "Svantaggio ai tiri per colpire e alle prove di caratteristica.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.incapacitato",
"fonte_id": "srd521",
"tipo": "condizione",
"titolo": "Incapacitato",
"titolo_en": "Incapacitated",
"alias": [
"Incapacitata"
],
"tag": [],
"testo": "Non puoi effettuare azioni, azioni bonus o reazioni, né parlare. Perdi la concentrazione. Se tiri l’iniziativa in questa condizione, hai svantaggio.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.privo-di-sensi",
"fonte_id": "srd521",
"tipo": "condizione",
"titolo": "Privo di sensi",
"titolo_en": "Unconscious",
"alias": [
"Incosciente",
"Incoscienti",
"Priva di sensi"
],
"tag": [],
"testo": "Sei incapacitato e prono, lasci cadere gli oggetti impugnati e hai velocità 0 non aumentabile. Fallisci automaticamente i TS di Forza e Destrezza. Gli attacchi contro di te hanno vantaggio e quelli che colpiscono da entro 1,5 m sono critici. Non sei consapevole di ciò che ti circonda. Quando la condizione termina resti prono.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.trattenuto",
"fonte_id": "srd521",
"tipo": "condizione",
"titolo": "Trattenuto",
"titolo_en": "Restrained",
"alias": [
"Intralciato",
"Intralciata",
"Trattenuta"
],
"tag": [],
"testo": "Velocità 0, non aumentabile. Svantaggio ai tuoi tiri per colpire e ai TS di Destrezza; vantaggio ai tiri per colpire contro di te.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.invisibile",
"fonte_id": "srd521",
"tipo": "condizione",
"titolo": "Invisibile",
"titolo_en": "Invisible",
"alias": [],
"tag": [],
"testo": "Vantaggio all’iniziativa se sei invisibile quando la tiri. Non sei bersagliabile da effetti che richiedono di vederti, salvo che l’autore possa vederti. Il tuo equipaggiamento è occultato. Vantaggio ai tuoi attacchi e svantaggio agli attacchi contro di te, eccetto nei confronti di creature che riescono a vederti.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.paralizzato",
"fonte_id": "srd521",
"tipo": "condizione",
"titolo": "Paralizzato",
"titolo_en": "Paralyzed",
"alias": [
"Paralizzata"
],
"tag": [],
"testo": "Sei incapacitato; velocità 0 non aumentabile. Fallisci automaticamente i TS di Forza e Destrezza. Gli attacchi contro di te hanno vantaggio e quelli che colpiscono da entro 1,5 m sono critici.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.pietrificato",
"fonte_id": "srd521",
"tipo": "condizione",
"titolo": "Pietrificato",
"titolo_en": "Petrified",
"alias": [
"Pietrificata"
],
"tag": [],
"testo": "Diventi materia solida inanimata insieme agli oggetti non magici indossati o trasportati; peso ×10, non invecchi. Sei incapacitato, velocità 0 non aumentabile, fallisci automaticamente i TS di Forza e Destrezza. Gli attacchi contro di te hanno vantaggio. Resistenza a tutti i danni e immunità ad avvelenato.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.prono",
"fonte_id": "srd521",
"tipo": "condizione",
"titolo": "Prono",
"titolo_en": "Prone",
"alias": [
"Prona"
],
"tag": [],
"testo": "Puoi strisciare o spendere metà della velocità per rialzarti (impossibile se velocità 0). Svantaggio ai tuoi attacchi. Gli attacchi contro di te hanno vantaggio entro 1,5 m, altrimenti svantaggio.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.spaventato",
"fonte_id": "srd521",
"tipo": "condizione",
"titolo": "Spaventato",
"titolo_en": "Frightened",
"alias": [
"Spaventata"
],
"tag": [],
"testo": "Svantaggio a prove di caratteristica e attacchi mentre vedi la fonte della paura. Non puoi avvicinarti volontariamente a essa.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.stordito",
"fonte_id": "srd521",
"tipo": "condizione",
"titolo": "Stordito",
"titolo_en": "Stunned",
"alias": [
"Stordita"
],
"tag": [],
"testo": "Sei incapacitato. Fallisci automaticamente i TS di Forza e Destrezza. Gli attacchi contro di te hanno vantaggio.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.indebolimento",
"fonte_id": "srd521",
"tipo": "condizione",
"titolo": "Indebolimento",
"titolo_en": "Exhaustion",
"alias": [],
"tag": [],
"testo": "Ogni livello impone −2 a tutte le prove con d20 e riduce la velocità di 1,5 m. Al livello 6 muori. Un riposo lungo rimuove un livello; a zero la condizione termina.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.concentrazione",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Concentrazione",
"titolo_en": "Concentration",
"alias": [],
"tag": [],
"testo": "Puoi mantenere un solo effetto di concentrazione alla volta. Quando subisci danni, effettua un TS di Costituzione con CD pari al maggiore tra 10 e metà dei danni (arrotondata per difetto), fino a CD 30. Perdi la concentrazione se fallisci, sei incapacitato, muori o inizi a lanciare un altro incantesimo che la richiede. Puoi interromperla quando vuoi senza azione.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.vantaggio",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Vantaggio",
"titolo_en": "Advantage",
"alias": [],
"tag": [],
"testo": "Tira due d20 e usa il maggiore. Più fonti di vantaggio non si sommano; vantaggio e svantaggio si annullano.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.svantaggio",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Svantaggio",
"titolo_en": "Disadvantage",
"alias": [],
"tag": [],
"testo": "Tira due d20 e usa il minore. Più fonti di svantaggio non si sommano; vantaggio e svantaggio si annullano.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.ispirazione-eroica",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Ispirazione eroica",
"titolo_en": "Heroic Inspiration",
"alias": [],
"tag": [],
"testo": "Puoi spendere l’ispirazione eroica per ritirare un dado immediatamente dopo averlo tirato; devi usare il nuovo risultato. Puoi averne una sola alla volta.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.rituale",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Rituale",
"titolo_en": "Ritual",
"alias": [],
"tag": [],
"testo": "Se puoi lanciare un incantesimo come rituale, il lancio richiede 10 minuti aggiuntivi e non consuma slot. Devi avere l’incantesimo preparato, salvo eccezioni di classe.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.azione-bonus",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Azione bonus",
"titolo_en": "Bonus Action",
"alias": [],
"tag": [],
"testo": "Puoi effettuare una sola azione bonus nel tuo turno, e soltanto se una regola o capacità te ne concede una.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.reazione",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Reazione",
"titolo_en": "Reaction",
"alias": [],
"tag": [],
"testo": "Risposta immediata a un evento specifico. Dopo averla usata, non ne hai un’altra fino all’inizio del tuo prossimo turno.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.riposo-breve",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Riposo breve",
"titolo_en": "Short Rest",
"alias": [],
"tag": [],
"testo": "Almeno un’ora di attività leggera. Puoi spendere dadi vita per recuperare PF, aggiungendo il modificatore di Costituzione a ciascun dado, e recuperare le capacità previste.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.riposo-lungo",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Riposo lungo",
"titolo_en": "Long Rest",
"alias": [],
"tag": [],
"testo": "Almeno 8 ore di riposo, con almeno 6 ore di sonno e non più di 2 di attività leggera. Recuperi PF e dadi vita, e un livello di indebolimento, oltre alle risorse previste dalle capacità.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.attacco",
"fonte_id": "srd521",
"tipo": "azione",
"titolo": "Attacco",
"titolo_en": "Attack",
"alias": [],
"tag": [],
"testo": "Effettua un attacco con un’arma o un colpo senz’armi. Eventuali privilegi possono concedere ulteriori attacchi.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.aiuto",
"fonte_id": "srd521",
"tipo": "azione",
"titolo": "Aiuto",
"titolo_en": "Help",
"alias": [],
"tag": [],
"testo": "Aiuta un alleato in una prova con una competenza pertinente oppure distrai un nemico entro 1,5 m per dare vantaggio al prossimo attacco di un alleato contro di esso. Il beneficio scade all’inizio del tuo prossimo turno.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.disimpegno",
"fonte_id": "srd521",
"tipo": "azione",
"titolo": "Disimpegno",
"titolo_en": "Disengage",
"alias": [],
"tag": [],
"testo": "Per il resto del turno il tuo movimento non provoca attacchi di opportunità.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.influenza",
"fonte_id": "srd521",
"tipo": "azione",
"titolo": "Influenza",
"titolo_en": "Influence",
"alias": [],
"tag": [],
"testo": "Cerca di modificare il comportamento di una creatura; il DM stabilisce se occorre una prova e quale.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.magia",
"fonte_id": "srd521",
"tipo": "azione",
"titolo": "Magia",
"titolo_en": "Magic",
"alias": [],
"tag": [],
"testo": "Lancia un incantesimo con tempo di lancio di un’azione oppure usa un privilegio o oggetto magico che richiede l’azione Magia.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.nascondersi",
"fonte_id": "srd521",
"tipo": "azione",
"titolo": "Nascondersi",
"titolo_en": "Hide",
"alias": [],
"tag": [],
"testo": "Supera una prova di Furtività CD 15, fuori dalla vista dei nemici e dietro copertura adeguata o in un’area pesantemente oscurata. In caso di successo ottieni invisibile finché rimani nascosto.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.prepararsi",
"fonte_id": "srd521",
"tipo": "azione",
"titolo": "Prepararsi",
"titolo_en": "Ready",
"alias": [],
"tag": [],
"testo": "Definisci un evento percepibile e un’azione o movimento da effettuare con la reazione quando si verifica, prima del prossimo turno. Preparare un incantesimo richiede concentrazione.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.ricerca",
"fonte_id": "srd521",
"tipo": "azione",
"titolo": "Ricerca",
"titolo_en": "Search",
"alias": [],
"tag": [],
"testo": "Effettua una prova di Saggezza per individuare informazioni non evidenti.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.scatto",
"fonte_id": "srd521",
"tipo": "azione",
"titolo": "Scatto",
"titolo_en": "Dash",
"alias": [],
"tag": [],
"testo": "Ottieni movimento aggiuntivo pari alla tua velocità per il turno, dopo eventuali modificatori.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.schivata",
"fonte_id": "srd521",
"tipo": "azione",
"titolo": "Schivata",
"titolo_en": "Dodge",
"alias": [],
"tag": [],
"testo": "Fino al prossimo turno gli attacchi di creature che vedi hanno svantaggio e hai vantaggio ai TS di Destrezza. Perdi il beneficio se sei incapacitato o la velocità scende a 0.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.studio",
"fonte_id": "srd521",
"tipo": "azione",
"titolo": "Studio",
"titolo_en": "Study",
"alias": [],
"tag": [],
"testo": "Effettua una prova di Intelligenza per richiamare o analizzare informazioni.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.utilizzo",
"fonte_id": "srd521",
"tipo": "azione",
"titolo": "Utilizzo",
"titolo_en": "Utilize",
"alias": [],
"tag": [],
"testo": "Usa un oggetto non magico quando il suo utilizzo richiede un’azione.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.improvvisare",
"fonte_id": "srd521",
"tipo": "azione",
"titolo": "Improvvisare",
"titolo_en": null,
"alias": [],
"tag": [],
"testo": "Descrivi cosa vuoi tentare; il DM decide se è possibile e quali prove richiede.",
"stato": "rivista",
"dati": {}
},
{
"id": "srd521.tiro-per-colpire",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Tiro per colpire",
"titolo_en": "Attack Roll",
"alias": [
"Tiro d'attacco"
],
"tag": [
"combattimento",
"prova con d20"
],
"testo": "Tira un d20 e aggiungi il modificatore di caratteristica dell'attacco e, se sei competente nell'arma o stai lanciando un incantesimo, il bonus di competenza. Se il totale eguaglia o supera la Classe Armatura del bersaglio, colpisci.\n\n- Un 20 naturale colpisce sempre ed è un [[srd521.colpo-critico|Colpo critico]].\n- Un 1 naturale manca sempre.\n- Mischia: di norma Forza; distanza: di norma Destrezza; incantesimi: caratteristica da incantatore.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.prova-di-caratteristica",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Prova di caratteristica",
"titolo_en": "Ability Check",
"alias": [
"Prova di abilità",
"Prova"
],
"tag": [
"prova con d20"
],
"testo": "Tira un d20 e aggiungi il modificatore della caratteristica; se l'abilità o lo strumento usato è tra le tue competenze, aggiungi il bonus di competenza. Riesci se il totale eguaglia o supera la [[srd521.classe-difficolta|Classe Difficoltà]].",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.tiro-salvezza",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Tiro salvezza",
"titolo_en": "Saving Throw",
"alias": [
"TS"
],
"tag": [
"prova con d20"
],
"testo": "Tiro con d20 per resistere a un effetto: aggiungi il modificatore della caratteristica indicata e, se sei competente in quel tiro salvezza, il bonus di competenza. Riesci se il totale eguaglia o supera la CD dell'effetto.\n\nCD di un incantesimo: 8 + modificatore della caratteristica da incantatore + bonus di competenza.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.prova-con-d20",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Prova con d20",
"titolo_en": "D20 Test",
"alias": [],
"tag": [
"prova con d20"
],
"testo": "Nome generale per i tre tiri decisivi del gioco: [[srd521.prova-di-caratteristica|Prova di caratteristica]], [[srd521.tiro-salvezza|Tiro salvezza]] e [[srd521.tiro-per-colpire|Tiro per colpire]]. Le regole che parlano di «prove con d20» (per esempio [[srd521.ispirazione-eroica|Ispirazione eroica]], [[srd521.indebolimento|Indebolimento]], [[srd521.vantaggio|Vantaggio]]) valgono per tutti e tre.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.classe-difficolta",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Classe Difficoltà",
"titolo_en": "Difficulty Class",
"alias": [
"CD"
],
"tag": [
"prova con d20"
],
"testo": "Il numero da eguagliare o superare in una prova o in un tiro salvezza.\n\n| Difficoltà | CD |\n| --- | --- |\n| Molto facile | 5 |\n| Facile | 10 |\n| Media | 15 |\n| Difficile | 20 |\n| Molto difficile | 25 |\n| Quasi impossibile | 30 |",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.bonus-di-competenza",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Bonus di competenza",
"titolo_en": "Proficiency Bonus",
"alias": [
"Competenza"
],
"tag": [
"personaggio"
],
"testo": "Si aggiunge alle prove, ai tiri salvezza e agli attacchi in cui sei competente, e alle CD dei tuoi incantesimi e privilegi. Non si somma mai più di una volta allo stesso tiro, ma può essere raddoppiato (per esempio da [[srd521.maestria|Maestria]]) o dimezzato (da [[srd521.factotum|Factotum]]).\n\n| Livello | Bonus |\n| --- | --- |\n| 1–4 | +2 |\n| 5–8 | +3 |\n| 9–12 | +4 |\n| 13–16 | +5 |\n| 17–20 | +6 |",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.iniziativa",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Iniziativa",
"titolo_en": "Initiative",
"alias": [],
"tag": [
"combattimento"
],
"testo": "All'inizio del combattimento ogni partecipante effettua una prova di Destrezza (iniziativa); si agisce dal risultato più alto al più basso. Chi è sorpreso tira con [[srd521.svantaggio|Svantaggio]] (vedi [[srd521.sorpresa|Sorpresa]]); chi è [[srd521.invisibile|Invisibile]] tira con [[srd521.vantaggio|Vantaggio]].",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.sorpresa",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Sorpresa",
"titolo_en": "Surprise",
"alias": [],
"tag": [
"combattimento"
],
"testo": "Se una creatura viene colta alla sprovvista quando inizia il combattimento, tira l'[[srd521.iniziativa|Iniziativa]] con [[srd521.svantaggio|Svantaggio]].",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.il-tuo-turno",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Il tuo turno",
"titolo_en": "Your Turn",
"alias": [
"Turno"
],
"tag": [
"combattimento"
],
"testo": "Nel tuo turno puoi muoverti fino alla tua velocità ed effettuare un'azione. In più, se una capacità te la concede, una [[srd521.azione-bonus|Azione bonus]]; e fino all'inizio del prossimo turno hai una [[srd521.reazione|Reazione]].\n\n- Il movimento si può spezzare prima e dopo l'azione (e tra più attacchi).\n- Una interazione con un oggetto è gratuita (estrarre un'arma, aprire una porta); la seconda richiede l'azione [[srd521.utilizzo|Utilizzo]].\n- Parlare brevemente è gratuito.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.colpo-critico",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Colpo critico",
"titolo_en": "Critical Hit",
"alias": [
"Critico"
],
"tag": [
"combattimento",
"danni"
],
"testo": "Se ottieni 20 naturale a un tiro per colpire, colpisci con un critico: tira due volte tutti i dadi di danno dell'attacco, sommali e poi aggiungi i modificatori normali.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.attacco-di-opportunita",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Attacco di opportunità",
"titolo_en": "Opportunity Attack",
"alias": [
"AdO"
],
"tag": [
"combattimento",
"reazione"
],
"testo": "Quando una creatura che puoi vedere esce dalla tua portata, puoi usare la [[srd521.reazione|Reazione]] per effettuare un attacco in mischia con un'arma o un colpo senz'armi contro di lei, appena prima che esca.\n\nNon provocano attacchi di opportunità: l'azione [[srd521.disimpegno|Disimpegno]], il teletrasporto e i movimenti in cui qualcuno o qualcosa ti sposta senza usare il tuo movimento, azione o reazione.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.copertura",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Copertura",
"titolo_en": "Cover",
"alias": [],
"tag": [
"combattimento"
],
"testo": "Ostacoli tra te e chi ti attacca. Si applica solo la copertura più ampia.\n\n| Copertura | Effetto |\n| --- | --- |\n| Mezza | +2 a CA e TS di Destrezza |\n| Tre quarti | +5 a CA e TS di Destrezza |\n| Totale | non puoi essere bersagliato direttamente |",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.colpo-senz-armi",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Colpo senz'armi",
"titolo_en": "Unarmed Strike",
"alias": [
"Lotta",
"Spinta",
"Afferrare"
],
"tag": [
"combattimento"
],
"testo": "Attacco in mischia con pugni, calci, testate. Bonus all'attacco: modificatore di Forza + bonus di competenza. Scegli l'effetto:\n\n- **Danno:** 1 + modificatore di Forza danni contundenti.\n- **Lotta:** il bersaglio (al massimo una taglia più grande di te, entro portata, e devi avere una mano libera) fa un TS di Forza o Destrezza (a sua scelta) con CD 8 + modificatore di Forza + bonus di competenza; se fallisce è [[srd521.afferrato|Afferrato]].\n- **Spinta:** stessa CD e stesso limite di taglia; se fallisce lo spingi di 1,5 m o lo rendi [[srd521.prono|Prono]].",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.combattere-con-due-armi",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Combattere con due armi",
"titolo_en": "Two-Weapon Fighting",
"alias": [],
"tag": [
"combattimento",
"armi"
],
"testo": "Quando effettui l'azione [[srd521.attacco|Attacco]] con un'arma [[srd521.leggera|Leggera]] in una mano, puoi effettuare un attacco extra come [[srd521.azione-bonus|Azione bonus]] con un'altra arma Leggera. Al danno di questo attacco non aggiungi il modificatore di caratteristica, salvo che sia negativo. Vedi anche la maestria [[srd521.intaccare|Intaccare]].",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.punti-ferita-temporanei",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Punti ferita temporanei",
"titolo_en": "Temporary Hit Points",
"alias": [
"PF temporanei"
],
"tag": [
"danni"
],
"testo": "Assorbono i danni prima dei punti ferita normali. Non si sommano: se ne ricevi di nuovi scegli se tenere i vecchi o i nuovi. Le cure non li ripristinano e non contano per il massimo dei PF. Durano fino a un [[srd521.riposo-lungo|Riposo lungo]], salvo indicazione diversa.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.resistenza",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Resistenza",
"titolo_en": "Resistance",
"alias": [],
"tag": [
"danni"
],
"testo": "Subisci metà dei danni di quel tipo (arrotondati per difetto). Più resistenze allo stesso tipo non si sommano. Ordine di applicazione: prima i modificatori al danno, poi la resistenza, poi la [[srd521.vulnerabilita|Vulnerabilità]].",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.vulnerabilita",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Vulnerabilità",
"titolo_en": "Vulnerability",
"alias": [],
"tag": [
"danni"
],
"testo": "Subisci il doppio dei danni di quel tipo. Più vulnerabilità allo stesso tipo non si sommano. Si applica dopo la [[srd521.resistenza|Resistenza]].",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.immunita",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Immunità",
"titolo_en": "Immunity",
"alias": [],
"tag": [
"danni"
],
"testo": "Immunità a un tipo di danno: non subisci danni di quel tipo. Immunità a una condizione: la condizione non ti si applica.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.tiri-salvezza-contro-morte",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Tiri salvezza contro morte",
"titolo_en": "Death Saving Throws",
"alias": [
"TS contro morte",
"Morte",
"Stabilizzare",
"0 punti ferita"
],
"tag": [
"danni"
],
"testo": "Se inizi il turno a 0 punti ferita, tira un d20 senza modificatori.\n\n- 10 o più: un successo. Meno di 10: un fallimento.\n- 1 naturale: due fallimenti. 20 naturale: recuperi 1 PF.\n- Tre successi: sei stabile. Tre fallimenti: muori.\n- Se subisci danni a 0 PF conti un fallimento (due se il colpo è critico).\n- Se i danni che ti portano a 0 PF, una volta sottratti i PF che avevi, eguagliano o superano il tuo massimo di PF, muori sul colpo.\n\nI conteggi si azzerano quando recuperi PF o vieni stabilizzato. Stabilizzare: azione [[srd521.aiuto|Aiuto]] e prova di Saggezza (Medicina) CD 10.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.terreno-difficile",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Terreno difficile",
"titolo_en": "Difficult Terrain",
"alias": [],
"tag": [
"movimento"
],
"testo": "Ogni 1,5 m di movimento costa 1,5 m extra. Lo spazio di un'altra creatura (non alleata e non Minuscola) conta come terreno difficile.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.movimento-speciale",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Movimento speciale",
"titolo_en": "Special Movement",
"alias": [
"Saltare",
"Nuotare",
"Scalare",
"Strisciare"
],
"tag": [
"movimento"
],
"testo": "- **Strisciare, nuotare, scalare:** ogni 1,5 m costa 1,5 m extra, salvo che tu abbia una velocità di nuoto o di scalata.\n- **Salto in lungo:** con almeno 3 m di rincorsa copri tanti piedi quanto il tuo punteggio di Forza (circa 0,3 m per punto); da fermo la metà.\n- **Salto in alto:** con 3 m di rincorsa sali di 3 piedi + modificatore di Forza (circa 0,9 m + 0,3 m per punto); da fermo la metà.\n- Ogni piede saltato costa un piede di movimento.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.attraversare-altre-creature",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Attraversare altre creature",
"titolo_en": "Moving Around Other Creatures",
"alias": [],
"tag": [
"movimento"
],
"testo": "Puoi muoverti attraverso lo spazio di un alleato, di una creatura [[srd521.incapacitato|incapacitata]], di una creatura Minuscola o di una creatura di almeno due taglie più grande o più piccola di te. Lo spazio di un'altra creatura è [[srd521.terreno-difficile|Terreno difficile]] per te, salvo che sia Minuscola o tua alleata. Non puoi terminare il movimento nello spazio di un'altra creatura.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.caduta",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Caduta",
"titolo_en": "Falling",
"alias": [],
"tag": [
"pericoli"
],
"testo": "Al termine di una caduta subisci 1d6 danni contundenti ogni 3 m di caduta, fino a un massimo di 20d6, e atterri [[srd521.prono|Prono]] se subisci danni.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.soffocamento",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Soffocamento",
"titolo_en": "Suffocation",
"alias": [],
"tag": [
"pericoli"
],
"testo": "Puoi trattenere il respiro per un numero di minuti pari a 1 + modificatore di Costituzione (minimo 30 secondi). Quando finisci il fiato, guadagni un livello di [[srd521.indebolimento|Indebolimento]] alla fine di ogni tuo turno. Quando torni a respirare rimuovi i livelli guadagnati in questo modo.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.taglia-delle-creature",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Taglia delle creature",
"titolo_en": "Creature Size",
"alias": [
"Taglia",
"Minuscola",
"Piccola",
"Media",
"Grande",
"Enorme",
"Mastodontica"
],
"tag": [
"creature"
],
"testo": "| Taglia | Spazio |\n| --- | --- |\n| Minuscola | 0,75 × 0,75 m |\n| Piccola | 1,5 × 1,5 m |\n| Media | 1,5 × 1,5 m |\n| Grande | 3 × 3 m |\n| Enorme | 4,5 × 4,5 m |\n| Mastodontica | 6 × 6 m o più |",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.luce",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Luce",
"titolo_en": "Light",
"alias": [
"Luce intensa",
"Luce fioca",
"Oscurità"
],
"tag": [
"visione"
],
"testo": "- **Luce intensa:** si vede normalmente.\n- **Luce fioca:** crea un'[[srd521.area-leggermente-oscurata|Area leggermente oscurata]].\n- **Oscurità:** crea un'[[srd521.area-pesantemente-oscurata|Area pesantemente oscurata]].",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.area-leggermente-oscurata",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Area leggermente oscurata",
"titolo_en": "Lightly Obscured",
"alias": [],
"tag": [
"visione"
],
"testo": "Luce fioca, nebbia rada, fogliame moderato. Hai [[srd521.svantaggio|Svantaggio]] alle prove di Saggezza (Percezione) basate sulla vista.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.area-pesantemente-oscurata",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Area pesantemente oscurata",
"titolo_en": "Heavily Obscured",
"alias": [],
"tag": [
"visione"
],
"testo": "Oscurità, nebbia fitta, fogliame denso. Quando provi a vedere qualcosa al suo interno sei di fatto [[srd521.accecato|Accecato]].",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.scurovisione",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Scurovisione",
"titolo_en": "Darkvision",
"alias": [
"Visione al buio"
],
"tag": [
"visione",
"sensi"
],
"testo": "Entro il raggio indicato vedi nella luce fioca come se fosse luce intensa e nell'oscurità come se fosse luce fioca. Nell'oscurità non distingui i colori, solo sfumature di grigio.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.vista-cieca",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Vista cieca",
"titolo_en": "Blindsight",
"alias": [],
"tag": [
"visione",
"sensi"
],
"testo": "Entro il raggio indicato percepisci ciò che ti circonda senza bisogno della vista: individui creature e oggetti anche se sei [[srd521.accecato|Accecato]] o sono in oscurità, e anche creature [[srd521.invisibile|invisibili]].",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.vista-pura",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Vista pura",
"titolo_en": "Truesight",
"alias": [],
"tag": [
"visione",
"sensi"
],
"testo": "Entro il raggio indicato vedi nell'oscurità normale e magica, vedi le creature e gli oggetti invisibili, riconosci automaticamente le illusioni visive e riesci nei tiri salvezza contro di esse, scorgi la forma originale dei mutaforma e delle creature trasformate dalla magia, e vedi nel Piano Etereo.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.percezione-tellurica",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Percezione tellurica",
"titolo_en": "Tremorsense",
"alias": [],
"tag": [
"sensi"
],
"testo": "Entro il raggio indicato individui la posizione di creature e oggetti che sono a contatto con la tua stessa superficie (terreno, parete, soffitto) o immersi nello stesso liquido.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.trucchetti",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Trucchetti",
"titolo_en": "Cantrips",
"alias": [
"Trucchetto"
],
"tag": [
"magia"
],
"testo": "Incantesimi di livello 0: si lanciano senza consumare slot. Molti aumentano di potenza ai livelli di personaggio 5, 11 e 17.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.slot-incantesimo",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Slot incantesimo",
"titolo_en": "Spell Slots",
"alias": [
"Slot",
"Livello superiore"
],
"tag": [
"magia"
],
"testo": "Per lanciare un incantesimo di livello 1 o superiore spendi uno slot di livello pari o superiore. Con uno slot più alto molti incantesimi hanno effetti potenziati (indicati come «Con slot di livello superiore»). Gli slot spesi si recuperano con un [[srd521.riposo-lungo|Riposo lungo]], salvo privilegi diversi.\n\n**Un solo slot per turno:** puoi spendere un solo slot incantesimo per lanciare un incantesimo nel tuo turno.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.componenti",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Componenti",
"titolo_en": "Components",
"alias": [
"V, S, M",
"Componente verbale",
"Componente somatica",
"Componente materiale",
"Focus"
],
"tag": [
"magia"
],
"testo": "- **V (verbale):** devi poter parlare; impossibile se imbavagliato o in un'area di [[srd521.silenzio|Silenzio]].\n- **S (somatica):** serve almeno una mano libera per i gesti.\n- **M (materiale):** servono i materiali indicati, oppure un borsello per componenti o un focus da incantatore. Se il materiale ha un costo indicato o viene consumato, devi possederlo davvero.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.aree-di-effetto",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Aree di effetto",
"titolo_en": "Areas of Effect",
"alias": [
"Cono",
"Cubo",
"Cilindro",
"Emanazione",
"Linea",
"Sfera"
],
"tag": [
"magia"
],
"testo": "- **Cono:** si allarga dal punto di origine; la larghezza in ogni punto è pari alla distanza dall'origine.\n- **Cubo:** l'origine sta su una faccia del cubo.\n- **Cilindro:** l'origine è il centro della base circolare.\n- **Emanazione:** si estende in ogni direzione da una creatura o un oggetto e si muove con esso.\n- **Linea:** si estende dall'origine in linea retta.\n- **Sfera:** l'origine è il centro.\n\nDi norma l'origine non è inclusa nell'area, salvo l'emanazione dove la creatura d'origine è esclusa solo se indicato.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.sintonia",
"fonte_id": "srd521",
"tipo": "regola",
"titolo": "Sintonia",
"titolo_en": "Attunement",
"alias": [],
"tag": [
"oggetti magici"
],
"testo": "Alcuni oggetti magici richiedono sintonia: per stabilirla passi un riposo breve concentrato sull'oggetto. Puoi essere in sintonia con al massimo tre oggetti. La sintonia termina se non soddisfi più i requisiti, se l'oggetto resta a più di 30 m da te per almeno 24 ore, se muori o se un'altra creatura si sintonizza con esso; puoi anche interromperla volontariamente durante un riposo breve.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.acido",
"fonte_id": "srd521",
"tipo": "tipo-danno",
"titolo": "Acido",
"titolo_en": "Acid",
"alias": [
"da acido"
],
"tag": [
"danni"
],
"testo": "Sostanze corrosive e succhi digestivi. Vedi anche [[srd521.resistenza|Resistenza]], [[srd521.vulnerabilita|Vulnerabilità]], [[srd521.immunita|Immunità]].",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.contundente",
"fonte_id": "srd521",
"tipo": "tipo-danno",
"titolo": "Contundente",
"titolo_en": "Bludgeoning",
"alias": [
"contundenti"
],
"tag": [
"danni"
],
"testo": "Colpi di forza bruta: martelli, cadute, stritolamento. Vedi anche [[srd521.resistenza|Resistenza]], [[srd521.vulnerabilita|Vulnerabilità]], [[srd521.immunita|Immunità]].",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.freddo",
"fonte_id": "srd521",
"tipo": "tipo-danno",
"titolo": "Freddo",
"titolo_en": "Cold",
"alias": [
"da freddo"
],
"tag": [
"danni"
],
"testo": "Gelo infernale, soffio gelido, freddo estremo. Vedi anche [[srd521.resistenza|Resistenza]], [[srd521.vulnerabilita|Vulnerabilità]], [[srd521.immunita|Immunità]].",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.fuoco",
"fonte_id": "srd521",
"tipo": "tipo-danno",
"titolo": "Fuoco",
"titolo_en": "Fire",
"alias": [
"da fuoco"
],
"tag": [
"danni"
],
"testo": "Fiamme, soffio infuocato, calore estremo. Vedi anche [[srd521.resistenza|Resistenza]], [[srd521.vulnerabilita|Vulnerabilità]], [[srd521.immunita|Immunità]].",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.forza-tipo-danno",
"fonte_id": "srd521",
"tipo": "tipo-danno",
"titolo": "Forza",
"titolo_en": "Force",
"alias": [
"da forza"
],
"tag": [
"danni"
],
"testo": "Energia magica pura modellata in forma dannosa. Pochissime creature vi resistono. Vedi anche [[srd521.resistenza|Resistenza]], [[srd521.vulnerabilita|Vulnerabilità]], [[srd521.immunita|Immunità]].",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.fulmine",
"fonte_id": "srd521",
"tipo": "tipo-danno",
"titolo": "Fulmine",
"titolo_en": "Lightning",
"alias": [
"da fulmine"
],
"tag": [
"danni"
],
"testo": "Elettricità, scariche e fulmini. Vedi anche [[srd521.resistenza|Resistenza]], [[srd521.vulnerabilita|Vulnerabilità]], [[srd521.immunita|Immunità]].",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.necrotico",
"fonte_id": "srd521",
"tipo": "tipo-danno",
"titolo": "Necrotico",
"titolo_en": "Necrotic",
"alias": [
"necrotici"
],
"tag": [
"danni"
],
"testo": "Energia che consuma la vita: non morti, magia della morte. Vedi anche [[srd521.resistenza|Resistenza]], [[srd521.vulnerabilita|Vulnerabilità]], [[srd521.immunita|Immunità]].",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.perforante",
"fonte_id": "srd521",
"tipo": "tipo-danno",
"titolo": "Perforante",
"titolo_en": "Piercing",
"alias": [
"perforanti"
],
"tag": [
"danni"
],
"testo": "Attacchi che penetrano: lance, frecce, morsi. Vedi anche [[srd521.resistenza|Resistenza]], [[srd521.vulnerabilita|Vulnerabilità]], [[srd521.immunita|Immunità]].",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.veleno",
"fonte_id": "srd521",
"tipo": "tipo-danno",
"titolo": "Veleno",
"titolo_en": "Poison",
"alias": [
"da veleno"
],
"tag": [
"danni"
],
"testo": "Tossine, gas velenosi, punture. Vedi anche [[srd521.resistenza|Resistenza]], [[srd521.vulnerabilita|Vulnerabilità]], [[srd521.immunita|Immunità]].",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.psichico",
"fonte_id": "srd521",
"tipo": "tipo-danno",
"titolo": "Psichico",
"titolo_en": "Psychic",
"alias": [
"psichici"
],
"tag": [
"danni"
],
"testo": "Attacchi alla mente. Vedi anche [[srd521.resistenza|Resistenza]], [[srd521.vulnerabilita|Vulnerabilità]], [[srd521.immunita|Immunità]].",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.radioso",
"fonte_id": "srd521",
"tipo": "tipo-danno",
"titolo": "Radioso",
"titolo_en": "Radiant",
"alias": [
"radiosi"
],
"tag": [
"danni"
],
"testo": "Energia divina e luce bruciante. Vedi anche [[srd521.resistenza|Resistenza]], [[srd521.vulnerabilita|Vulnerabilità]], [[srd521.immunita|Immunità]].",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.tagliente",
"fonte_id": "srd521",
"tipo": "tipo-danno",
"titolo": "Tagliente",
"titolo_en": "Slashing",
"alias": [
"taglienti"
],
"tag": [
"danni"
],
"testo": "Lame, artigli, asce. Vedi anche [[srd521.resistenza|Resistenza]], [[srd521.vulnerabilita|Vulnerabilità]], [[srd521.immunita|Immunità]].",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.tuono",
"fonte_id": "srd521",
"tipo": "tipo-danno",
"titolo": "Tuono",
"titolo_en": "Thunder",
"alias": [
"da tuono"
],
"tag": [
"danni"
],
"testo": "Onde sonore e boati assordanti. Vedi anche [[srd521.resistenza|Resistenza]], [[srd521.vulnerabilita|Vulnerabilità]], [[srd521.immunita|Immunità]].",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.abiurazione",
"fonte_id": "srd521",
"tipo": "scuola-magia",
"titolo": "Abiurazione",
"titolo_en": "Abjuration",
"alias": [],
"tag": [
"magia"
],
"testo": "Protezione: barriere, interdizioni, annullamento di effetti dannosi o magici.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.ammaliamento",
"fonte_id": "srd521",
"tipo": "scuola-magia",
"titolo": "Ammaliamento",
"titolo_en": "Enchantment",
"alias": [],
"tag": [
"magia"
],
"testo": "Influenza sulla mente: affascinare, comandare, confondere.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.divinazione",
"fonte_id": "srd521",
"tipo": "scuola-magia",
"titolo": "Divinazione",
"titolo_en": "Divination",
"alias": [],
"tag": [
"magia"
],
"testo": "Conoscenza: rivelare informazioni, scrutare, prevedere.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.evocazione",
"fonte_id": "srd521",
"tipo": "scuola-magia",
"titolo": "Evocazione",
"titolo_en": "Conjuration",
"alias": [],
"tag": [
"magia"
],
"testo": "Trasporto di creature e oggetti da un luogo all'altro, compresi teletrasporto ed evocazioni di creature.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.illusione",
"fonte_id": "srd521",
"tipo": "scuola-magia",
"titolo": "Illusione",
"titolo_en": "Illusion",
"alias": [],
"tag": [
"magia"
],
"testo": "Inganno dei sensi e della mente: immagini, suoni, travestimenti.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.invocazione",
"fonte_id": "srd521",
"tipo": "scuola-magia",
"titolo": "Invocazione",
"titolo_en": "Evocation",
"alias": [],
"tag": [
"magia"
],
"testo": "Energia elementale e magica: fuoco, fulmini, guarigione, luce.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.necromanzia",
"fonte_id": "srd521",
"tipo": "scuola-magia",
"titolo": "Necromanzia",
"titolo_en": "Necromancy",
"alias": [],
"tag": [
"magia"
],
"testo": "Vita, morte e non morte: drenare energia vitale, animare cadaveri.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.trasmutazione",
"fonte_id": "srd521",
"tipo": "scuola-magia",
"titolo": "Trasmutazione",
"titolo_en": "Transmutation",
"alias": [],
"tag": [
"magia"
],
"testo": "Modifica delle proprietà di creature, oggetti o ambiente.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.forza",
"fonte_id": "srd521",
"tipo": "caratteristica",
"titolo": "Forza",
"titolo_en": "Strength",
"alias": [
"FOR"
],
"tag": [],
"testo": "Potenza fisica e atletismo. Attacchi in mischia, sollevare, spingere, saltare.\n\nModificatore = (punteggio − 10) ÷ 2, arrotondato per difetto.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.destrezza",
"fonte_id": "srd521",
"tipo": "caratteristica",
"titolo": "Destrezza",
"titolo_en": "Dexterity",
"alias": [
"DES"
],
"tag": [],
"testo": "Agilità, riflessi ed equilibrio. Attacchi a distanza e con armi accurate, CA con armature leggere, iniziativa.\n\nModificatore = (punteggio − 10) ÷ 2, arrotondato per difetto.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.costituzione",
"fonte_id": "srd521",
"tipo": "caratteristica",
"titolo": "Costituzione",
"titolo_en": "Constitution",
"alias": [
"COS"
],
"tag": [],
"testo": "Salute e resistenza. Punti ferita, mantenere la [[srd521.concentrazione|Concentrazione]].\n\nModificatore = (punteggio − 10) ÷ 2, arrotondato per difetto.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.intelligenza",
"fonte_id": "srd521",
"tipo": "caratteristica",
"titolo": "Intelligenza",
"titolo_en": "Intelligence",
"alias": [
"INT"
],
"tag": [],
"testo": "Ragionamento e memoria. Caratteristica da incantatore del mago.\n\nModificatore = (punteggio − 10) ÷ 2, arrotondato per difetto.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.saggezza",
"fonte_id": "srd521",
"tipo": "caratteristica",
"titolo": "Saggezza",
"titolo_en": "Wisdom",
"alias": [
"SAG"
],
"tag": [],
"testo": "Percezione e intuito. Caratteristica da incantatore di chierico, druido, ranger e monaco.\n\nModificatore = (punteggio − 10) ÷ 2, arrotondato per difetto.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.carisma",
"fonte_id": "srd521",
"tipo": "caratteristica",
"titolo": "Carisma",
"titolo_en": "Charisma",
"alias": [
"CAR"
],
"tag": [],
"testo": "Sicurezza, presenza e forza di personalità. Caratteristica da incantatore di bardo, paladino, stregone e warlock.\n\nModificatore = (punteggio − 10) ÷ 2, arrotondato per difetto.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.acrobazia",
"fonte_id": "srd521",
"tipo": "abilita",
"titolo": "Acrobazia",
"titolo_en": "Acrobatics",
"alias": [],
"tag": [],
"testo": "Restare in equilibrio, capriole, evitare di cadere, liberarsi da una presa.\n\nCaratteristica: [[srd521.destrezza|Destrezza]].",
"stato": "tradotta",
"dati": {
"caratteristica": "Destrezza"
}
},
{
"id": "srd521.addestrare-animali",
"fonte_id": "srd521",
"tipo": "abilita",
"titolo": "Addestrare animali",
"titolo_en": "Animal Handling",
"alias": [],
"tag": [],
"testo": "Calmare, guidare o capire le intenzioni di un animale.\n\nCaratteristica: [[srd521.saggezza|Saggezza]].",
"stato": "tradotta",
"dati": {
"caratteristica": "Saggezza"
}
},
{
"id": "srd521.arcano",
"fonte_id": "srd521",
"tipo": "abilita",
"titolo": "Arcano",
"titolo_en": "Arcana",
"alias": [],
"tag": [],
"testo": "Conoscenze su incantesimi, oggetti magici, simboli arcani, piani di esistenza.\n\nCaratteristica: [[srd521.intelligenza|Intelligenza]].",
"stato": "tradotta",
"dati": {
"caratteristica": "Intelligenza"
}
},
{
"id": "srd521.atletica",
"fonte_id": "srd521",
"tipo": "abilita",
"titolo": "Atletica",
"titolo_en": "Athletics",
"alias": [],
"tag": [],
"testo": "Saltare lontano, nuotare controcorrente, scalare, sfuggire a una lotta.\n\nCaratteristica: [[srd521.forza-tipo-danno|Forza]].",
"stato": "tradotta",
"dati": {
"caratteristica": "Forza"
}
},
{
"id": "srd521.furtivita",
"fonte_id": "srd521",
"tipo": "abilita",
"titolo": "Furtività",
"titolo_en": "Stealth",
"alias": [],
"tag": [],
"testo": "Muoversi senza farsi notare e nascondersi.\n\nCaratteristica: [[srd521.destrezza|Destrezza]].",
"stato": "tradotta",
"dati": {
"caratteristica": "Destrezza"
}
},
{
"id": "srd521.indagare",
"fonte_id": "srd521",
"tipo": "abilita",
"titolo": "Indagare",
"titolo_en": "Investigation",
"alias": [],
"tag": [],
"testo": "Trovare indizi, dedurre, individuare punti deboli e meccanismi nascosti.\n\nCaratteristica: [[srd521.intelligenza|Intelligenza]].",
"stato": "tradotta",
"dati": {
"caratteristica": "Intelligenza"
}
},
{
"id": "srd521.inganno",
"fonte_id": "srd521",
"tipo": "abilita",
"titolo": "Inganno",
"titolo_en": "Deception",
"alias": [],
"tag": [],
"testo": "Mentire in modo convincente, travestirsi, depistare.\n\nCaratteristica: [[srd521.carisma|Carisma]].",
"stato": "tradotta",
"dati": {
"caratteristica": "Carisma"
}
},
{
"id": "srd521.intimidire",
"fonte_id": "srd521",
"tipo": "abilita",
"titolo": "Intimidire",
"titolo_en": "Intimidation",
"alias": [],
"tag": [],
"testo": "Influenzare con minacce e atteggiamento ostile.\n\nCaratteristica: [[srd521.carisma|Carisma]].",
"stato": "tradotta",
"dati": {
"caratteristica": "Carisma"
}
},
{
"id": "srd521.intrattenere",
"fonte_id": "srd521",
"tipo": "abilita",
"titolo": "Intrattenere",
"titolo_en": "Performance",
"alias": [],
"tag": [],
"testo": "Recitare, suonare, cantare, ballare davanti a un pubblico.\n\nCaratteristica: [[srd521.carisma|Carisma]].",
"stato": "tradotta",
"dati": {
"caratteristica": "Carisma"
}
},
{
"id": "srd521.intuizione",
"fonte_id": "srd521",
"tipo": "abilita",
"titolo": "Intuizione",
"titolo_en": "Insight",
"alias": [],
"tag": [],
"testo": "Capire stati d'animo e intenzioni, accorgersi di una bugia.\n\nCaratteristica: [[srd521.saggezza|Saggezza]].",
"stato": "tradotta",
"dati": {
"caratteristica": "Saggezza"
}
},
{
"id": "srd521.medicina",
"fonte_id": "srd521",
"tipo": "abilita",
"titolo": "Medicina",
"titolo_en": "Medicine",
"alias": [],
"tag": [],
"testo": "Diagnosticare malanni e stabilizzare chi è a 0 punti ferita.\n\nCaratteristica: [[srd521.saggezza|Saggezza]].",
"stato": "tradotta",
"dati": {
"caratteristica": "Saggezza"
}
},
{
"id": "srd521.natura",
"fonte_id": "srd521",
"tipo": "abilita",
"titolo": "Natura",
"titolo_en": "Nature",
"alias": [],
"tag": [],
"testo": "Conoscenze su terreni, piante, animali e clima.\n\nCaratteristica: [[srd521.intelligenza|Intelligenza]].",
"stato": "tradotta",
"dati": {
"caratteristica": "Intelligenza"
}
},
{
"id": "srd521.percezione",
"fonte_id": "srd521",
"tipo": "abilita",
"titolo": "Percezione",
"titolo_en": "Perception",
"alias": [],
"tag": [],
"testo": "Notare qualcosa con vista, udito o altri sensi.\n\nCaratteristica: [[srd521.saggezza|Saggezza]].",
"stato": "tradotta",
"dati": {
"caratteristica": "Saggezza"
}
},
{
"id": "srd521.persuasione",
"fonte_id": "srd521",
"tipo": "abilita",
"titolo": "Persuasione",
"titolo_en": "Persuasion",
"alias": [],
"tag": [],
"testo": "Influenzare con tatto, garbo e buona fede.\n\nCaratteristica: [[srd521.carisma|Carisma]].",
"stato": "tradotta",
"dati": {
"caratteristica": "Carisma"
}
},
{
"id": "srd521.rapidita-di-mano",
"fonte_id": "srd521",
"tipo": "abilita",
"titolo": "Rapidità di mano",
"titolo_en": "Sleight of Hand",
"alias": [],
"tag": [],
"testo": "Borseggiare, nascondere un oggetto, giochi di prestigio.\n\nCaratteristica: [[srd521.destrezza|Destrezza]].",
"stato": "tradotta",
"dati": {
"caratteristica": "Destrezza"
}
},
{
"id": "srd521.religione",
"fonte_id": "srd521",
"tipo": "abilita",
"titolo": "Religione",
"titolo_en": "Religion",
"alias": [],
"tag": [],
"testo": "Conoscenze su divinità, riti, culti e simboli sacri.\n\nCaratteristica: [[srd521.intelligenza|Intelligenza]].",
"stato": "tradotta",
"dati": {
"caratteristica": "Intelligenza"
}
},
{
"id": "srd521.sopravvivenza",
"fonte_id": "srd521",
"tipo": "abilita",
"titolo": "Sopravvivenza",
"titolo_en": "Survival",
"alias": [],
"tag": [],
"testo": "Seguire tracce, orientarsi, cacciare, prevedere il tempo.\n\nCaratteristica: [[srd521.saggezza|Saggezza]].",
"stato": "tradotta",
"dati": {
"caratteristica": "Saggezza"
}
},
{
"id": "srd521.storia",
"fonte_id": "srd521",
"tipo": "abilita",
"titolo": "Storia",
"titolo_en": "History",
"alias": [],
"tag": [],
"testo": "Conoscenze su eventi storici, regni, guerre e civiltà perdute.\n\nCaratteristica: [[srd521.intelligenza|Intelligenza]].",
"stato": "tradotta",
"dati": {
"caratteristica": "Intelligenza"
}
},
{
"id": "srd521.accurata",
"fonte_id": "srd521",
"tipo": "proprieta-arma",
"titolo": "Accurata",
"titolo_en": "Finesse",
"alias": [],
"tag": [
"armi"
],
"testo": "Per tiro per colpire e danni puoi usare Forza o Destrezza, a scelta, ma la stessa per entrambi.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.da-lancio",
"fonte_id": "srd521",
"tipo": "proprieta-arma",
"titolo": "Da lancio",
"titolo_en": "Thrown",
"alias": [],
"tag": [
"armi"
],
"testo": "Puoi lanciare l'arma per un attacco a distanza usando la stessa caratteristica dell'attacco in mischia. Puoi estrarla come parte dell'attacco.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.due-mani",
"fonte_id": "srd521",
"tipo": "proprieta-arma",
"titolo": "Due mani",
"titolo_en": "Two-Handed",
"alias": [],
"tag": [
"armi"
],
"testo": "Serve impugnarla con due mani quando attacchi.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.gittata",
"fonte_id": "srd521",
"tipo": "proprieta-arma",
"titolo": "Gittata",
"titolo_en": "Range",
"alias": [],
"tag": [
"armi"
],
"testo": "Due valori: gittata normale e lunga. Oltre la normale attacchi con [[srd521.svantaggio|Svantaggio]]; oltre la lunga non puoi colpire.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.leggera",
"fonte_id": "srd521",
"tipo": "proprieta-arma",
"titolo": "Leggera",
"titolo_en": "Light",
"alias": [],
"tag": [
"armi"
],
"testo": "Permette di [[srd521.combattere-con-due-armi|Combattere con due armi]]: dopo l'azione Attacco con un'arma Leggera, puoi attaccare come azione bonus con un'altra arma Leggera, senza modificatore di caratteristica ai danni (salvo negativo).",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.munizioni",
"fonte_id": "srd521",
"tipo": "proprieta-arma",
"titolo": "Munizioni",
"titolo_en": "Ammunition",
"alias": [],
"tag": [
"armi"
],
"testo": "Serve una munizione per ogni attacco a distanza; estrarla fa parte dell'attacco. Dopo il combattimento puoi recuperare metà delle munizioni spese con un minuto di ricerca.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.pesante",
"fonte_id": "srd521",
"tipo": "proprieta-arma",
"titolo": "Pesante",
"titolo_en": "Heavy",
"alias": [],
"tag": [
"armi"
],
"testo": "Hai [[srd521.svantaggio|Svantaggio]] ai tiri per colpire se la tua Forza (armi da mischia) o la tua Destrezza (armi a distanza) è inferiore a 13.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.portata",
"fonte_id": "srd521",
"tipo": "proprieta-arma",
"titolo": "Portata",
"titolo_en": "Reach",
"alias": [],
"tag": [
"armi"
],
"testo": "Aggiunge 1,5 m alla tua portata quando attacchi con quest'arma e per gli [[srd521.attacco-di-opportunita|attacchi di opportunità]].",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.ricarica",
"fonte_id": "srd521",
"tipo": "proprieta-arma",
"titolo": "Ricarica",
"titolo_en": "Loading",
"alias": [],
"tag": [
"armi"
],
"testo": "Puoi sparare una sola munizione per azione, azione bonus o reazione, indipendentemente dal numero di attacchi.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.versatile",
"fonte_id": "srd521",
"tipo": "proprieta-arma",
"titolo": "Versatile",
"titolo_en": "Versatile",
"alias": [],
"tag": [
"armi"
],
"testo": "Si può usare a una o due mani; il dado di danno tra parentesi è quello a due mani.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.fendere",
"fonte_id": "srd521",
"tipo": "maestria-arma",
"titolo": "Fendere",
"titolo_en": "Cleave",
"alias": [],
"tag": [
"armi",
"maestria"
],
"testo": "Se colpisci una creatura con un attacco in mischia, puoi effettuare un secondo attacco con la stessa arma contro un'altra creatura entro 1,5 m dalla prima e nella tua portata. Ai danni del secondo attacco non aggiungi il modificatore di caratteristica (salvo negativo). Una volta per turno.\n\nPuoi usarla solo se un privilegio (Maestria nelle armi) te lo consente per quell'arma.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.sfiorare",
"fonte_id": "srd521",
"tipo": "maestria-arma",
"titolo": "Sfiorare",
"titolo_en": "Graze",
"alias": [],
"tag": [
"armi",
"maestria"
],
"testo": "Se manchi una creatura con un tiro per colpire, le infliggi comunque danni pari al modificatore di caratteristica usato per l'attacco, dello stesso tipo dell'arma.\n\nPuoi usarla solo se un privilegio (Maestria nelle armi) te lo consente per quell'arma.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.intaccare",
"fonte_id": "srd521",
"tipo": "maestria-arma",
"titolo": "Intaccare",
"titolo_en": "Nick",
"alias": [],
"tag": [
"armi",
"maestria"
],
"testo": "L'attacco extra della proprietà [[srd521.leggera|Leggera]] lo effettui come parte dell'azione Attacco anziché come azione bonus. Una volta per turno.\n\nPuoi usarla solo se un privilegio (Maestria nelle armi) te lo consente per quell'arma.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.spingere",
"fonte_id": "srd521",
"tipo": "maestria-arma",
"titolo": "Spingere",
"titolo_en": "Push",
"alias": [],
"tag": [
"armi",
"maestria"
],
"testo": "Se colpisci, puoi spingere la creatura (Grande o più piccola) fino a 3 m in linea retta lontano da te.\n\nPuoi usarla solo se un privilegio (Maestria nelle armi) te lo consente per quell'arma.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.fiaccare",
"fonte_id": "srd521",
"tipo": "maestria-arma",
"titolo": "Fiaccare",
"titolo_en": "Sap",
"alias": [],
"tag": [
"armi",
"maestria"
],
"testo": "Se colpisci, la creatura ha [[srd521.svantaggio|Svantaggio]] al suo prossimo tiro per colpire prima dell'inizio del tuo prossimo turno.\n\nPuoi usarla solo se un privilegio (Maestria nelle armi) te lo consente per quell'arma.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.rallentare",
"fonte_id": "srd521",
"tipo": "maestria-arma",
"titolo": "Rallentare",
"titolo_en": "Slow",
"alias": [],
"tag": [
"armi",
"maestria"
],
"testo": "Se colpisci e infliggi danni, la velocità della creatura si riduce di 3 m fino all'inizio del tuo prossimo turno. Colpi multipli non sommano la riduzione oltre 3 m.\n\nPuoi usarla solo se un privilegio (Maestria nelle armi) te lo consente per quell'arma.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.rovesciare",
"fonte_id": "srd521",
"tipo": "maestria-arma",
"titolo": "Rovesciare",
"titolo_en": "Topple",
"alias": [],
"tag": [
"armi",
"maestria"
],
"testo": "Se colpisci, la creatura effettua un TS di Costituzione (CD 8 + modificatore usato per l'attacco + bonus di competenza); se fallisce è [[srd521.prono|Prono]].\n\nPuoi usarla solo se un privilegio (Maestria nelle armi) te lo consente per quell'arma.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.tormentare",
"fonte_id": "srd521",
"tipo": "maestria-arma",
"titolo": "Tormentare",
"titolo_en": "Vex",
"alias": [],
"tag": [
"armi",
"maestria"
],
"testo": "Se colpisci e infliggi danni, hai [[srd521.vantaggio|Vantaggio]] al tuo prossimo tiro per colpire contro quella creatura prima della fine del tuo prossimo turno.\n\nPuoi usarla solo se un privilegio (Maestria nelle armi) te lo consente per quell'arma.",
"stato": "tradotta",
"dati": {}
},
{
"id": "srd521.amicizia",
"fonte_id": "srd521",
"tipo": "incantesimo",
"titolo": "Amicizia",
"titolo_en": "Friends",
"alias": [],
"tag": [],
"testo": "Una creatura visibile effettua un TS Saggezza; se fallisce è affascinata per la durata. Riesce automaticamente se non è umanoide, se lo stai combattendo o se l’hai già bersagliato nelle ultime 24 ore. Termina se subisce danni o se attacchi, infliggi danni o imponi un TS.",
"stato": "rivista",
"dati": {
"livello": 0,
"scuola": "Ammaliamento",
"tempo": "Azione",
"gittata": "3 m",
"durata": "1 min",
"componenti": "S, M",
"concentrazione": true,
"rituale": false,
"classi": [
"Bardo",
"Stregone",
"Warlock",
"Mago"
]
}
},
{
"id": "srd521.artificio-druidico",
"fonte_id": "srd521",
"tipo": "incantesimo",
"titolo": "Artificio druidico",
"titolo_en": "Druidcraft",
"alias": [],
"tag": [],
"testo": "Piccoli effetti naturali: previsioni meteorologiche, fioritura, effetti sensoriali o accensione/spegnimento di piccole fiamme.",
"stato": "rivista",
"dati": {
"livello": 0,
"scuola": "Trasmutazione",
"tempo": "Azione",
"gittata": "9 m",
"durata": "Istantanea",
"componenti": "V, S",
"concentrazione": false,
"rituale": false,
"classi": [
"Druido"
]
}
},
{
"id": "srd521.beffa-crudele",
"fonte_id": "srd521",
"tipo": "incantesimo",
"titolo": "Beffa crudele",
"titolo_en": "Vicious Mockery",
"alias": [],
"tag": [],
"testo": "TS Saggezza: 1d6 danni psichici e svantaggio al prossimo tiro per colpire prima della fine del prossimo turno del bersaglio. Danno crescente ai livelli 5, 11 e 17.",
"stato": "rivista",
"dati": {
"livello": 0,
"scuola": "Ammaliamento",
"tempo": "Azione",
"gittata": "18 m",
"durata": "Istantanea",
"componenti": "V",
"concentrazione": false,
"rituale": false,
"classi": [
"Bardo"
]
}
},
{
"id": "srd521.charme-su-persone",
"fonte_id": "srd521",
"tipo": "incantesimo",
"titolo": "Charme su persone",
"titolo_en": "Charm Person",
"alias": [],
"tag": [],
"testo": "TS Saggezza di un umanoide, con vantaggio se è in combattimento con te o i tuoi alleati; se fallisce è affascinato.",
"stato": "rivista",
"dati": {
"livello": 1,
"scuola": "Ammaliamento",
"tempo": "Azione",
"gittata": "9 m",
"durata": "1 ora",
"componenti": "V, S",
"concentrazione": false,
"rituale": false,
"classi": [
"Bardo",
"Druido",
"Stregone",
"Warlock",
"Mago"
]
}
},
{
"id": "srd521.individuazione-del-magico",
"fonte_id": "srd521",
"tipo": "incantesimo",
"titolo": "Individuazione del magico",
"titolo_en": "Detect Magic",
"alias": [],
"tag": [],
"testo": "Percepisci la magia entro 9 m; puoi identificarne la scuola quando applicabile.",
"stato": "rivista",
"dati": {
"livello": 1,
"scuola": "Divinazione",
"tempo": "Azione",
"gittata": "Personale",
"durata": "10 min",
"componenti": "V, S",
"concentrazione": true,
"rituale": true,
"classi": [
"Bardo",
"Chierico",
"Druido",
"Paladino",
"Ranger",
"Stregone",
"Mago"
]
}
},
{
"id": "srd521.luminescenza",
"fonte_id": "srd521",
"tipo": "incantesimo",
"titolo": "Luminescenza",
"titolo_en": "Faerie Fire",
"alias": [],
"tag": [],
"testo": "Cubo di 6 m: oggetti illuminati, creature illuminate se falliscono TS Destrezza; attacchi contro i bersagli illuminati con vantaggio se visibili, invisibilità inefficace.",
"stato": "rivista",
"dati": {
"livello": 1,
"scuola": "Invocazione",
"tempo": "Azione",
"gittata": "18 m",
"durata": "1 min",
"componenti": "V",
"concentrazione": true,
"rituale": false,
"classi": [
"Bardo",
"Druido"
]
}
},
{
"id": "srd521.parola-guaritrice",
"fonte_id": "srd521",
"tipo": "incantesimo",
"titolo": "Parola guaritrice",
"titolo_en": "Healing Word",
"alias": [],
"tag": [],
"testo": "Una creatura visibile recupera 2d4 + modificatore da incantatore PF; +2d4 per livello di slot superiore al primo.",
"stato": "rivista",
"dati": {
"livello": 1,
"scuola": "Abiurazione",
"tempo": "Azione bonus",
"gittata": "18 m",
"durata": "Istantanea",
"componenti": "V",
"concentrazione": false,
"rituale": false,
"classi": [
"Bardo",
"Chierico",
"Druido"
]
}
},
{
"id": "srd521.sussurri-dissonanti",
"fonte_id": "srd521",
"tipo": "incantesimo",
"titolo": "Sussurri dissonanti",
"titolo_en": "Dissonant Whispers",
"alias": [],
"tag": [],
"testo": "TS Saggezza: 3d6 danni psichici e, se fallisce, usa la reazione per allontanarsi; metà danni se riesce. +1d6 per livello di slot superiore.",
"stato": "rivista",
"dati": {
"livello": 1,
"scuola": "Ammaliamento",
"tempo": "Azione",
"gittata": "18 m",
"durata": "Istantanea",
"componenti": "V",
"concentrazione": false,
"rituale": false,
"classi": [
"Bardo"
]
}
},
{
"id": "srd521.aiuto-incantesimo",
"fonte_id": "srd521",
"tipo": "incantesimo",
"titolo": "Aiuto",
"titolo_en": "Aid",
"alias": [],
"tag": [],
"testo": "Fino a tre creature aumentano PF attuali e massimi di 5 per 8 ore; +5 per livello di slot superiore al secondo.",
"stato": "rivista",
"dati": {
"livello": 2,
"scuola": "Abiurazione",
"tempo": "Azione",
"gittata": "9 m",
"durata": "8 ore",
"componenti": "V, S, M",
"concentrazione": false,
"rituale": false,
"classi": [
"Bardo",
"Chierico",
"Druido",
"Paladino",
"Ranger"
]
}
},
{
"id": "srd521.forza-fantasma",
"fonte_id": "srd521",
"tipo": "incantesimo",
"titolo": "Forza fantasma",
"titolo_en": "Phantasmal Force",
"alias": [],
"tag": [],
"testo": "TS Intelligenza: crea un’illusione nella mente del bersaglio; può infliggere 2d8 danni psichici per round. Il bersaglio può esaminare l’illusione.",
"stato": "rivista",
"dati": {
"livello": 2,
"scuola": "Illusione",
"tempo": "Azione",
"gittata": "18 m",
"durata": "1 min",
"componenti": "V, S, M",
"concentrazione": true,
"rituale": false,
"classi": [
"Bardo",
"Stregone",
"Mago"
]
}
},
{
"id": "srd521.immagine-speculare",
"fonte_id": "srd521",
"tipo": "incantesimo",
"titolo": "Immagine speculare",
"titolo_en": "Mirror Image",
"alias": [],
"tag": [],
"testo": "Tre duplicati illusori possono intercettare gli attacchi contro di te.",
"stato": "rivista",
"dati": {
"livello": 2,
"scuola": "Illusione",
"tempo": "Azione",
"gittata": "Personale",
"durata": "1 min",
"componenti": "V, S",
"concentrazione": false,
"rituale": false,
"classi": [
"Bardo",
"Stregone",
"Warlock",
"Mago"
]
}
},
{
"id": "srd521.silenzio",
"fonte_id": "srd521",
"tipo": "incantesimo",
"titolo": "Silenzio",
"titolo_en": "Silence",
"alias": [],
"tag": [],
"testo": "Sfera di raggio 6 m: nessun suono, immunità ai danni da tuono per creature interamente al suo interno; impossibile lanciare incantesimi con componente verbale al suo interno.",
"stato": "rivista",
"dati": {
"livello": 2,
"scuola": "Illusione",
"tempo": "Azione",
"gittata": "36 m",
"durata": "10 min",
"componenti": "V, S",
"concentrazione": true,
"rituale": true,
"classi": [
"Bardo",
"Chierico",
"Ranger"
]
}
},
{
"id": "srd521.ispirazione-bardica",
"fonte_id": "srd521",
"tipo": "privilegio",
"titolo": "Ispirazione bardica",
"titolo_en": "Bardic Inspiration",
"alias": [],
"tag": [
"bardo"
],
"testo": "Azione bonus: conferisci a una creatura che può vederti o sentirti entro 18 m un dado di ispirazione; entro un’ora può aggiungerlo a una prova con d20 fallita.",
"stato": "rivista",
"dati": {
"classe": "Bardo"
}
},
{
"id": "srd521.maestria",
"fonte_id": "srd521",
"tipo": "privilegio",
"titolo": "Maestria",
"titolo_en": "Expertise",
"alias": [],
"tag": [
"bardo"
],
"testo": "Raddoppi il bonus di competenza nelle abilità selezionate.",
"stato": "rivista",
"dati": {
"classe": "Bardo"
}
},
{
"id": "srd521.factotum",
"fonte_id": "srd521",
"tipo": "privilegio",
"titolo": "Factotum",
"titolo_en": "Jack of All Trades",
"alias": [],
"tag": [
"bardo"
],
"testo": "Aggiungi metà del bonus di competenza, arrotondata per difetto, alle prove con abilità in cui non sei competente.",
"stato": "rivista",
"dati": {
"classe": "Bardo"
}
}
]$voci$::jsonb, false);
