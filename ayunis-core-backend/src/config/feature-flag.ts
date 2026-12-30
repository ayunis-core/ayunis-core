// Kept apart from features.config.ts so the feature-flags module can list the
// settable flags without importing the config that reads them.
export enum FeatureFlag {
  ExternalSubscriptions = 'externalSubscriptionsEnabled',
  Recordings = 'recordingsEnabled',
  ReleaseNotes = 'releaseNotesEnabled',
  /** Voice input and read-aloud both run on Mistral, so they need its key. */
  Voice = 'voiceEnabled',
  /**
   * Opt-in while Mistral TTS is a preview model, whose inputs Mistral may
   * train on regardless of opt-outs.
   */
  ReadAloud = 'readAloudEnabled',
  /** Off until released: the memory API and memory in chat runs. */
  Memory = 'memoryEnabled',
  /**
   * Off until released: the Connections admin settings, connector endpoints
   * and everything that syncs knowledge base sources through a connector.
   */
  Connectors = 'connectorsEnabled',
  /**
   * Off until released: orgs linking council information systems (OParl)
   * and searching them in chat. The super-admin catalog and the mirror's
   * sync are not gated, so mirrors fill before release.
   */
  Oparl = 'oparlEnabled',
  /** Off until the Excel add-in has passed the internal rollout. */
  ExcelAddin = 'excelAddinEnabled',
  /**
   * Off until released: the assistant creating and changing presentations.
   * Decks that already exist stay viewable and exportable.
   */
  SlideDecks = 'slideDecksEnabled',
  /**
   * Off until released: org admins managing remote environments and
   * everything that connects or uses them.
   */
  RemoteEnvironments = 'remoteEnvironmentsEnabled',
}
