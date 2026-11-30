# Spreadsheet format

`@ayunis/spreadsheet-format` is the framework-free owner of the versioned
spreadsheet artifact contract shared by the backend, web editor, and Office
surfaces.

It owns the `spreadsheet-v1` literal, cell and grid types, size and formula
limits, strict parsing, canonical row serialization, formula detection, and the
web editor's explicitly lenient recovery parser. Product-specific artifact
authorization, proposal projection, workbook writes, and backend domain errors
remain with their consuming modules.
