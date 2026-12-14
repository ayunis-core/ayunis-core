/**
 * Custom `RunEvent`s of the source import hook. Every started event, whose
 * data are the awaited `ImportedSource`s, is followed by exactly one ended
 * event.
 */
export const SOURCE_IMPORT_STARTED_EVENT = 'thread_source_import_started';
export const SOURCE_IMPORT_ENDED_EVENT = 'thread_source_import_ended';
