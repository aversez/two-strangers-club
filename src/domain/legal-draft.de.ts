import type { LegalSlug } from "./legal";

/**
 * REVIEW DRAFT — not approved for production. The German launch text below is
 * conditional on confirmation of the legal entity, actual processing and sales.
 * Missing details must never be replaced with invented data.
 */
export const LEGAL_DRAFT_VERSION = "2026-12-13-review-3";
export const LEGAL_DRAFT_READY = false;
export const operator = {
  intendedName: "AVERSEZ UG (haftungsbeschränkt)",
  registeredNameConfirmed: false,
  address: "[Geschäftsanschrift vor Freigabe bestätigen: Unternehmenswebsite Otto-Hahn-Straße 50, Registerdaten Frankfurter Straße 44, jeweils 63303 Dreieich]",
  representative: "Petru-Andrei Drugă",
  registry: "Amtsgericht Offenbach am Main, HRB 51726",
  email: "info@aversez.de",
  telephone: "Telefon: +49 322 122 439 98",
  vat: "[USt-IdNr. / W-IdNr., soweit vorhanden, bestätigen]",
  privacyContact: "info@aversez.de (ggf. Datenschutzbeauftragte/n gesondert bestätigen)",
  safetyContact: "info@aversez.de (dedizierten Meldeprozess und Kinderschutzkontakt vor Freigabe bestätigen)",
  authority: "Der Hessische Beauftragte für Datenschutz und Informationsfreiheit, Postfach 3163, 65021 Wiesbaden; https://datenschutz.hessen.de/",
} as const;

