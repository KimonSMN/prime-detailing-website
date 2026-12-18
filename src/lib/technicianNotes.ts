// Import bookkeeping belongs to the source file, never to the technician's notes.
export function cleanImportedTechnicianNotes(notes: string): string {
  const lines = notes.replace(/\r\n?/g, "\n").split("\n");
  if (!lines.some(line => /^Source: Detailing Clients, row \d+$/i.test(line.trim()))) return notes;
  return lines.filter(line => !/^(?:Source: Detailing Clients, row \d+|Source hm:.*|Source time taken:.*|Review:.*)$/i.test(line.trim()))
    .join("\n").replace(/^\n+|\n+$/g, "");
}
