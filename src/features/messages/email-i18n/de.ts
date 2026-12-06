import type { EmailTranslation } from "../email-i18n";

export const de: EmailTranslation = {
  licence: "Lizenz {number}",
  verify: {
    subject: "Bestätigen Sie Ihre E-Mail für {agency}",
    heading: "E-Mail bestätigen",
    hello: "Hallo {name}, danke, dass Sie ein Konto bei {agency} erstellt haben.",
    text: "Bestätigen Sie Ihre E-Mail-Adresse, um Immobilien und Suchen zu speichern und Hinweise zu erhalten.",
    button: "Meine E-Mail bestätigen",
    small:
      "Der Link gilt 24 Stunden. Wenn Sie dieses Konto nicht erstellt haben, können Sie diese E-Mail ignorieren.",
  },
  reset: {
    subject: "Passwort zurücksetzen",
    heading: "Passwort zurücksetzen",
    hello: "Hallo {name}, wir haben eine Anfrage zum Zurücksetzen Ihres Passworts erhalten.",
    button: "Neues Passwort wählen",
    small:
      "Der Link gilt 1 Stunde. Wenn Sie das nicht angefordert haben, ignorieren Sie diese E-Mail: Ihr Passwort bleibt unverändert.",
  },
  alerts: {
    homesOne: "1 neue Immobilie",
    homesMany: "{count} neue Immobilien",
    today: "heute",
    thisWeek: "diese Woche",
    stopSearch: "Hinweise für diese Suche beenden",
    stopPriceDrop: "E-Mails zu Preissenkungen beenden",
    stopStatus: "E-Mails zu Statusänderungen beenden",
    stopNewHomes: "E-Mails zu neuen Immobilien beenden",
    manage: "Hinweise verwalten",
    moreOne: "Und 1 weitere Immobilie.",
    moreMany: "Und {count} weitere Immobilien.",
    bed: "{count} Zi.",
    studio: "Studio",
  },
  templates: {
    "lead.auto_reply": {
      subject: "Danke, {{name}}. Wir haben Ihre Nachricht",
      body: "Hallo {{name}},\n\nvielen Dank für Ihre Nachricht an {{agency}}. {{agent}} meldet sich in Kürze bei Ihnen.\n\nMöchten Sie die Immobilie persönlich sehen? Antworten Sie auf diese E-Mail mit einem passenden Tag und einer Uhrzeit.",
      button: "Immobilie noch einmal ansehen",
    },
    "followup.check_in": {
      subject: "Suchen Sie noch, {{name}}?",
      body: "Hallo {{name}},\n\nhier ist {{agent}} von {{agency}}. Suchen Sie noch eine Immobilie? Sagen Sie mir, was Ihnen am wichtigsten ist, und ich sende Ihnen ein paar passende.\n\nSie suchen nicht mehr? Hier können Sie diese Nachrichten beenden: {{unsubscribeUrl}}",
      button: "Immobilien ansehen",
    },
    "followup.homes": {
      subject: "{{name}}, ein paar passende Immobilien",
      body: "Hallo {{name}},\n\ndiese Immobilien passen zu Ihrer Anfrage:\n\n{{homes}}\n\nMöchten Sie eine davon besichtigen? Antworten Sie mit Tag und Uhrzeit.\n\nSie suchen nicht mehr? Hier können Sie diese Nachrichten beenden: {{unsubscribeUrl}}",
      button: "Weitere Immobilien ansehen",
    },
    "followup.last": {
      subject: "Soll ich Ihnen weiter Immobilien senden, {{name}}?",
      body: "Hallo {{name}},\n\nsoll ich Ihnen weiter Immobilien wie diese senden? Antworten Sie einfach mit Ja, und {{agent}} hält Sie auf dem Laufenden, oder ignorieren Sie diese Nachricht, und wir schreiben nicht mehr.\n\nSie können diese Nachrichten auch hier beenden: {{unsubscribeUrl}}",
      button: "Immobilien ansehen",
    },
    "viewing.confirmed": {
      subject: "Ihre Besichtigung ist gebucht: {{when}}",
      body: "Hallo {{name}},\n\nIhre Besichtigung von {{what}} ist für {{when}}{{agencyTime}} gebucht.\n{{how}}\n{{agent}} von {{agency}} erwartet Sie.\n\nBrauchen Sie einen anderen Termin? Hier ändern oder absagen: {{manageUrl}}",
      button: "Zu meinem Kalender hinzufügen",
    },
    "viewing.rescheduled": {
      subject: "Ihre Besichtigung wurde auf {{when}} verschoben",
      body: "Hallo {{name}},\n\nIhre Besichtigung von {{what}} ist jetzt am {{when}}{{agencyTime}}.\n\nHier ändern oder absagen: {{manageUrl}}",
      button: "Zu meinem Kalender hinzufügen",
    },
    "viewing.cancelled": {
      subject: "Ihre Besichtigung am {{when}} ist abgesagt",
      body: "Hallo {{name}},\n\nIhre Besichtigung von {{what}} am {{when}} ist abgesagt. Sie können jederzeit einen neuen Termin buchen.",
      button: "Neuen Termin buchen",
    },
    "viewing.reminder": {
      subject: "Erinnerung: Ihre Besichtigung {{when}}",
      body: "Hallo {{name}},\n\nwir erinnern Sie an Ihre Besichtigung von {{what}} am {{when}}{{agencyTime}}.\n{{how}}\n{{agent}} erwartet Sie.\n\nSie können nicht? Hier ändern oder absagen: {{manageUrl}}",
    },
    "viewing.feedback": {
      subject: "Wie war Ihre Besichtigung von {{what}}?",
      body: "Hallo {{name}},\n\ndanke, dass Sie {{what}} besichtigt haben. Zwei Minuten für Ihre Meinung helfen uns, die richtige Immobilie für Sie zu finden.",
      button: "Besichtigung bewerten",
    },
    "shortlist.sent": {
      subject: "{{homes}} von {{agent}} für Sie ausgewählt",
      body: "Hallo {{name}},\n\n{{message}}\n\nDiese Immobilien passen zu Ihrer Suche. Sagen Sie mir, welche Sie sehen möchten.\n\n{{agent}}, {{agency}}",
      button: "Immobilien ansehen",
    },
    "brochure.link": {
      subject: "Ihr Exposé: {{title}}",
      body: "Hallo {{name}},\n\nhier ist das Exposé zu {{title}}. Die Schaltfläche unten lädt das PDF herunter; der Link gilt 30 Tage.\n\nAntworten Sie auf diese E-Mail, wenn Sie Fragen haben oder die Immobilie persönlich sehen möchten.\n\n{{agency}}",
      button: "Exposé herunterladen",
    },
    "compare.sent": {
      subject: "Ihr Vergleich: {{homes}}",
      body: "Hallo {{name}},\n\nhier ist der Vergleich, den Sie auf unserer Website erstellt haben:\n\n{{list}}\n\nDie Schaltfläche unten öffnet ihn wieder; jeder, mit dem Sie den Link teilen, sieht dieselbe Tabelle.\n\n{{agency}}",
      button: "Vergleich öffnen",
    },
    "alerts.new_match": {
      subject: "{{homes}} für „{{search}}“",
      body: "Hallo {{name}},\n\n{{homes}} sind gerade für Ihre Suche „{{search}}“ auf den Markt gekommen.",
      button: "Alle Treffer ansehen",
    },
    "alerts.digest": {
      subject: "{{homes}} {{period}} für „{{search}}“",
      body: "Hallo {{name}},\n\nhier ist, was {{period}} für Ihre Suche „{{search}}“ auf den Markt gekommen ist.",
      button: "Alle Treffer ansehen",
    },
    "alerts.similar_home": {
      subject: "Neu am Markt, ähnlich wie {{saved}}: {{title}}",
      body: "Hallo {{name}},\n\n{{title}} ist gerade für {{price}} auf den Markt gekommen. Sie ähnelt stark {{saved}}, die Sie gemerkt haben.",
      button: "Immobilie ansehen",
    },
    "alerts.price_drop": {
      subject: "Preis um {{drop}} gesenkt: {{title}}",
      body: "Hallo {{name}},\n\n{{title}} kostet jetzt {{price}}, {{drop}} weniger als vorher.",
      button: "Immobilie ansehen",
    },
    "alerts.status_change": {
      subject: "{{title}} ist jetzt {{status}}",
      body: "Hallo {{name}},\n\neine von Ihnen gemerkte Immobilie, {{title}}, ist jetzt {{status}}. Ähnliche Immobilien finden Sie auf ihrer Seite.",
      button: "Immobilie ansehen",
    },
    "tools.roi_report": {
      subject: "Ihr Bericht zur Mietrendite von {{agency}}",
      body: "Hallo {{name}},\n\nhier ist der Bericht, den Sie mit unserem Mietrendite-Rechner angefordert haben.\n\n{{summary}}\n\nDer Download-Link gilt {{days}} Tage. Möchten Sie darüber sprechen? Antworten Sie auf diese E-Mail, und {{agent}} hilft Ihnen.",
      button: "Bericht herunterladen (PDF)",
    },
    "newsletter.confirm": {
      subject: "Bitte bestätigen Sie Ihr Abonnement bei {{agency}}",
      body: "Hallo,\n\njemand (hoffentlich Sie) möchte Neuigkeiten und neue Immobilien von {{agency}} per E-Mail erhalten. Bitte bestätigen Sie mit der Schaltfläche unten.\n\nWaren Sie es nicht, ignorieren Sie diese E-Mail, und es wird nichts gesendet. Um diese E-Mails dauerhaft zu beenden: {{unsubscribeUrl}}",
      button: "Abonnement bestätigen",
    },
    "account.deleted": {
      subject: "Ihr Konto bei {{agency}} wurde gelöscht",
      body: "Hallo,\n\nwie gewünscht wurde Ihr Konto bei {{agency}} gelöscht, mit Ihren gemerkten Immobilien, Listen und Suchen. Was wir zu früheren Anfragen und Besichtigungen aufbewahren, nennt Ihren Namen nicht mehr.\n\nWenn Sie das nicht veranlasst haben, antworten Sie auf diese E-Mail.",
      button: "Zur Website",
    },
    "account.export_ready": {
      subject: "Ihre Daten von {{agency}}",
      body: "Hallo {{name}},\n\nSie haben eine Kopie Ihrer Daten bei {{agency}} heruntergeladen. Sie können sie jederzeit erneut auf der Datenschutzseite Ihres Kontos herunterladen.\n\nWaren Sie das nicht, ändern Sie Ihr Passwort und antworten Sie auf diese E-Mail.",
      button: "Meine Datenschutzseite öffnen",
    },
  },
};
