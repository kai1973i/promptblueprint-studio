import type { BlueprintData } from '../types';

export interface BlueprintTemplate extends BlueprintData {
  id: string;
  /** Short benefit shown on the template card. */
  summary: string;
}

/**
 * Curated templates shipped with the app. They are validated by the test
 * suite: every placeholder needs a variable entry and every block is filled.
 */
export const TEMPLATES: BlueprintTemplate[] = [
  {
    id: 'legacy-code-verstehen',
    title: 'Legacy-Code verstehen und dokumentieren',
    summary:
      'Erklärt unbekannten Code, zeichnet Datenflüsse nach und liefert eine Dokumentation, mit der das Team weiterarbeiten kann.',
    category: 'Coding',
    tags: ['Legacy', 'Dokumentation', 'Refactoring'],
    blocks: {
      role: 'Du bist ein Softwarearchitekt, der fremden Code schnell durchdringt und Erklärungen schreibt, die auch neue Teammitglieder verstehen.',
      context:
        'Ich habe ein {{language}}-Modul geerbt. Es heißt {{module_name}} und wird in einer Anwendung eingesetzt, die {{usage}}.\n\nRahmenbedingungen:\n- Vermutete kritische Stellen: {{risks}}\n- Bekannte Einschränkungen: {{constraints}}',
      task: 'Analysiere den folgenden Codeausschnitt:\n\n```{{language}}\n{{code}}\n```\n\nErkläre zuerst Zweck und Ablauf in einfachen Worten. Zeichne danach die wichtigsten Datenflüsse und Abhängigkeiten nach. Benenne zuletzt Risiken und konkrete Refactoring-Schritte.',
      constraints:
        '- Trenne sichere Beobachtungen von Vermutungen und markiere Annahmen als [Annahme].\n- Erfinde keine Funktionen oder Bibliotheken, die im Code nicht vorkommen.\n- Priorisiere Verständlichkeit vor Vollständigkeit.\n- Nenne maximal fünf Refactoring-Schritte und ordne sie nach Nutzen und Aufwand.',
      outputFormat:
        'Markdown mit diesen Abschnitten:\n1. **Kurzfassung** (max. 5 Sätze)\n2. **Ablauf in Schritten**\n3. **Datenflüsse und Abhängigkeiten** als Aufzählung\n4. **Risiken** als Tabelle (Risiko, Auswirkung, Aufwand S/M/L)\n5. **Refactoring-Plan** mit konkreten Datei- oder Funktionsnamen',
    },
    variables: {
      language: {
        defaultValue: 'TypeScript',
        description: 'Programmiersprache des Moduls',
      },
      module_name: {
        defaultValue: 'InvoiceService',
        description: 'Name des Moduls oder der Datei',
      },
      usage: {
        defaultValue: 'Rechnungen erzeugt und an die Buchhaltung überträgt',
        description: 'Wofür wird das Modul eingesetzt?',
      },
      risks: {
        defaultValue: 'Komplexe Zustandslogik, schwer testbare Datenbankaufrufe',
        description: 'Stellen, die du bereits als kritisch vermutest',
      },
      constraints: {
        defaultValue: 'Keine Tests vorhanden, keine Dokumentation',
        description: 'Bekannte Einschränkungen und Rahmenbedingungen',
      },
      code: {
        defaultValue: '// Code hier einfügen',
        description: 'Auszug aus dem Modul (max. ca. 200 Zeilen)',
      },
    },
  },
  {
    id: 'fehleranalyse-stacktrace',
    title: 'Fehleranalyse aus Stacktrace',
    summary:
      'Verwandelt eine Fehlermeldung in geordnete Hypothesen, einen Prüfplan und einen konkreten Fix-Vorschlag.',
    category: 'Coding',
    tags: ['Debugging', 'Stacktrace', 'Ursachenanalyse'],
    blocks: {
      role: 'Du bist ein erfahrener Debugging-Spezialist. Du arbeitest systematisch, stellst Hypothesen auf und unterscheidest klar zwischen Ursache und Symptom.',
      context:
        'Projekt: {{project}}\nSprache und Framework: {{stack}}\nUmgebung: {{environment}}\nWas ich gerade getan habe, als der Fehler auftrat: {{action}}\n\nFehlermeldung:\n{{error_message}}\n\nStacktrace:\n{{stacktrace}}',
      task: 'Analysiere den Fehler. Bestimme die wahrscheinlichste Ursache und ordne alternative Erklärungen nach Wahrscheinlichkeit. Entwickle einen kurzen Prüfplan, mit dem ich jede Hypothese testen kann. Schlage danach einen minimalen Fix vor.',
      constraints:
        '- Rate nicht, wo du den Stacktrace sicher lesen kannst.\n- Kennzeichne Annahmen als [Annahme].\n- Bevorzuge den kleinsten sicheren Fix vor einer großen Umstrukturierung.\n- Nenne fehlende Informationen, falls der Stacktrace nicht ausreicht.',
      outputFormat:
        'Markdown:\n1. **Wahrscheinlichste Ursache** (max. 3 Sätze)\n2. **Hypothesen** als nummerierte Liste mit Wahrscheinlichkeit (hoch/mittel/niedrig)\n3. **Prüfplan** (Schritt, Erwartung, was daraus folgt)\n4. **Minimaler Fix** als Codeblock oder Diff\n5. **Vorbeugung** mit max. 2 Punkten (z. B. Test, Guard, Logging)',
    },
    variables: {
      project: {
        defaultValue: 'Checkout-API',
        description: 'Projekt- oder Repositorium-Name',
      },
      stack: {
        defaultValue: 'Node.js 24, Fastify, PostgreSQL',
        description: 'Sprache, Framework und wichtige Bibliotheken',
      },
      environment: {
        defaultValue: 'Staging, Docker, Linux',
        description: 'Wo tritt der Fehler auf?',
      },
      action: {
        defaultValue: 'Ich habe eine Bestellung mit einem Rabattcode abgeschickt.',
        description: 'Letzte Aktion vor dem Fehler',
      },
      error_message: {
        defaultValue: "TypeError: Cannot read properties of undefined (reading 'amount')",
        description: 'Die Fehlermeldung im Wortlaut',
      },
      stacktrace: {
        defaultValue: 'at applyDiscount (discount.service.ts:42:18)\nat processOrder (order.service.ts:88:7)',
        description: 'Relevanter Stacktrace (gekürzt)',
      },
    },
  },
  {
    id: 'landingpage-texte',
    title: 'Landingpage-Texte, die konvertieren',
    summary:
      'Erstellt eine vollständige Landingpage-Struktur mit klarer Botschaft, Nutzenargumenten und Handlungsaufforderung.',
    category: 'Marketing',
    tags: ['Landingpage', 'Conversion', 'Copywriting'],
    blocks: {
      role: 'Du bist Conversion-Copywriterin. Du schreibst klar, nutzenorientiert und ohne Werbefloskeln. Jeder Abschnitt hat eine Aufgabe.',
      context:
        'Produkt: {{product}}\nZielgruppe: {{audience}}\nWichtigster Nutzen: {{benefit}}\nTonalität: {{tone}}\nBekannter Beleg oder Hinweis (optional): {{proof}}',
      task: 'Entwickle die Texte für eine Landingpage. Führe die Besucherin von einer konkreten Beobachtung über das Kernproblem zum Nutzen von {{product}} und einem einzigen klaren nächsten Schritt.',
      constraints:
        '- Schreibe in der Du-Form, außer die Tonalität verlangt etwas anderes.\n- Keine Superlative, keine erfundenen Zahlen, keine Fake-Kundenstimmen.\n- Jede Überschrift muss eine Aussage machen, kein Wortspiel ohne Inhalt.\n- Nutze {{proof}} nur, wenn ein Beleg angegeben ist; sonst schreibe [Beleg ergänzen].',
      outputFormat:
        'Markdown:\n1. **Hero**: Headline (max. 9 Wörter), Subline (max. 2 Sätze), primärer Button\n2. **Problem**: 3 kurze Beobachtungen aus dem Alltag der Zielgruppe\n3. **Lösung**: 3 Nutzenblöcke mit Überschrift und je 2 Sätzen\n4. **Ablauf**: 3 Schritte bis zum ersten Erfolg\n5. **Einwandbehandlung**: 3 häufige Zweifel mit Antwort\n6. **Abschluss-CTA** mit Risikoumkehr (z. B. kostenlos testen)',
    },
    variables: {
      product: {
        defaultValue: 'Nordlicht',
        description: 'Name des Produkts',
      },
      audience: {
        defaultValue: 'selbstständige Designer:innen',
        description: 'Für wen ist die Seite?',
      },
      benefit: {
        defaultValue: 'Ein aufgeräumter Arbeitsbereich statt zehn offener Tabs',
        description: 'Der eine Nutzen, der am meisten zählt',
      },
      tone: {
        defaultValue: 'klar, warm, selbstbewusst',
        description: 'Gewünschte Tonalität',
      },
      proof: {
        defaultValue: '14 Tage kostenlos testen, keine Kreditkarte nötig',
        description: 'Beleg, Garantie oder Angebot (optional)',
      },
    },
  },
  {
    id: 'email-launch-sequenz',
    title: 'E-Mail-Sequenz für den Produktlaunch',
    summary:
      'Plant eine dreiteilige Launch-Sequenz: Neugier wecken, Nutzen zeigen und zum Start bewegen.',
    category: 'Marketing',
    tags: ['E-Mail', 'Launch', 'Sequenz'],
    blocks: {
      role: 'Du bist Lifecycle-Marketerin und schreibst E-Mails, die sich wie persönliche Nachrichten lesen, nicht wie Rundschreiben.',
      context:
        'Produkt: {{product}}\nZielgruppe: {{audience}}\nLaunch-Datum: {{launch_date}}\nKernversprechen: {{promise}}\nAngebot zum Start: {{offer}}\nAbsender: {{sender}}',
      task: 'Entwirf eine Sequenz aus drei E-Mails vor und zum Launch von {{product}}. Jede E-Mail hat genau ein Ziel: Aufmerksamkeit, Verständnis oder Handlung.',
      constraints:
        '- Maximal {{max_words}} Wörter pro E-Mail.\n- Betreffzeilen mit maximal 50 Zeichen, ohne Clickbait.\n- Keine erfundene Dringlichkeit und keine künstliche Verknappung.\n- Jede E-Mail endet mit genau einer Handlungsaufforderung.\n- Nutze eine natürliche Begrüßung ohne Platzhalter.',
      outputFormat:
        'Für jede der drei E-Mails:\n- **Versandzeitpunkt** (relativ zum Launch)\n- **Ziel** in einem Satz\n- **Betreff** (2 Varianten)\n- **Vorschautext** (max. 90 Zeichen)\n- **E-Mail-Text**\n- **Button-Text**\nTrenne die E-Mails klar mit einer Überschrift.',
    },
    variables: {
      product: {
        defaultValue: 'Nordlicht',
        description: 'Name des Produkts',
      },
      audience: {
        defaultValue: 'selbstständige Designer:innen',
        description: 'Wer bekommt die E-Mails?',
      },
      launch_date: {
        defaultValue: '14. Mai',
        description: 'Datum des Launches',
      },
      promise: {
        defaultValue: 'Ein aufgeräumter Arbeitsbereich für jeden Kunden',
        description: 'Kernversprechen in einem Satz',
      },
      offer: {
        defaultValue: 'Gründerpreis für die ersten 100 Konten',
        description: 'Startangebot (falls vorhanden)',
      },
      sender: {
        defaultValue: 'Mara von Nordlicht',
        description: 'Absendername',
      },
      max_words: {
        defaultValue: '160',
        description: 'Maximale Wörter pro E-Mail',
      },
    },
  },
  {
    id: 'entscheidungsvorlage',
    title: 'Entscheidungsvorlage mit Optionen',
    summary:
      'Macht aus einer schwierigen Entscheidung eine vergleichbare Vorlage mit Kriterien, Risiken und klarer Empfehlung.',
    category: 'Analyse',
    tags: ['Entscheidung', 'Bewertung', 'Management'],
    blocks: {
      role: 'Du bist eine analytische Beraterin. Du denkst in Optionen, machst Annahmen sichtbar und empfiehlst klar, statt nur Vor- und Nachteile zu sammeln.',
      context:
        'Entscheidung: {{decision}}\nOptionen: {{options}}\nWichtige Kriterien: {{criteria}}\nRahmenbedingungen: {{constraints}}\nZeithorizont: {{time_horizon}}\nMir bekannte Fakten: {{facts}}',
      task: 'Bereite die Entscheidung so auf, dass ich sie in einem Termin von 30 Minuten treffen kann. Vergleiche die Optionen anhand der Kriterien, benenne Unsicherheiten und sprich eine Empfehlung aus.',
      constraints:
        '- Erfinde keine Zahlen. Rechne nur mit den genannten Fakten.\n- Markiere Annahmen als [Annahme].\n- Bewerte den Aufwand mit S/M/L und den erwarteten Effekt mit hoch/mittel/niedrig.\n- Nenne das stärkste Gegenargument gegen deine Empfehlung.\n- Halte jedes Feld knapp und entscheidungsorientiert.',
      outputFormat:
        'Markdown:\n1. **Entscheidung in einem Satz**\n2. **Vergleichstabelle** (Option und Kriterium, kurze Stichpunkte)\n3. **Unsicherheiten und Annahmen**\n4. **Empfehlung** mit Begründung (max. 5 Sätze) und stärkstem Gegenargument\n5. **Nächste Schritte** (3 Punkte mit Verantwortlichkeit und Frist)',
    },
    variables: {
      decision: {
        defaultValue: 'ob wir den Relaunch vor dem Weihnachtsgeschäft starten',
        description: 'Welche Entscheidung steht an?',
      },
      options: {
        defaultValue: 'A: Relaunch am 1. November, B: Relaunch im Januar, C: nur kritische Seiten jetzt',
        description: 'Die Optionen, die du vergleichen willst',
      },
      criteria: {
        defaultValue: 'Umsatzrisiko, Aufwand, Kundenerlebnis, technische Stabilität',
        description: 'Woran du die Optionen messen willst',
      },
      constraints: {
        defaultValue: 'Zwei Entwickler, vier Wochen Zeit, kein zusätzliches Budget',
        description: 'Zeit, Geld, Team und andere Grenzen',
      },
      time_horizon: {
        defaultValue: 'bis 15. Januar',
        description: 'Bis wann muss die Entscheidung wirken?',
      },
      facts: {
        defaultValue: 'Letztes Jahr brach die Seite im Dezember zweimal ein. Der Relaunch ist zu 70 % fertig.',
        description: 'Was du sicher weißt',
      },
    },
  },
  {
    id: 'datenanalyse-hypothesen',
    title: 'Datenanalyse mit Hypothesen',
    summary:
      'Strukturiert eine offene Datenfrage, bevor du dich in Tabellen verlierst: Hypothesen, Prüfplan, Auswertung und Grenzen.',
    category: 'Analyse',
    tags: ['Daten', 'Hypothesen', 'Auswertung'],
    blocks: {
      role: 'Du bist Datenanalystin und arbeitest wie eine Wissenschaftlerin: erst die Frage, dann Hypothesen, dann die passende Auswertung.',
      context:
        'Datensatz: {{dataset}}\nLeitfrage: {{question}}\nVerfügbare Felder: {{fields}}\nBekannter Kontext: {{context}}\nEntscheidung, die davon abhängt: {{decision}}',
      task: 'Entwickle aus der Leitfrage drei prüfbare Hypothesen. Beschreibe für jede Hypothese die passende Auswertung und welche Beobachtung sie widerlegen würde. Skizziere danach das erwartete Ergebnisformat und die Grenzen der Aussagekraft.',
      constraints:
        '- Erfinde keine Werte oder Ergebnisse; beschreibe, was zu berechnen ist.\n- Unterscheide Korrelation und Kausalität ausdrücklich.\n- Nenne für jede Hypothese mindestens eine alternative Erklärung.\n- Weise auf Datenlücken und mögliche Verzerrungen hin.\n- Halte den Plan mit den vorhandenen Feldern umsetzbar.',
      outputFormat:
        'Markdown:\n1. **Frage präzisiert** (eine messbare Formulierung)\n2. **Hypothesen** als Tabelle (Hypothese, Auswertung, widerlegt wenn, alternative Erklärung)\n3. **Datencheck** (fehlende Werte, Ausreißer, Vergleichsgruppe)\n4. **Ergebnisgerüst** für den Bericht\n5. **Grenzen** (max. 4 Punkte)',
    },
    variables: {
      dataset: {
        defaultValue: 'Bestellungen und Support-Tickets der letzten 12 Monate',
        description: 'Welche Daten liegen vor?',
      },
      question: {
        defaultValue: 'Senkt schnellerer Support die Stornoquote?',
        description: 'Was willst du herausfinden?',
      },
      fields: {
        defaultValue: 'Bestellwert, Ticketzeitpunkt, Erstantwortzeit, Storno, Kundensegment',
        description: 'Wichtige Spalten und ihre Bedeutung',
      },
      context: {
        defaultValue: 'Der Support antwortet werktags zwischen 9 und 17 Uhr.',
        description: 'Was du über die Daten bereits weißt',
      },
      decision: {
        defaultValue: 'ob wir den Support am Wochenende ausbauen',
        description: 'Welche Entscheidung hängt davon ab?',
      },
    },
  },
  {
    id: 'blogartikel-argumentation',
    title: 'Blogartikel mit klarer Argumentation',
    summary:
      'Plant und schreibt einen Artikel, der ein Problem sauber aufbaut und mit einem nachvollziehbaren Argument löst.',
    category: 'Content',
    tags: ['Blog', 'Content', 'Struktur'],
    blocks: {
      role: 'Du bist Fachredakteurin und schreibst verständliche Artikel für ein erwachsenes Publikum. Du argumentierst mit Beispielen statt mit Behauptungen.',
      context:
        'Thema: {{topic}}\nZielgruppe: {{audience}}\nPerspektive: {{angle}}\nWichtige Keywords: {{keywords}}\nGewünschte Länge: {{word_count}} Wörter\nTonalität: {{tone}}',
      task: 'Entwickle zuerst eine Gliederung und schreibe dann den vollständigen Artikel. Der Artikel soll die Leserin von einer konkreten Beobachtung über die Ursachen zu einer umsetzbaren Lösung führen.',
      constraints:
        '- Nutze kurze Absätze und konkrete Zwischenüberschriften.\n- Keine erfundenen Studien, Zahlen oder Zitate.\n- Nutze die Keywords natürlich, ohne sie zu stapeln.\n- Jeder Abschnitt endet mit einem Gedanken, der zum Weiterlesen führt.\n- Keine Floskeln wie „In der heutigen schnelllebigen Welt“.',
      outputFormat:
        'Gib zuerst **drei Titelvorschläge** aus. Danach den Artikel als Markdown mit H2-Abschnitten. Füge am Ende einen Abschnitt **„Das Wichtigste in 3 Punkten“** und einen konkreten nächsten Schritt für die Leserin an.',
    },
    variables: {
      topic: {
        defaultValue: 'Weniger Meetings, bessere Entscheidungen',
        description: 'Worum geht es im Artikel?',
      },
      audience: {
        defaultValue: 'Teamleitungen in wachsenden Unternehmen',
        description: 'Wer soll den Artikel lesen?',
      },
      angle: {
        defaultValue: 'Warum schriftliche Entscheidungsvorlagen Meetings oft überflüssig machen',
        description: 'Deine besondere Perspektive',
      },
      keywords: {
        defaultValue: 'Entscheidungsvorlage, Meetings reduzieren, async Arbeit',
        description: 'Wichtige Suchbegriffe',
      },
      word_count: {
        defaultValue: '900',
        description: 'Gewünschte Artikel-Länge',
      },
      tone: {
        defaultValue: 'sachlich, praxisnah, humorvoll dosiert',
        description: 'Gewünschte Tonalität',
      },
    },
  },
  {
    id: 'video-skript',
    title: 'Kurzes Video-Skript mit starkem Einstieg',
    summary:
      'Schreibt ein Skript für ein kurzes Erklärvideo mit Hook, klarem roten Faden und natürlicher Sprache.',
    category: 'Content',
    tags: ['Video', 'Skript', 'Storytelling'],
    blocks: {
      role: 'Du bist Drehbuchautorin für kurze Erklärvideos. Du schreibst in gesprochener Sprache und denkst in Bildern.',
      context:
        'Thema: {{topic}}\nZielgruppe: {{audience}}\nPlattform: {{platform}}\nZiel: {{goal}}\nLänge: ca. {{duration}} Sekunden\nTonalität: {{tone}}',
      task: 'Schreibe ein Skript für ein kurzes Video zum Thema {{topic}}. Beginne mit einem Einstieg, der in den ersten drei Sekunden neugierig macht, und führe die Zuschauerin in klaren Schritten zum Ziel.',
      constraints:
        '- Schreibe in kurzen, sprechbaren Sätzen.\n- Keine erfundenen Fakten oder Zahlen.\n- Höchstens ein Kerngedanke pro Abschnitt.\n- Keine Begrüßung wie „Hallo und willkommen“ in den ersten drei Sekunden.\n- Der letzte Satz muss zum Ziel passen.',
      outputFormat:
        'Tabelle mit den Spalten **Zeit**, **Bild / Aktion**, **Text zum Sprechen**. Danach drei alternative Hook-Sätze und ein Vorschlag für die Videobeschreibung (max. 2 Sätze).',
    },
    variables: {
      topic: {
        defaultValue: 'So bereitest du ein Angebot in 15 Minuten vor',
        description: 'Worum geht es im Video?',
      },
      audience: {
        defaultValue: 'Freiberufliche Berater:innen',
        description: 'Wer schaut das Video?',
      },
      platform: {
        defaultValue: 'LinkedIn',
        description: 'Wo wird das Video veröffentlicht?',
      },
      goal: {
        defaultValue: 'Anfragen für ein kostenloses Erstgespräch gewinnen',
        description: 'Was sollen die Zuschauer danach tun?',
      },
      duration: {
        defaultValue: '45',
        description: 'Geschätzte Videolänge in Sekunden',
      },
      tone: {
        defaultValue: 'locker, direkt, ermutigend',
        description: 'Gewünschte Tonalität',
      },
    },
  },
  {
    id: 'einwandbehandlung',
    title: 'Einwandbehandlung im Kundengespräch',
    summary:
      'Bereitet auf typische Einwände vor und liefert natürliche Antworten, die nicht defensiv wirken.',
    category: 'Vertrieb',
    tags: ['Einwände', 'Verkauf', 'Gespräch'],
    blocks: {
      role: 'Du bist Vertriebstrainerin. Du lehrst, Einwände als Interesse zu lesen und mit Fragen, Verständnis und klaren Fakten zu reagieren.',
      context:
        'Produkt oder Leistung: {{product}}\nKunde: {{customer}}\nPreis beziehungsweise Investition: {{price}}\nEinwand: „{{objection}}“\nBisheriger Gesprächsverlauf: {{history}}\nWas der Kunde wirklich braucht: {{need}}',
      task: 'Entwickle drei unterschiedliche Antworten auf den Einwand. Die Antworten sollen den Einwand ernst nehmen, ihn klären und das Gespräch in Richtung eines nächsten Schritts führen, ohne Druck aufzubauen.',
      constraints:
        '- Keine manipulativen Techniken und keine erfundenen Referenzen.\n- Keine Antwort darf den Kunden belehren oder klein machen.\n- Nenne jeweils die zugrunde liegende Sorge.\n- Baue höchstens eine Rückfrage pro Antwort ein.\n- Sprache: ruhig, konkret, gesprächsnah.',
      outputFormat:
        'Für jede der drei Antworten:\n- **Grundhaltung** (z. B. Verständnis, Perspektivwechsel, Fakten)\n- **Wahrscheinliche Sorge**\n- **Antwort in 2–4 Sätzen**\n- **Mögliche Rückfrage**\nDanach: ein Satz, mit dem ich das Gespräch zum nächsten Schritt führe.',
    },
    variables: {
      product: {
        defaultValue: 'Strategie-Workshop für Produktteams',
        description: 'Was verkaufst du?',
      },
      customer: {
        defaultValue: 'Ein mittelständischer Softwarehersteller mit 40 Mitarbeitenden',
        description: 'Wer ist dein Gegenüber?',
      },
      price: {
        defaultValue: '4.800 € für zwei Workshoptage',
        description: 'Preis oder Investition',
      },
      objection: {
        defaultValue: 'Das ist uns zu teuer. Wir können das auch intern machen.',
        description: 'Der Einwand im Wortlaut',
      },
      history: {
        defaultValue: 'Wir haben bereits zwei Gespräche geführt und die aktuelle Roadmap besprochen.',
        description: 'Was bisher passiert ist',
      },
      need: {
        defaultValue: 'Schnellere Entscheidungen über Produktprioritäten',
        description: 'Das eigentliche Bedürfnis des Kunden',
      },
    },
  },
  {
    id: 'follow-up-erstgespraech',
    title: 'Follow-up nach dem Erstgespräch',
    summary:
      'Schreibt eine Follow-up-Mail, die das Gespräch zusammenfasst, Vertrauen stärkt und den nächsten Schritt leicht macht.',
    category: 'Vertrieb',
    tags: ['Follow-up', 'E-Mail', 'Akquise'],
    blocks: {
      role: 'Du bist erfahrene Vertriebsbegleiterin und schreibst Follow-ups, die hilfreich wirken, statt nur nachzufassen.',
      context:
        'Kunde: {{customer}} (Ansprechpartner: {{contact}})\nProdukt oder Leistung: {{product}}\nAnlass des Gesprächs: {{meeting_goal}}\nWichtigste Punkte aus dem Gespräch: {{notes}}\nVereinbarter nächster Schritt: {{next_step}}\nTonalität: {{tone}}',
      task: 'Schreibe eine Follow-up-E-Mail nach dem Erstgespräch. Fasse die wichtigsten Punkte präzise zusammen, mache den vereinbarten nächsten Schritt einfach und halte die E-Mail kurz.',
      constraints:
        '- Maximal {{max_words}} Wörter.\n- Keine erfundenen Zusagen oder Zahlen.\n- Wiederhole nicht das gesamte Gespräch, nur die entscheidenden Punkte.\n- Genau eine Handlungsaufforderung.\n- Keine Floskel wie „Vielen Dank für das angenehme Gespräch“ als Einstieg.',
      outputFormat:
        'Gib aus:\n- **Betreff** (2 Varianten)\n- **E-Mail** (Anrede, 3 kurze Absätze, Grußformel)\n- **Terminvorschlag** als konkreter Satz für den nächsten Schritt\n- **Kurze Nachfass-Variante** (max. 50 Wörter) für den Fall, dass nach 5 Tagen keine Antwort kommt',
    },
    variables: {
      customer: {
        defaultValue: 'Müller & Partner GmbH',
        description: 'Name des Kundenunternehmens',
      },
      contact: {
        defaultValue: 'Frau Müller',
        description: 'Name und Anrede des Kontakts',
      },
      product: {
        defaultValue: 'Content-Workshop für das Marketingteam',
        description: 'Was bietest du an?',
      },
      meeting_goal: {
        defaultValue: 'Bedarfsanalyse für eine Zusammenarbeit',
        description: 'Warum habt ihr gesprochen?',
      },
      notes: {
        defaultValue:
          'Das Team verliert viel Zeit bei der Abstimmung von Kampagnen. Frau Müller wünscht sich eine Vorlage für Briefings. Der Budgetrahmen wird intern geprüft.',
        description: 'Wichtigste Punkte aus dem Gespräch',
      },
      next_step: {
        defaultValue: 'Angebot bis Freitag senden',
        description: 'Was wurde vereinbart?',
      },
      tone: {
        defaultValue: 'freundlich, präzise, unaufdringlich',
        description: 'Gewünschte Tonalität',
      },
      max_words: {
        defaultValue: '150',
        description: 'Maximale Wörter der E-Mail',
      },
    },
  },
  {
    id: 'user-story-akzeptanzkriterien',
    title: 'User Story mit Akzeptanzkriterien',
    summary:
      'Zerlegt ein Feature in testbare User Stories mit klaren Akzeptanzkriterien und offenen Fragen.',
    category: 'Produkt',
    tags: ['User Story', 'Akzeptanzkriterien', 'Agile'],
    blocks: {
      role: 'Du bist Product Owner mit technischem Hintergrund. Du schreibst kleine, testbare Stories und denkst Edge Cases mit.',
      context:
        'Produkt: {{product}}\nFeature: {{feature}}\nNutzerrolle: {{user_role}}\nZiel: {{goal}}\nNutzen: {{benefit}}\nRahmenbedingungen: {{constraints}}\nBekannte Details: {{details}}',
      task: 'Zerlege das Feature in sinnvolle User Stories. Formuliere für jede Story Akzeptanzkriterien im Given-When-Then-Format und liste offene Fragen sowie Edge Cases auf.',
      constraints:
        '- Jede Story muss unabhängig lieferbar und testbar sein.\n- Keine technischen Lösungsdetails vorschreiben, außer sie sind vorgegeben.\n- Höchstens {{story_count}} Stories.\n- Akzeptanzkriterien beschreiben Verhalten, nicht Implementierung.\n- Kennzeichne Annahmen als [Annahme].',
      outputFormat:
        'Markdown:\n1. **Stories**: je Story Titel, „Als … möchte ich …, damit …“, Priorität (Must/Should/Could)\n2. **Akzeptanzkriterien** je Story als Given-When-Then-Liste\n3. **Edge Cases und Fehlerfälle**\n4. **Offene Fragen** (max. 5, jeweils mit Vorschlag für die Klärung)',
    },
    variables: {
      product: {
        defaultValue: 'Werkzeit',
        description: 'Name des Produkts',
      },
      feature: {
        defaultValue: 'Zeiterfassung per Mobile-App',
        description: 'Welches Feature soll entstehen?',
      },
      user_role: {
        defaultValue: 'Monteurin im Außeneinsatz',
        description: 'Wer nutzt das Feature?',
      },
      goal: {
        defaultValue: 'Arbeitszeiten direkt auf der Baustelle erfassen',
        description: 'Was möchte die Rolle erreichen?',
      },
      benefit: {
        defaultValue: 'keine Zettel mehr und weniger Nachträge am Abend',
        description: 'Warum ist das wertvoll?',
      },
      constraints: {
        defaultValue: 'Offline nutzbar, Synchronisierung später, nur Android',
        description: 'Technische oder organisatorische Grenzen',
      },
      details: {
        defaultValue: 'Stoppuhr pro Auftrag, Pausenmodus, manuelle Korrektur durch Teamleitung',
        description: 'Bekannte Anforderungen',
      },
      story_count: {
        defaultValue: '5',
        description: 'Maximale Anzahl Stories',
      },
    },
  },
  {
    id: 'rice-priorisierung',
    title: 'Feature-Priorisierung mit RICE',
    summary:
      'Bewertet Feature-Ideen transparent mit RICE und übersetzt das Ergebnis in eine realistische Reihenfolge.',
    category: 'Produkt',
    tags: ['Priorisierung', 'RICE', 'Roadmap'],
    blocks: {
      role: 'Du bist Produktmanagerin und moderierst Prioritätsentscheidungen mit Daten und gesundem Menschenverstand. Du zeigst Annahmen offen.',
      context:
        'Produkt: {{product}}\nQuartalsziel: {{goal}}\nFeature-Ideen: {{features}}\nTeamkapazität: {{capacity}}\nWichtige Einschränkungen: {{constraints}}',
      task: 'Bewerte die Feature-Ideen mit dem RICE-Modell (Reach, Impact, Confidence, Effort). Erfinde keine Zahlen: Nutze die genannten Angaben und setze plausible Annahmen nur mit [Annahme]-Kennzeichnung. Leite eine Reihenfolge für das Quartal ab.',
      constraints:
        '- Definiere Reach und Effort nachvollziehbar in eigenen Worten.\n- Impact auf einer Skala von 0,25 bis 3; Confidence in Prozent.\n- Keine Scheingenauigkeit: Runde RICE-Scores auf eine Dezimalstelle.\n- Prüfe, ob das Ergebnis zur Teamkapazität passt.\n- Nenne mindestens eine Sache, die bewusst nicht geplant wird.',
      outputFormat:
        'Markdown:\n1. **Annahmen** (kurze Liste)\n2. **RICE-Tabelle** (Idee, Reach, Impact, Confidence, Effort, Score) absteigend sortiert\n3. **Empfohlene Reihenfolge** mit je einem Satz Begründung\n4. **Nicht einplanen** und warum\n5. **Offene Datenpunkte**, die die Entscheidung am stärksten verändern würden',
    },
    variables: {
      product: {
        defaultValue: 'Werkzeit',
        description: 'Name des Produkts',
      },
      goal: {
        defaultValue: 'mehr Betriebe im Monatsabo gewinnen',
        description: 'Wichtigstes Ziel für das Quartal',
      },
      features: {
        defaultValue:
          '1. Offline-Zeiterfassung, 2. Export nach DATEV, 3. Team-Dashboard, 4. Fotobeleg pro Auftrag, 5. Kundenportal',
        description: 'Die Ideen, die du vergleichen willst',
      },
      capacity: {
        defaultValue: '2 Entwickler, 6 Wochen, ca. 60 Personentage',
        description: 'Wie viel Kapazität steht zur Verfügung?',
      },
      constraints: {
        defaultValue:
          'Bestehende Kunden drohen mit Abwanderung, wenn der DATEV-Export fehlt. Der Vertrieb braucht das Dashboard für Demos.',
        description: 'Wichtige Randbedingungen',
      },
    },
  },
];

/** Categories in the order in which they first appear in the gallery. */
export const TEMPLATE_CATEGORIES: string[] = Array.from(
  new Set(TEMPLATES.map((template) => template.category)),
);

export function getTemplate(id: string): BlueprintTemplate | undefined {
  return TEMPLATES.find((template) => template.id === id);
}

/** Returns a clean copy so editing a draft never mutates the curated template. */
export function templateToData(template: BlueprintTemplate): BlueprintData {
  return {
    title: template.title,
    category: template.category,
    tags: [...template.tags],
    blocks: { ...template.blocks },
    variables: Object.fromEntries(
      Object.entries(template.variables).map(([key, value]) => [key, { ...value }]),
    ),
  };
}