export type LegalSection = { heading: string; paragraphs: string[] };
export const legalDraft: Record<LegalSlug, LegalSection[]> = {
  impressum: [
    { heading: "Anbieterkennzeichnung nach § 5 DDG", paragraphs: [
      operator.intendedName,
      operator.address, "Vertreten durch: " + operator.representative,
      "Handelsregister: " + operator.registry,
      "E-Mail: " + operator.email, operator.telephone, operator.vat,
    ]},
    { heading: "Kontakt und Streitbeilegung", paragraphs: [
      "Kontakt für Nutzer und Behörden nach Art. 11 und 12 DSA: " + operator.safetyContact + ". Deutsch und Englisch als vorgesehene Kontaktsprachen.",
      "[Teilnahmebereitschaft oder Verpflichtung zur Verbraucherschlichtung nach §§ 36, 37 VSBG bestätigen; ggf. zuständige Schlichtungsstelle mit Anschrift und Website nennen. Verantwortliche Person nach § 18 Abs. 2 MStV nur bei entsprechendem Angebot ergänzen.]",
    ]},
  ],
  privacy: [
    { heading: "1. Verantwortlicher und Geltungsbereich", paragraphs: [
      "Diese Information betrifft Website, mobile Anwendungen und die dazugehörigen Dienste. Verantwortlicher: " + operator.intendedName + ", " + operator.address + ". Kontakt: " + operator.privacyContact + ".",
      "Die folgenden Angaben müssen mit dem tatsächlichen Verzeichnis der Verarbeitungstätigkeiten, den eingesetzten Dienstleistern und den Speicherfristen abgeglichen werden.",
    ]},
    { heading: "2. Konto, Mitgliedschaft und Identitätsprüfung", paragraphs: [
      "Für Registrierung und Vertragserfüllung verarbeiten wir erforderliche Kontaktdaten, Altersangaben, Konto- und Mitgliedschaftsinformationen (Art. 6 Abs. 1 lit. b DSGVO). Zur Sicherheit, Missbrauchsabwehr und Durchsetzung der Regeln können erforderliche Daten auf Grundlage berechtigter Interessen verarbeitet werden (lit. f, nach Interessenabwägung). Gesetzliche Pflichten stützen sich auf lit. c.",
      "Bei der vorgesehenen Volljährigkeitsprüfung sollen möglichst nur das Prüfergebnis und erforderliche Referenzdaten gespeichert werden. Art, Umfang, Anbieter, Rechtsgrundlage und Löschfrist einer etwaigen Dokumenten- oder Videoverarbeitung müssen vor Einsatz konkret benannt werden. Biometrische Identifizierung ist nicht mit einer bloßen Fotoaufnahme gleichzusetzen.",
    ]},
    { heading: "3. Profil, Kontakte und besondere Kategorien", paragraphs: [
      "Profilinformationen, Interessen, Fotos, Beziehungen und Sichtbarkeitseinstellungen dienen der Vernetzung. Sichtbarkeit richtet sich nach den gewählten Freigaben und Zugriffsrechten. Optionale Daten, aus denen Sexualleben oder sexuelle Orientierung hervorgehen, dürfen nur nach gesonderter ausdrücklicher, freiwilliger Einwilligung gemäß Art. 9 Abs. 2 lit. a in Verbindung mit Art. 6 Abs. 1 lit. a DSGVO verarbeitet werden. Ohne Einwilligung bleiben diese optionalen Funktionen aus; eine Ablehnung darf die allgemeinen Kontofunktionen nicht sperren.",
      "Eine Einwilligung kann mit Wirkung für die Zukunft widerrufen werden. Die Rücknahme der Freigabe und Löschung bzw. Sperrung der betreffenden Daten sind technisch sicherzustellen.",
    ]},
    { heading: "4. Nachrichten, Spiele und Medien", paragraphs: [
      "Nachrichten, Antworten, Bilder, Audio und gegebenenfalls Videos werden zur Bereitstellung der gewählten Kommunikation verarbeitet (Art. 6 Abs. 1 lit. b). Freigaben für Aufnahmen und Veröffentlichungen sind zweckbezogen und müssen von betroffenen Personen gesondert erteilt werden. Berechtigte Moderations- oder Sicherheitszugriffe sind auf das erforderliche Maß zu begrenzen. Eine Ende-zu-Ende-Verschlüsselung wird nicht zugesichert.",
      "Chat-Spiele sind für berechtigte Gesprächsteilnehmer vorgesehen; Antworten werden nach dem jeweiligen Spielablauf angezeigt. Die Löschung von Spielsitzungen und Antworten ist auch in Sicherungen und bei Kontolöschung nach Maßgabe der gesetzlichen Pflichten zu regeln.",
    ]},
    { heading: "5. Empfehlungen und Standort", paragraphs: [
      "Empfehlungen können auf freiwilligen Angaben zu Interessen, Aktivitäten und Einstellungen beruhen. [Vor Freigabe: verwendete Daten, Modellanbieter, Logik, Empfänger, Speicherfristen und Ausschluss sensibler Merkmale verifizieren.] Die Kontaktvorschläge können auch der Partnersuche dienen; eine Kontaktaufnahme erfolgt freiwillig. Die Empfehlungen dürfen keine rechtlich oder ähnlich erheblichen Entscheidungen ohne erforderliche Schutzmaßnahmen treffen (Art. 22 DSGVO).",
      "Standortfunktionen sind optional und sollen mit einer gesonderten Freigabe, begrenzter Genauigkeit und einer jederzeit verfügbaren Deaktivierung funktionieren. Vor der Aktivierung werden Zweck, Empfänger, Aufbewahrung und Rechtsgrundlage erläutert.",
    ]},
    { heading: "6. Zahlungen, technische Dienste und Empfänger", paragraphs: [
      "Für Verträge und Buchungen sind erforderliche Bestell- und Zahlungsreferenzen (Art. 6 Abs. 1 lit. b) sowie steuer- und handelsrechtlich erforderliche Belege (lit. c) vorgesehen. Zahlungsdaten werden nur an den tatsächlich zuständigen Anbieter und in erforderlichem Umfang übermittelt.",
      "[Vor Freigabe: tatsächliche Rechtsträger und Rollen für Lovable Cloud/Hosting, Datenbank und Authentifizierung, E-Mail, Firebase/Push, KI, Zahlungsdienstleister, Apple/Google, eingebettete Videos und ggf. Identitätsprüfung samt Auftragsverarbeitungsverträgen, Standorten und Drittlandgarantien auflisten. Keine Anbieter als eingesetzt behaupten, solange dies nicht verifiziert ist.]",
    ]},
    { heading: "7. Speicherung, Löschung und Sicherheit", paragraphs: [
      "Daten werden nur so lange verarbeitet, wie dies für den jeweiligen Zweck, gesetzliche Aufbewahrungspflichten oder die erforderliche Rechtsverteidigung notwendig ist. [Verbindliche Löschmatrix für Konten, Nachweise, Nachrichten, Spielantworten, Standort, Meldungen, Zahlungsbelege, Protokolle und Backups ergänzen.]",
      "Wir treffen angemessene technische und organisatorische Maßnahmen nach Art. 32 DSGVO. Eine absolute Sicherheit kann nicht gewährleistet werden.",
    ]},
    { heading: "8. Rechte und Beschwerde", paragraphs: [
      "Betroffene Personen haben nach den gesetzlichen Voraussetzungen Rechte auf Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit und Widerspruch. Einwilligungen sind jederzeit für die Zukunft widerrufbar. Gegen Direktwerbung kann jederzeit Widerspruch eingelegt werden. Eine Beschwerde bei einer Datenschutzaufsichtsbehörde ist möglich.",
      "Datenschutzkontakt: " + operator.privacyContact + ". Zuständige Aufsicht: " + operator.authority + ".",
    ]},
    { heading: "9. Cookies und Gerätezugriffe", paragraphs: [
      "Näheres zu notwendigen Speicherungen und optionalen Diensten findet sich in der Cookie-Information. Nicht erforderliche Zugriffe auf Endgeräte bedürfen grundsätzlich einer vorherigen Einwilligung nach § 25 TDDDG; die datenschutzrechtliche Rechtsgrundlage ist gesondert zu prüfen.",
    ]},
  ],
  terms: [
    { heading: "1. Anbieter und Vertrag", paragraphs: [
      "Anbieter ist die im Impressum benannte Gesellschaft. Two Strangers ist eine Plattform zur freiwilligen sozialen Vernetzung volljähriger Personen, zur Kommunikation und zur Organisation gemeinsamer Aktivitäten und Erlebnisse sowie freiwilligen Datings und kompatibilitätsbasierter Kontaktvorschläge. Ein Anspruch auf bestimmte Kontakte, Antworten, Treffen oder Erfolg besteht nicht.",
      "Ein Konto setzt Volljährigkeit, zutreffende erforderliche Angaben und die Annahme der Nutzungsbedingungen voraus. Kostenpflichtige Verträge entstehen erst nach einer klaren Bestellübersicht und ausdrücklicher zahlungspflichtiger Bestellung bzw. Bestätigung durch den zuständigen App-Store.",
    ]},
    { heading: "2. Konto und Verhalten", paragraphs: [
      "Jeder Nutzer schützt seine Zugangsdaten und meldet unbefugte Zugriffe unverzüglich. Die Identität anderer darf nicht vorgetäuscht werden. Ein Paarprofil ersetzt nicht die persönliche Zustimmung einzelner Personen zu einer Begegnung, einem Spiel oder einer Aufnahme.",
      "Belästigung, Drohungen, Betrug, Diskriminierung, sexuelle Ausbeutung, die Vermittlung sexueller Handlungen gegen Gegenleistungen und rechtswidrige Inhalte sind verboten. Die Community-Regeln sind Bestandteil der Nutzungsbedingungen.",
    ]},
    { heading: "3. Nutzerinhalte und Rechte", paragraphs: [
      "Nutzer behalten ihre Rechte an eigenen Inhalten. Sie räumen dem Anbieter nur die nicht ausschließlichen, zur technischen Bereitstellung entsprechend ihren Freigaben erforderlichen Nutzungsrechte ein. Werbung mit Nutzerbildern oder eine Weitergabe außerhalb der gewählten Nutzung bedarf einer gesonderten Rechtsgrundlage.",
      "Nutzer dürfen nur Inhalte veröffentlichen, für die sie die nötigen Rechte und Einwilligungen besitzen. Urheberrecht und Persönlichkeitsrechte bleiben unberührt. Keine Aufnahmen ohne vorherige freiwillige Zustimmung der betroffenen Personen.",
    ]},
    { heading: "4. Moderation und Maßnahmen", paragraphs: [
      "Rechtswidrige oder regelwidrige Inhalte können nach einer nachvollziehbaren und verhältnismäßigen Prüfung beschränkt oder entfernt werden. Bei akuten Risiken sind vorläufige Maßnahmen möglich. Betroffene erhalten nach Maßgabe der anwendbaren Vorschriften eine Begründung und verfügbare Beschwerdemöglichkeiten. Meldungen sind über die vorgesehene Meldestelle möglich.",
    ]},
    { heading: "5. Beendigung, Änderungen und Haftung", paragraphs: [
      "Nutzer können ihr Konto löschen. Die Kündigung laufender entgeltlicher Verträge und gesetzliche Widerrufsrechte bleiben davon getrennt. Gesetzliche Ansprüche auf vertragsgemäße digitale Leistungen, Aktualisierungen und Abhilfe bleiben bestehen.",
      "Gesetzlich zwingende Haftung, insbesondere bei Vorsatz, grober Fahrlässigkeit, Verletzung von Leben, Körper oder Gesundheit und nach dem Produkthaftungsgesetz, bleibt unbeschränkt. Im Übrigen gelten die gesetzlichen Vorschriften.",
      "Vertragsänderungen erfolgen nach den gesetzlichen Voraussetzungen; wesentliche Änderungen oder Preisänderungen werden nicht allein durch Schweigen akzeptiert. Deutsches Recht unter Wahrung zwingender Verbraucherschutzvorschriften des gewöhnlichen Aufenthaltsstaates.",
    ]},
  ],
  guidelines: [
    { heading: "Respekt, Volljährigkeit und Sicherheit", paragraphs: [
      "Teilnahme erst ab 18 Jahren. Kein Grooming, keine sexualisierte Darstellung Minderjähriger, keine Ausbeutung, keine Belästigung, keine Hassrede, keine Drohungen, kein Betrug und keine Veröffentlichung fremder personenbezogener Daten ohne Rechtsgrundlage.",
      "Auf der Plattform sind pornografische Inhalte, entsprechende Links, nicht einvernehmliche intime Bilder und Angebote sexueller Handlungen gegen Geld, Geschenke oder andere Vorteile untersagt. Keine irreführenden Profile.",
      "Jede Teilnahme an Spielen, Treffen oder Aufnahmen ist freiwillig. Jeder Teilnehmer kann ablehnen, überspringen, pausieren oder abbrechen, ohne Nachteile oder Zahlungsforderungen.",
    ]},
    { heading: "Meldungen, Kinderschutz und Beschwerden", paragraphs: [
      "Meldungen über die App oder an " + operator.safetyContact + ". Bitte Inhalt oder genaue Fundstelle, Grund der Meldung und erforderliche Angaben angeben; keine illegalen Inhalte erneut hochladen oder weiterleiten.",
      "Meldungen werden zeitnah und nachvollziehbar geprüft. Soweit gesetzlich erforderlich, folgen Empfangsbestätigung, Entscheidung mit Begründung und Informationen zu Rechtsbehelfen. Bei Verdacht auf sexualisierte Gewalt gegen Kinder erfolgt die gesetzlich erforderliche Eskalation an zuständige Stellen. Akute Gefahren: örtliche Notrufnummer; die Plattform ist kein Notfalldienst.",
      "[Vor Freigabe: erreichbare öffentliche Meldestelle nach Art. 16 DSA, dokumentierte Moderationsregeln, ggf. internes Beschwerdesystem, Kinderschutz-Ansprechperson, Meldeprozesse und Transparenzpflichten tatsächlich umsetzen.]",
    ]},
  ],
  "membership-terms": [
    { heading: "Abonnements und Preise", paragraphs: [
      "Vorgesehene Pläne: Essential, Plus, Premium und Black; für berechtigte Paarprofile können separate Angebote bestehen. Maßgeblich sind der vor dem Kauf angezeigte Endpreis einschließlich Steuern, die Leistungsbeschreibung, Abrechnungsperiode, Laufzeit und Kündigungsbedingungen. Keine Freischaltung ohne bestätigte Zahlung.",
      "Der tatsächliche Vertragspartner, Vertriebskanal und die Zahlungsart werden vor Bestellung benannt. Bei Store-Abonnements gelten zusätzlich die einschlägigen Store-Bedingungen; zwingende Verbraucherrechte bleiben unberührt.",
    ]},
    { heading: "Verlängerung, Kündigung und digitale Leistungen", paragraphs: [
      "Eine automatische Verlängerung und ihre Folgen müssen vor Bestellung deutlich angegeben werden. Gesetzliche Kündigungsrechte, insbesondere die Vorgaben des § 309 Nr. 9 BGB und der Kündigungsbutton nach § 312k BGB, bleiben unberührt.",
      "Abonnements können über den vorgesehenen Vertragskanal gekündigt werden; bei Store-Käufen zusätzlich über die Store-Abonnementverwaltung. Konto löschen ist nicht gleichbedeutend mit einer Store-Kündigung. Gesetzliche Mängel- und Aktualisierungsrechte für digitale Produkte bleiben bestehen.",
      "Virtuelle Geschenke sollen ausschließlich symbolischen Charakter haben, nicht auszahlbar sein und niemals Voraussetzung oder Gegenleistung für persönliche oder sexuelle Handlungen sein. [Zahlungsmodell, Preis- und Rückerstattungslogik vor Aktivierung verifizieren.]",
    ]},
  ],
  refunds: [
    { heading: "Widerrufsbelehrung – Entwurf für Dienstleistungsverträge", paragraphs: [
      "Verbraucher haben grundsätzlich das Recht, binnen vierzehn Tagen ohne Angabe von Gründen einen Fernabsatzvertrag zu widerrufen. Bei Dienstleistungen beginnt die Frist grundsätzlich mit dem Vertragsschluss.",
      "Um das Widerrufsrecht auszuüben, informieren Sie " + operator.intendedName + ", " + operator.address + ", " + operator.email + " mittels einer eindeutigen Erklärung über Ihren Entschluss. Das Musterformular ist freiwillig. Zur Fristwahrung genügt die rechtzeitige Absendung. Soweit § 356a BGB gilt, steht zusätzlich eine elektronische Widerrufsfunktion zur Verfügung. [Funktion vor Verkaufsstart umsetzen.]",
      "Bei wirksamem Widerruf werden die erhaltenen Zahlungen nach den gesetzlichen Vorgaben unverzüglich und spätestens binnen vierzehn Tagen nach Eingang des Widerrufs erstattet; grundsätzlich mit demselben Zahlungsmittel. Bei ausdrücklich verlangtem Beginn einer Dienstleistung während der Frist kann unter den gesetzlichen Voraussetzungen ein anteiliger Betrag geschuldet sein.",
      "Ein vorzeitiges Erlöschen des Widerrufsrechts bei Dienstleistungen oder digitalen Inhalten setzt die jeweils anwendbaren gesetzlichen Voraussetzungen voraus; keine pauschale Verzichtsklausel. Für datumsgebundene Freizeitangebote kann § 312g Abs. 2 Nr. 9 BGB gelten. Die konkrete Ausnahme muss vor Abschluss geprüft und erläutert werden.",
    ]},
    { heading: "Muster-Widerrufsformular", paragraphs: [
      "An: " + operator.intendedName + ", " + operator.address + ", " + operator.email + ".",
      "Hiermit widerrufe(n) ich/wir (*) den von mir/uns (*) abgeschlossenen Vertrag über die Erbringung der folgenden Dienstleistung (*): …; bestellt am (*): …; Name und Anschrift des/der Verbraucher(s): …; Datum: …; Unterschrift (nur bei Mitteilung auf Papier). (*) Unzutreffendes streichen.",
      "[Vor Freigabe: gesetzliches Muster nach Anlage 1 und 2 zu Art. 246a EGBGB exakt passend zum konkreten Vertrag übernehmen; Store-Kauf, digitale Inhalte, Veranstaltungen, Versand und Geschenke gesondert prüfen.]",
    ]},
  ],
  "event-terms": [
    { heading: "Veranstalter und Buchung", paragraphs: [
      "Vor einer Buchung werden Veranstalter, Vertragspartner, Leistungsumfang, Preis einschließlich Steuern, Ort bzw. Ortsfreigabe, Termin, Mindestalter und Stornierungsbedingungen mitgeteilt. Bei fremden Veranstaltungen wird die Rolle der Plattform eindeutig kenntlich gemacht.",
      "Die Teilnahme ist freiwillig. Veranstaltungsregeln, Hausrecht und Sicherheitsvorgaben sind zu beachten. Niemand schuldet persönliche, intime oder sonstige Handlungen gegenüber anderen Teilnehmern.",
    ]},
    { heading: "Absage, Änderungen und Reisen", paragraphs: [
      "Bei Absage oder wesentlichen Leistungsänderungen gelten die gesetzlichen Ansprüche und die vor Vertragsschluss transparent mitgeteilten Bedingungen. Etwaige Stornierungskosten dürfen gesetzliche Rechte nicht einschränken.",
      "Reiseangebote mit mehreren Reiseleistungen können dem Pauschalreiserecht (§§ 651a ff. BGB) oder den Regeln über verbundene Reiseleistungen unterfallen. Solche Angebote dürfen erst nach Prüfung der Anbieterrolle, Informationspflichten und gegebenenfalls Insolvenzabsicherung aktiviert werden.",
      "Keine Aufzeichnung oder Veröffentlichung ohne gesonderte, freiwillige und nachweisbare Zustimmung. Eine Teilnahme kann ohne Einwilligung in Aufnahmen möglich sein.",
    ]},
  ],
  "media-consent": [
    { heading: "Freiwillige Medienfreigabe – keine pauschale Einwilligung", paragraphs: [
      "Vor einer Aufnahme werden Verantwortlicher, Zweck, Art der Aufnahme, Teilnehmerkreis, Zugriffsrechte, Veröffentlichungswege und Speicherdauer konkret benannt. Aufnahme, private Bereitstellung, öffentliche Veröffentlichung und Werbung sind getrennte Entscheidungen.",
      "Ich willige nur in die von mir ausdrücklich gewählten Zwecke ein. Meine Einwilligung ist freiwillig und kann jederzeit für die Zukunft widerrufen werden. Eine Nicht-Einwilligung darf nicht zu sachfremden Nachteilen führen. Rechte anderer abgebildeter Personen bleiben unberührt.",
      "[Vor Umsetzung: separate, standardmäßig deaktivierte Auswahlfelder für die konkreten Zwecke, Nachweis von Zeit und Version, Widerruf und Löschprozess, keine automatische Freigabe durch Buchung oder Abonnement. Besondere Daten nur nach gesonderter ausdrücklicher Einwilligung; zusätzliche KUG-/Urheberrechtsprüfung.]",
    ]},
  ],
  cookies: [
    { heading: "Notwendige Gerätezugriffe", paragraphs: [
      "Notwendige Speicherungen können für die Anmeldung, Sicherheit, Spracheinstellungen und ausdrücklich gewünschte Funktionen erforderlich sein. § 25 Abs. 2 TDDDG und die jeweils einschlägige DSGVO-Rechtsgrundlage sind zu prüfen.",
    ]},
    { heading: "Optionale Dienste und Einstellungen", paragraphs: [
      "Nicht notwendige Analysen, Tracking oder Einbettungen werden erst nach wirksamer Einwilligung aktiviert, soweit gesetzlich erforderlich. Ablehnen und Widerrufen müssen ebenso einfach möglich sein wie Zustimmen. Keine vorangekreuzten Auswahlfelder.",
      "[Tatsächliche Cookie-/SDK-/Local-Storage-Inventarliste mit Anbieter, Zweck, Dauer, Empfänger, Drittlandbezug und Einwilligungssteuerung ergänzen. Einwilligungen gerätebezogen korrekt speichern; externe Player nicht vor erforderlicher Zustimmung laden.]",
    ]},
  ],
};
