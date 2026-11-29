import type { OfficeGreetingSet } from "@ayunis/office-addin/greeting";

type WorkbookGreeting = { de: string; en: string };

export const workbookGreetings: OfficeGreetingSet<WorkbookGreeting> = {
  earlyMorning: [
    {
      de: "Die Arbeitsmappe ist vor dem ersten Kaffee wach. Beeindruckend.",
      en: "The workbook is awake before the first coffee. Impressive.",
    },
    {
      de: "Noch vor Sonnenaufgang in den Zellen? Dann füllen wir sie mit Sinn.",
      en: "Working in cells before sunrise? Let's fill them wisely.",
    },
  ],
  morningStart: [
    {
      de: "Frische Tabelle, frischer Start. Was sollen die Zahlen sagen?",
      en: "Fresh spreadsheet, fresh start. What should the numbers say?",
    },
    {
      de: "Zeilen bereit, Spalten in Position. Legen wir los.",
      en: "Rows ready, columns standing by. Let's get to work.",
    },
  ],
  lateMorning: [
    {
      de: "Schon wieder #WERT!? Verhandeln wir.",
      en: "Another #VALUE!? Let's negotiate.",
    },
    {
      de: "Noch ein SVERWEIS? Oder machen wir es einfacher?",
      en: "One more VLOOKUP? Or shall we make this easier?",
    },
  ],
  lunchBreak: [
    {
      de: "Mittagspause für Sie. Neuberechnung für mich.",
      en: "Lunch break for you. Recalculation for me.",
    },
    {
      de: "Die Zellen können bis zum Nachtisch warten. Oder wir sind vorher fertig.",
      en: "The cells can wait for dessert. Or we can finish first.",
    },
  ],
  earlyAfternoon: [
    {
      de: "Nachmittags verschwimmen die Tabellen? Bringen wir Struktur hinein.",
      en: "Afternoon spreadsheet blur? Let's bring the table into focus.",
    },
    {
      de: "Viele Zeilen, wenig Nachmittag? Ich helfe.",
      en: "Too many rows, too little afternoon? I can help.",
    },
  ],
  lateAfternoon: [
    {
      de: "Feierabend in Sicht. Die Arbeitsmappe hat andere Pläne.",
      en: "Closing time in sight. The workbook has other plans.",
    },
    {
      de: "Eine letzte Formel vor Feierabend? Dann die richtige.",
      en: "One last formula before home? Let's make it the right one.",
    },
  ],
  evening: [
    {
      de: "Abends noch in dieser Arbeitsmappe? Bringen wir die Zahlen in Form.",
      en: "Still in this workbook tonight? Let's make the numbers work.",
    },
    {
      de: "Im Büro ist es ruhig. Die Tabelle noch nicht.",
      en: "The office is quiet. The spreadsheet isn't.",
    },
  ],
  night: [
    {
      de: "Nachtschicht in der Tabelle? Ich halte die Formeln wach.",
      en: "Late-night spreadsheet? I'll keep the formulas awake.",
    },
    {
      de: "Um diese Uhrzeit verdient sogar #BEZUG! eine zweite Chance.",
      en: "At this hour, even #REF! deserves a second chance.",
    },
  ],
};
